import { useState } from 'react';
import { getCharacterById, getCharacters, request } from '../../lib/api';

export default function EquipmentTransfer({ character, rules, token, busy, onCommand }) {
  const [recipients, setRecipients] = useState(null);
  const [target, setTarget] = useState(null);
  const [instanceId, setInstanceId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const item = character.inventory.find(entry => entry.instanceId === instanceId);
  const label = entry => entry.customName || rules.equipment.items.find(definition =>
    definition.id === entry.definitionId)?.name || entry.definitionId;
  const eligible = character.inventory;
  const equipped = item && (item.attuned || item.worn || ['armor', 'mainHand', 'offHand']
    .some(slot => character.loadout[slot] === item.instanceId));
  const minimum = item && (equipped || item.chargesCurrent != null ? item.quantity : 1);

  async function loadRecipients() {
    setLoading(true);
    setError('');
    setTarget(null);
    try {
      const candidates = character.campaignId
        ? (await request(`/archipelago/campaigns/${character.campaignId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })).characters
        : (await getCharacters(token)).filter(candidate => !candidate.campaignId &&
          candidate.rulesVersion === 'SA-CHAR-1' && candidate.status === 'active');
      setRecipients(candidates.filter(candidate => candidate._id !== character._id));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  async function selectTarget(id) {
    setTarget(null);
    setError('');
    if (!id) return;
    setLoading(true);
    try {
      setTarget(await getCharacterById(token, id));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (!target || !item) return;
    const fields = new FormData(event.currentTarget);
    const result = await onCommand('equipment.transfer', {
      instanceId: item.instanceId,
      targetId: target._id,
      expectedTargetRevision: target.documentRevision,
      quantity: Number(fields.get('quantity')),
      ...(equipped && { unequip: fields.has('unequip') }),
    });
    if (result) setInstanceId('');
    setTarget(null);
  }

  if (character.campaignId ? !character.permissions?.canGM : character.permissions?.isOwner === false) return null;
  return <details className="sa-inventory-management" onToggle={event => {
    if (event.currentTarget.open && recipients === null && !loading) loadRecipients();
  }}>
    <summary>Transfer gear</summary>
    {loading && <p role="status">Loading transfer options.</p>}
    {error && <p role="alert">{error}</p>}
    {recipients?.length === 0 && <p>No other eligible characters are available.</p>}
    {eligible.length === 0 && <p>There is no transferable gear in this inventory.</p>}
    {recipients === null && !loading && error && <button type="button" onClick={loadRecipients}>Retry loading recipients</button>}
    {recipients?.length > 0 && eligible.length > 0 && <form onSubmit={submit}>
      <fieldset disabled={busy || loading}>
        <label>Gear <select value={item ? instanceId : ''} onChange={event => setInstanceId(event.target.value)} required>
          <option value="">Choose gear</option>
          {eligible.map(entry => <option key={entry.instanceId} value={entry.instanceId}>
            {label(entry)} ({entry.quantity})
          </option>)}
        </select></label>
        <label>Recipient <select value={target?._id ?? ''} onChange={event => selectTarget(event.target.value)} required>
          <option value="">Choose a character</option>
          {recipients.map(entry => <option key={entry._id} value={entry._id}>{entry.name}</option>)}
        </select></label>
        {item && <label>Transfer quantity <input key={item.instanceId} name="quantity" type="number"
          min={minimum} max={item.quantity} defaultValue={minimum} required /></label>}
        {equipped && <label><input key={item.instanceId} name="unequip" type="checkbox" required />
          {item.attuned ? 'Release attunement and unequip before transferring' : 'Unequip this gear before transferring'}</label>}
        <button type="submit" disabled={!target || !item}>Transfer gear</button>
      </fieldset>
    </form>}
  </details>;
}
