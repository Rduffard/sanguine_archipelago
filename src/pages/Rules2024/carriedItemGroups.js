export default function carriedItemGroups(items, definition) {
  const groups = new Map();
  for (const item of items) {
    const entry = definition(item.definitionId);
    const interchangeable = entry && !entry.magic && entry.purchaseScrollLevel === undefined &&
      !item.customName && !item.notes && item.chargesCurrent === undefined;
    const key = interchangeable ? 'definition:' + item.definitionId : 'instance:' + item.instanceId;
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return groups;
}
