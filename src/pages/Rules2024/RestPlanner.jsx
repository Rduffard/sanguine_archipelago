import {useState} from 'react';
import { restDuration, restInterruptionReasons, restStartHealthEligible, restCompletionTimingError } from '@crossworld/sanguine-engine/rest';
import { recoverHealthWithHitDice, HitDiceRecoveryError } from '@crossworld/sanguine-engine/hit-dice';
import { calculateCappedPoolRecovery, recoverRestPools } from '@crossworld/sanguine-engine/resources';
import { recoverWishCooldown, sorcerousRestorationAmount } from '@crossworld/sanguine-engine/callings';
import { recoverArcaneSlots, ArcaneRecoveryError } from '@crossworld/sanguine-engine/spell-slots';
import { displayName } from '../../game/creator/choiceLabels';

const interruptionLabels = {
  initiative: 'Rolling Initiative',
  'non-cantrip-spell': 'Casting a non-cantrip spell',
  damage: 'Taking damage',
  'exertion-hour': 'One hour of exertion',
};
export default function RestPlanner({summary,state,draft,busy,onCommand,onDismiss}){
  const activeRest = state.restSession;
  const restMode = summary.lineage?.restModes?.find(mode => mode.id === activeRest?.mode);
  const [start,setStart]=useState(()=>new Date(Math.ceil((state.worldTime??Date.now())/60000)*60000).toISOString().slice(0,16));
  const [end,setEnd]=useState(()=>new Date(activeRest?Math.ceil((activeRest.startedAt+restDuration(activeRest.kind,activeRest.interruptions?.length,restMode?.hours))/60000)*60000:state.worldTime??Date.now()).toISOString().slice(0,16));
  const [interruption,setInterruption]=useState(start),[reason,setReason]=useState('initiative'),[resume,setResume]=useState(true),[nourished,setNourished]=useState(false);
  if(!draft&&!state.restSession)return null;
  const rest=state.restSession;
  const kind=rest?.kind??draft.type;
  const long = kind === 'long-rest';
  const options = rest?.options ?? draft;
  let health = long ? state.health.max : state.health.current;
  let hitDice = long ? summary.hitDice : state.hitDice;
  let recoveryError;
  let slots = long ? summary.spellSlots : state.slots;
  const proposedPools = { ...state.pools };
  if (!long && options?.recoverSlots) {
    try {
      const recovered = recoverArcaneSlots({
        slots: state.slots, maximums: summary.spellSlots, slotLevels: options.recoverSlots,
        shipwrightLevel: summary.callingLevels.shipwright, uses: state.pools['shipwright:arcane-recovery'],
      });
      slots = recovered.slots;
      proposedPools['shipwright:arcane-recovery'] = recovered.uses;
    } catch (error) {
      if (!(error instanceof ArcaneRecoveryError)) throw error;
      recoveryError = error.message;
    }
  }
  if (!long && options?.hitDice) {
    try {
      const recovered = recoverHealthWithHitDice({
        health: state.health, hitDice: state.hitDice, allocation: summary.hitDice,
        resolve: summary.attributes.resolve, spends: options.hitDice,
      });
      health = recovered.health.current;
      hitDice = recovered.hitDice;
    } catch (error) {
      if (!(error instanceof HitDiceRecoveryError)) throw error;
      recoveryError = error.message;
    }
  }
  if (!long && options?.restoreSorcery) {
    const restoration = 'tidecaller:restoration';
    const points = 'tidecaller:sorcery-points';
    if (summary.resources[restoration] && proposedPools[restoration] > 0) {
      proposedPools[restoration]--;
      proposedPools[points] = calculateCappedPoolRecovery({
        current: proposedPools[points], maximum: summary.resources[points].max,
        amount: sorcerousRestorationAmount(summary.callingLevels.tidecaller),
      }).remaining;
    } else recoveryError = 'Sorcerous Restoration unavailable';
  }
  const pools = recoverRestPools(proposedPools, summary.resources, {
    kind, interventionCooldown: recoverWishCooldown(state.interventionCooldown?.longRestsRemaining, kind),
  });
  const diceText = dice => Object.entries(dice).map(([die, count]) => count + ' ' + die).join(', ');
  const completion = Date.parse(end + 'Z');
  const startTime = Date.parse(start + 'Z');
  const timingError = rest && Number.isFinite(completion) && restCompletionTimingError(kind,
    completion - rest.startedAt, rest.interruptions?.length,
    state.lastLongRest === undefined ? undefined : completion - state.lastLongRest, restMode?.hours);
  const blocked = state.inCombat ? 'End the encounter first.'
    : state.deathSaves?.dead ? 'A dead creature cannot rest.'
    : !rest && !restStartHealthEligible(state.health.current, false) ? 'You need at least one Health to start a rest.'
    : !rest && (!Number.isFinite(startTime) || startTime < (state.worldTime ?? 0)) ? 'Choose a valid start at or after the current world time.'
    : rest && (!Number.isFinite(completion) || completion < (state.worldTime ?? 0)) ? 'Choose a valid completion at or after the current world time.'
    : timingError === 'duration' ? 'The rest has not lasted long enough.'
    : timingError === 'interval' ? 'Wait until 24 hours have passed since the last Long Rest.'
    : recoveryError;
  const duration = restDuration(kind, rest?.interruptions?.length, restMode?.hours) / 3600000;
  const rows = [
    ['Health', state.health.current + ' / ' + state.health.max, health + ' / ' + state.health.max],
    ['Hit Dice', diceText(state.hitDice), diceText(hitDice)],
    ...(state.temporaryHealth > 0 ? [['Temporary Health', state.temporaryHealth, long ? 0 : state.temporaryHealth]] : []),
    ...summary.spellSlots.flatMap((max, index) => max > 0 ? [[
      'Level ' + (index + 1) + ' spell slots', state.slots[index] ?? 0, slots[index] ?? 0,
    ]] : []),
    ...Object.entries(pools).map(([id, value]) => [
      displayName(id.split(':').at(-1)), state.pools[id] ?? 0, value,
    ]),
  ];
  return <section className="character-creation__surface" aria-label="Rest planner"><h2>{rest?'Complete':'Plan'} {long?'Long Rest':'Short Rest'}</h2>
    <p>{duration} {duration === 1 ? 'hour' : 'hours'} in world time. Recovery applies when you complete the rest.</p>
    <div className="sa-sheet__recovery">
      <h3>Expected recovery</h3>
      <table><thead><tr><th>Resource</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{rows.map(([name,before,after],index) => <tr key={name+index}>
          <th scope="row">{name}</th><td>{before}</td>
          <td>{after}{before === after && <small> (unchanged)</small>}</td>
        </tr>)}</tbody>
      </table>
      {!long && <p>{options.hitDice?.length
        ? 'Spending ' + options.hitDice.map(({die,roll}) => die + ' rolled ' + roll).join(', ') + '.'
        : 'No Hit Dice selected.'}</p>}
      {long && !!state.createdSlots?.some(Boolean) && <p>Temporary spell slots clear.</p>}
      {blocked && <p role="status">{blocked}</p>}
    </div>
    <fieldset disabled={busy}>
      {!rest?<><label>World start time (UTC) <input type="datetime-local" value={start} onChange={e=>setStart(e.target.value)}/></label>
        <label><input type="checkbox" checked={nourished} onChange={e=>setNourished(e.target.checked)}/>Appropriate food and water for Exhaustion recovery</label>
        <button disabled={Boolean(blocked)} onClick={()=>{const {type,...options}=draft;onCommand('rest.start',{restId:crypto.randomUUID(),kind:type,startedAt:Date.parse(start+'Z'),options:{...options,nourished}});}}>Start {long ? 'Long Rest' : 'Short Rest'}</button>
        <button onClick={onDismiss}>Cancel proposal</button></>:<>
        <p>Started {new Date(rest.startedAt).toISOString()}. Choices are saved with this rest.</p>
        <p>{rest.interruptions?.length??0} interruptions. Each resumed Long Rest interruption adds one hour.</p>
        <label>World completion time (UTC) <input type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)}/></label>
        <button disabled={Boolean(blocked)} onClick={()=>onCommand('rest.complete',{restId:rest.id,completedAt:Date.parse(end+'Z')})}>Complete rest</button>
        <button onClick={()=>onCommand('rest.cancel',{restId:rest.id})}>Cancel interrupted rest</button>
        <details><summary>Record an interruption</summary><label>Interruption world time (UTC) <input type="datetime-local" value={interruption} onChange={e=>setInterruption(e.target.value)}/></label>
        <label>Interruption <select value={reason} onChange={e=>setReason(e.target.value)}>{restInterruptionReasons.map(id=><option key={id} value={id}>{interruptionLabels[id]}</option>)}</select></label>
        {kind==='long-rest'&&<label><input type="checkbox" checked={resume} onChange={e=>setResume(e.target.checked)}/>Resume immediately, adding one hour</label>}
        <button onClick={()=>onCommand('rest.interrupt',{restId:rest.id,at:Date.parse(interruption+'Z'),reason,resume,confirmed:true})}>Record GM-confirmed interruption</button></details>
      </>}
    </fieldset>
  </section>;
}
