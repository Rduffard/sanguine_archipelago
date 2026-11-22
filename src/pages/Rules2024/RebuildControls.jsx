import {useState} from 'react';
import {RequiredChoice,RulesSummary} from './Rules2024Views';
import {attributeNames} from './labels';
import LineageSummary from './LineageSummary';
import LineageAdvancement from '../../game/creator/LineageAdvancement';
import {creationWithLineage, hasLineageChoices, lineageFeatFields, lineageFields} from '../../game/creator/lineageChoices';

function LineageField({field, value, onChange}) {
  const multiple=field.count>1;
  return <label>{field.label}{multiple && ` (choose ${field.count})`}
    <select multiple={multiple} value={value??(multiple?[]:'')}
      onChange={e=>onChange(multiple?Array.from(e.target.selectedOptions,o=>o.value):e.target.value||undefined)}>
      {!multiple&&<option value="">Choose {field.label.toLowerCase()}</option>}
      {field.options.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
  </label>;
}

export default function RebuildControls({character,rules,busy,onCommand,panelRef}){
  const proposal=character.rulesRuntime.rebuildProposal,isOwner=character.permissions?.isOwner!==false;
  const [ledger,setLedger]=useState(()=>structuredClone(proposal?.ledger??character.rulesLedger)),[reason,setReason]=useState(proposal?.reason??''),[review,setReview]=useState(null),[dirty,setDirty]=useState(false),[accepted,setAccepted]=useState(false);
  const currentLevel=character.rulesLedger.levels.length;
  const [targetLevel,setTargetLevel]=useState(proposal?.ledger.levels.length??currentLevel);
  const [rejectionReason,setRejectionReason]=useState('');
  const savedLineage=character.rulesLedger.creation.lineage;
  const selection=ledger.creation.lineage;
  const lineage=rules.creation.lineages?.find(entry=>entry.id===selection?.id);
  const lineageValues={...selection?.choices,size:selection?.size};
  const fields=lineage?lineageFields(lineage,rules):[];
  const featFields=lineageFeatFields(lineageValues.originFeat??{},rules);
  const lineageReady=hasLineageChoices(fields,lineageValues,rules);
  const keepsFormHistory=selection?.id===savedLineage?.id&&selection?.choices?.formId===savedLineage?.choices?.formId;
  const shown=dirty?null:review??(proposal?{...character.rebuildReview,proposalId:proposal.proposalId,complete:true}:null);
  function edit(next){setLedger(next);setDirty(true);setReview(null);setAccepted(false);}
  function blankLevel(index, callingId) {
    const lineageForm=keepsFormHistory?character.rulesLedger.levels[index]?.lineageForm:undefined;
    return { callingId, choices: {}, ...(lineageForm && { lineageForm }) };
  }
  async function applyRebuild() {
    const result=await onCommand('rebuild.commit',{proposalId:proposal.proposalId,acceptConsequences:true});
    if (!result) return;
    setLedger(result.rulesLedger);
    setTargetLevel(result.rulesLedger.levels.length);
    setReview(null);
    setAccepted(false);
    setDirty(false);
  }
  function restart(changes={}){
    const next={...ledger,...changes};
    const callingId=next.levels[0].callingId;
    next.levels=[!character.campaignId&&callingId===ledger.levels[0].callingId?ledger.levels[0]:blankLevel(0,callingId)];
    edit(next);
  }
  async function preview(next={...ledger,levels:ledger.levels.slice(0,targetLevel)}){
    edit(next);
    const response=await onCommand('rebuild.preview',{ledger:next,reason,targetLevel,
      ...(!character.campaignId&&{retainSavedLevels:true})});
    if(response){setLedger(response.operationResult.draftLedger);setReview(response.operationResult);setDirty(false);}
  }
  const requirement=shown?.summary?.requiredChoices?.[0];
  const background=rules.creation.backgrounds.find(b=>b.id===ledger.creation.backgroundId),backgroundAttributes=background.id==='custom'?ledger.creation.custom.attributes:background.attributes;
  function creationChange(changes){restart({creation:{...ledger.creation,...changes}});}
  function changeLineage(id, values={}) {
    if(!id) {
      edit({...ledger,version:character.rulesLedger.version,creation:character.rulesLedger.creation,
        levels:character.rulesLedger.levels});
      return;
    }
    const creation=creationWithLineage(ledger.creation,id,values);
    const initial=ledger.levels[0];
    const levels=JSON.stringify(creation.lineage)===JSON.stringify(ledger.creation.lineage)?ledger.levels:[initial];
    edit({...ledger,version:4,creation,levels});
  }
  function nextLevel() {
    const index=ledger.levels.length;
    const saved=character.rulesLedger.levels[index];
    const callingId=ledger.levels[0].callingId;
    let event=blankLevel(index,callingId);
    if(character.campaignId&&saved?.callingId===callingId) {
      event={...saved};
    }
    preview({...ledger,levels:[...ledger.levels,event]});
  }
  return <details ref={panelRef} className="character-creation__surface"><summary>Rebuild character</summary><p>Preview changes to your Health, abilities and resources. A rebuild never heals your character. You keep your possessions and copper and receive no replacement equipment.</p>
    {character.campaignId&&<p>The campaign GM must approve your rebuild before you can apply it.</p>}
    {isOwner&&<fieldset disabled={busy}>
      {!character.campaignId&&<label>Target level <select value={targetLevel} onChange={e=>{
        const level=Number(e.target.value);
        setTargetLevel(level);
        edit(ledger);
      }}>{Array.from({length:currentLevel},(_,index)=><option key={index+1}>{index+1}</option>)}</select></label>}
      <label>Rebuild reason <input value={reason} onChange={e=>{setReason(e.target.value);setDirty(true);setAccepted(false);}} maxLength={500}/></label>
      {!character.campaignId&&<fieldset>
        <legend>Rebuilt Lineage</legend>
        <label>Lineage <select value={selection?.id??''} onChange={e=>changeLineage(e.target.value)}>
          <option value="" disabled={Boolean(savedLineage)}>Choose a Lineage</option>
          {rules.creation.lineages?.map(entry=><option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select></label>
        {lineage&&<p>{lineage.description}</p>}
        {fields.map(field=><LineageField key={field.key} field={field}
          value={field.key==='originFeat'?lineageValues.originFeat?.id:lineageValues[field.key]}
          onChange={value=>changeLineage(lineage.id,{...lineageValues,[field.key]:
            field.key==='originFeat'&&value?{id:value}:value})}/>)}
        {featFields.map(field=><LineageField key={field.key} field={field} value={lineageValues.originFeat.options?.[field.key]}
          onChange={value=>changeLineage(lineage.id,{...lineageValues,originFeat:{...lineageValues.originFeat,
            options:{...lineageValues.originFeat.options,[field.key]:value}}})}/>)}
        {!lineageReady&&<p>Complete the Lineage choices to preview the build.</p>}
      </fieldset>}
      <label>Rebuilt Calling <select value={ledger.levels[0].callingId} onChange={e=>restart({levels:[{callingId:e.target.value,choices:{}}]})}>{rules.callings.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Rebuilt origin <select value={ledger.creation.originId} onChange={e=>creationChange({originId:e.target.value})}>{rules.creation.origins.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <label>Rebuilt background <select value={ledger.creation.backgroundId} onChange={e=>{const b=rules.creation.backgrounds.find(x=>x.id===e.target.value),c={...ledger.creation,backgroundId:b.id,increases:{[b.attributes[0]]:2}};if(b.id==='custom'){c.custom={attributes:['might','agility','resolve'],skills:['athletics','survival'],tool:rules.creation.tools[0],feat:'alert'};c.equipment='gold';}else delete c.custom;restart({creation:c});}}>{rules.creation.backgrounds.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      {ledger.version===3&&<label>Rebuilt size <select value={ledger.creation.size??'medium'} onChange={e=>creationChange({size:e.target.value})}><option value="small">Small</option><option value="medium">Medium</option></select></label>}
      {Object.entries(attributeNames).map(([id,label])=><label key={id}>Rebuilt base {label}<input type="number" min={8} max={15} value={ledger.baseAttributes[id]} onChange={e=>restart({baseAttributes:{...ledger.baseAttributes,[id]:Number(e.target.value)}})}/></label>)}
      <p>Point buy permits at most 27 points. Origin adds one; background adds two.</p>
      <label>Background attribute increase <select value={JSON.stringify(ledger.creation.increases)} onChange={e=>creationChange({increases:JSON.parse(e.target.value)})}>{backgroundAttributes.flatMap((id,i)=>[<option key={id} value={JSON.stringify({[id]:2})}>{attributeNames[id]} +2</option>,...backgroundAttributes.slice(i+1).map(other=><option key={id+other} value={JSON.stringify({[id]:1,[other]:1})}>{attributeNames[id]} +1, {attributeNames[other]} +1</option>)])}</select></label>
      {background.id==='custom'&&<>
        <label>Custom background eligible attributes (choose three)<select multiple value={ledger.creation.custom.attributes} onChange={e=>creationChange({custom:{...ledger.creation.custom,attributes:Array.from(e.target.selectedOptions,o=>o.value)}})}>{Object.entries(attributeNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>Custom background skills (choose two)<select multiple value={ledger.creation.custom.skills} onChange={e=>creationChange({custom:{...ledger.creation.custom,skills:Array.from(e.target.selectedOptions,o=>o.value)}})}>{rules.skills.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Custom background tool<select value={ledger.creation.custom.tool} onChange={e=>creationChange({custom:{...ledger.creation.custom,tool:e.target.value}})}>{rules.creation.tools.map(id=><option key={id}>{id}</option>)}</select></label>
        <label>Custom Origin feat<select value={ledger.creation.custom.feat} onChange={e=>creationChange({custom:{...ledger.creation.custom,feat:e.target.value}})}>{['alert','skilled','savage-attacker','magic-initiate'].map(id=><option key={id}>{id}</option>)}</select></label>
      </>}
      <p>Rebuilt ledger: {ledger.levels.length} of {targetLevel} levels. Starting-equipment choices record the build only; no replacement equipment or copper is issued.</p>
      {ledger.levels.slice(0,targetLevel).map((event,index)=><button key={index} onClick={()=>edit({...ledger,levels:[...ledger.levels.slice(0,index),blankLevel(index,event.callingId)]})}>Choose level {index+1} again</button>)}
      <button disabled={!reason.trim()||!lineageReady} onClick={()=>preview()}>Preview rebuild choices and consequences</button>
      {!dirty&&requirement?.key==='lineageForm'&&<LineageAdvancement key={requirement.id}
        options={shown.summary.lineage.animalForms.pendingChoice} rules={rules} onChange={lineageForm=>{
          const next=structuredClone(ledger);
          next.levels.at(-1).lineageForm=lineageForm;
          preview(next);
        }}/>}
      {!dirty&&requirement&&requirement.key!=='lineageForm'&&!requirement.key.startsWith('creation.lineage')&&
        <RequiredChoice key={requirement.id+character.documentRevision} choice={requirement} rules={rules} onChange={changes=>{
          const next=structuredClone(ledger);
          const event=next.levels.find((entry,index)=>entry.callingId===requirement.callingId&&
            next.levels.slice(0,index+1).filter(level=>level.callingId===entry.callingId).length===requirement.callingLevel)
            ??next.levels.at(-1);
          Object.assign(event.choices,changes);
          preview(next);
        }}/>}
      {!dirty&&shown?.summary?.decisionsComplete&&ledger.levels.length<targetLevel&&<button onClick={nextLevel}>Choose level {ledger.levels.length+1} options</button>}
    </fieldset>}
    {shown?.complete&&<><p>{proposal?.reason??reason}</p><p>Health {shown.consequences?.health.before} / {character.rulesRuntime.health.max} → {shown.consequences?.health.after} / {shown.consequences?.health.max}. Ended effects: {shown.consequences?.endedEffectIds.length}. Temporary Health lost: {shown.consequences?.temporaryHealthLost}.</p>
      <ul>{Object.entries(shown.consequences?.pools??{}).map(([id,n])=><li key={id}>{id}: {n} remaining after rebuild.</li>)}</ul><p>Ordinary slots after rebuild: {shown.consequences?.slots.join(' / ')||'none'}. Hit Dice: {Object.entries(shown.consequences?.hitDice??{}).map(([die,n])=>`${die}: ${n}`).join(', ')||'none'}. Created slots lost: {shown.consequences?.createdSlotsLost.join(' / ')||'none'}.</p>
        {!!shown.consequences?.endedAttunementIds?.length&&<p>Attunement ends because the new build loses the prerequisite: {shown.consequences.endedAttunementIds.map(id=>{const item=character.inventory.find(i=>i.instanceId===id);return rules.equipment.items.find(d=>d.id===item?.definitionId)?.name??id;}).join(', ')}. You keep these items.</p>}
        {shown.summary&&<>
          <div className="sa-rebuild-comparison">
            <div><RulesSummary summary={character.rulesSummary} rules={rules} title="Current build" referenceOnly/>
              <LineageSummary lineage={character.rulesSummary.lineage} state={character.rulesRuntime} rules={rules} headingId="rebuild-current-lineage"/></div>
            <div><RulesSummary summary={shown.summary} rules={rules} title="Proposed build" referenceOnly/>
              <LineageSummary lineage={shown.summary.lineage} state={{animalForms:shown.consequences?.animalForms?.after}}
                rules={rules} headingId="rebuild-proposed-lineage"/></div>
          </div>
        </>}
      {character.campaignId&&proposal&&<p role="status">{proposal.rejectedBy
        ? <>Rebuild rejected. {proposal.rejectionReason}</>
        : proposal.approvedBy ? 'Rebuild approved.' : 'Waiting for GM review.'}</p>}
      {character.campaignId&&character.permissions?.canGM&&proposal&&!proposal.approvedBy&&!proposal.rejectedBy&&
        <fieldset disabled={busy||dirty}>
          <legend>Review campaign rebuild</legend>
          <button onClick={()=>onCommand('rebuild.approve',{proposalId:proposal.proposalId})}>Approve rebuild</button>
          <label>Rejection reason (optional) <input key={proposal.proposalId} value={rejectionReason}
            maxLength={500} onChange={e=>setRejectionReason(e.target.value)}/></label>
          <button onClick={async ()=>{
            const result=await onCommand('rebuild.reject',{proposalId:proposal.proposalId,reason:rejectionReason});
            if(result)setRejectionReason('');
          }}>Reject rebuild</button>
        </fieldset>}
      {isOwner&&!proposal?.rejectedBy&&<><label><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>I accept all previewed resource consequences and no new equipment</label><button disabled={busy||dirty||!accepted||!proposal||Boolean(character.campaignId&&!proposal.approvedBy)} onClick={applyRebuild}>Apply rebuild</button></>}
    </>}
  </details>;
}
