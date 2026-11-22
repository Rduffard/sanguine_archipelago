import { attributeNames } from './labels';
import ruleLabel from './ruleLabel';
import carriedItemGroups from './carriedItemGroups';

const signed = value => value >= 0 ? '+' + value : value;

export default function PrintableCharacter({ character, rules, identity }) {
  const { rulesSummary: sheet, rulesRuntime: state, equipment } = character;
  const itemName = id => ruleLabel(id, rules);
  const spellNames = ids => ids.map(itemName).join(', ');
  const innateSpells = (sheet.innateSpells ?? sheet.lineage?.spells ?? []).filter(spell => spell.unlocked);
  const featIds = [...new Set([...sheet.feats, ...sheet.fightingStyles])];
  const wielded = new Set([equipment.loadout.mainHand, equipment.loadout.offHand, equipment.loadout.armor]);
  const isEquipped = item => wielded.has(item.instanceId) || item.worn;
  const equipped = character.inventory.filter(isEquipped).map(item => [item]);
  const carried = carriedItemGroups(character.inventory.filter(item => !isEquipped(item)),
    id => rules.equipment.items.find(entry => entry.id === id));

  return <article className="sa-print-sheet">
    <header>
      <h1>{character.name}</h1>
      <p>{identity.filter(Boolean).join(' · ')} · Level {sheet.totalLevel}</p>
    </header>
    <section>
      <h2>Vitals</h2>
      <p>Health {state.health.current} / {state.health.max}
        {state.temporaryHealth > 0 && ' · Temporary Health ' + state.temporaryHealth}
        {' · Guard '}{equipment.guard} · Training bonus {signed(sheet.trainingBonus)}
      </p>
      <p>{Object.entries(sheet.movement).filter(([, feet]) => Number.isFinite(feet) && feet > 0)
        .map(([mode, feet]) => itemName(mode) + ' ' + feet + ' ft').join(' · ')}</p>
      {Object.entries(sheet.resources).map(([id, pool]) =>
        <p key={id}>{itemName(id.split(':').at(-1))} {state.pools[id] ?? 0} / {pool.max}</p>)}
      <p>Hit Dice {Object.entries(sheet.hitDice).map(([die, max]) =>
        die + ' ' + (state.hitDice[die] ?? 0) + ' / ' + max).join(' · ')}</p>
    </section>
    <section>
      <h2>Attributes and saving throws</h2>
      <table>
        <thead><tr><th>Attribute</th><th>Score</th><th>Check</th><th>Save</th></tr></thead>
        <tbody>{Object.entries(attributeNames).map(([id, name]) => <tr key={id}>
          <th scope="row">{name}</th><td>{sheet.attributes[id]}</td>
          <td>{signed(sheet.attributeModifiers[id])}</td>
          <td>{signed(sheet.savingThrowModifiers[id])}{sheet.savingThrows.includes(id) && ' · Trained'}</td>
        </tr>)}</tbody>
      </table>
    </section>
    <section>
      <h2>Skills and Training</h2>
      <ul className="sa-print-sheet__columns">{rules.skills.map(skill => <li key={skill.id}>
        {skill.name} {signed(sheet.skillModifiers[skill.id])}
        {sheet.expertise.includes(skill.id) ? ' · Expertise' : sheet.training.includes(skill.id) ? ' · Trained' : ''}
      </li>)}</ul>
      {!!sheet.equipmentTraining.tools.length && <p>Tools {spellNames(sheet.equipmentTraining.tools)}</p>}
    </section>
    <section>
      <h2>Weapons and attacks</h2>
      {equipment.attacks.length ? <ul>{equipment.attacks.map(attack => <li key={attack.instanceId}>
        {attack.name} · {signed(attack.attackModifier)} to hit · {attack.weapon.damage.count}d{attack.weapon.damage.sides}
        {attack.damageModifier ? ' ' + signed(attack.damageModifier) : ''} {attack.damageTypeOptions.join(' or ')}
        {attack.weapon.reachFeet > 0 && ' · ' + attack.weapon.reachFeet + ' ft reach'}
        {attack.weapon.rangeFeet && ' · ' + attack.weapon.rangeFeet.normal + '/' + attack.weapon.rangeFeet.long + ' ft range'}
        {attack.mastery && ' · ' + itemName(attack.mastery)}
      </li>)}</ul> : <p>No equipped weapons</p>}
      <p>Unarmed Strike</p>
    </section>
    <section>
      <h2>Equipment</h2>
      <p>{character.goldCp} copper</p>
      <ul className="sa-print-sheet__columns">{[...equipped, ...carried.values()].map(([item, ...identical]) => <li key={item.instanceId}>
        {item.customName || itemName(item.definitionId)} × {identical.reduce((total, entry) => total + entry.quantity, item.quantity)}{item.notes && " (" + item.notes + ")" }
        {isEquipped(item) && ' · Equipped'}
      </li>)}</ul>
    </section>
    {(Object.keys(sheet.spellcasting).length > 0 || innateSpells.length > 0) &&
      <section>
        <h2>Spellcasting</h2>
        {sheet.spellSlots.some(Boolean) && <p>{sheet.spellSlots.map((max, i) =>
          max ? 'Level ' + (i + 1) + ' slots ' + (state.slots[i] ?? 0) + ' / ' + max : null)
          .filter(Boolean).join(' · ')}</p>}
        {Object.entries(sheet.spellcasting).map(([id, casting]) => {
          const prepared = state.preparations?.[id] ?? casting.prepared;
          return <div key={id}>
            <h3>{itemName(id)}</h3>
            <p>Save DC {casting.saveDC} · Spell attack {signed(casting.attackModifier)}</p>
            {!!casting.cantrips.length && <p>Cantrips {spellNames(casting.cantrips)}</p>}
            {!!prepared.length && <p>Prepared {spellNames(prepared)}</p>}
            {!!casting.alwaysPrepared.length && <p>Always prepared {spellNames(casting.alwaysPrepared)}</p>}
          </div>;
        })}
        {innateSpells.length > 0 && <p>Innate spells {innateSpells.map(spell => {
          const uses = spell.poolId ? ` (${state.pools[spell.poolId] ?? 0} free casts remaining)` : '';
          return itemName(spell.spellId) + uses;
        }).join(', ')}</p>}
      </section>}
    <section>
      <h2>Features and abilities</h2>
      {sheet.lineage?.traits?.length > 0 && <p>Lineage traits {sheet.lineage.traits.map(trait => trait.name).join(', ')}</p>}
      {sheet.lineage?.animalForms?.knownForms?.length > 0 && <p>Known animal forms {
        sheet.lineage.animalForms.knownForms.map(id => {
          const name = rules.creation.beastshifterForms.find(form => form.id === id)?.name ?? itemName(id);
          return name + ' (' + state.animalForms.healthByForm[id] + '/' + sheet.lineage.animalForms.maximumHealth[id] +
            ' Health' + (state.animalForms.activeFormId === id ? ', active' : '') + ')';
        }).join(', ')
      }</p>}
      {sheet.features.map(feature => <div className="sa-print-sheet__feature" key={feature.id}>
        <h3>{feature.name}</h3><p>{feature.description}</p>
      </div>)}
      {featIds.map(id => {
        const feat = rules.feats.find(entry => entry.id === id);
        return <div className="sa-print-sheet__feature" key={id}>
          <h3>{itemName(id)}</h3>{feat?.description && <p>{feat.description}</p>}
        </div>;
      })}
    </section>
    <section>
      <h2>Notes</h2>
      {character.notes ? <p className="sa-print-sheet__notes">{character.notes}</p> : <div className="sa-print-sheet__blank" />}
    </section>
  </article>;
}
