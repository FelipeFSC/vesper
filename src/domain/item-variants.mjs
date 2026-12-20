// Materializa uma família de item mágico sobre uma de suas bases compatíveis.
export function resolveItemVariant(family, base) {
  const entry = family.bases?.find((item) => item.id === base?.id);
  if (!entry) return null;
  const result = JSON.parse(JSON.stringify(base));
  for (const key of Object.keys(result)) if (key.startsWith('_')) delete result[key];
  Object.assign(result, {
    id: family.id, baseRef: base.id, kind: 'item', name: entry.name,
    source: family.source, page: family.page, edition: family.edition, rarity: family.rarity,
    magic: true, attune: family.attune, cost: entry.cost, weight: entry.weight ?? base.weight,
    description: [family.description, base.description].filter(Boolean).join('\n\n'),
  });
  const bonus = family.weaponBonus || {};
  if (result.weapon) {
    result.weapon.bonusAttack = Number(result.weapon.bonusAttack || 0) + Number(bonus.attack || 0);
    result.weapon.bonusDamage = Number(result.weapon.bonusDamage || 0) + Number(bonus.damage || 0);
    if (bonus.critThreshold) result.weapon.critThreshold = bonus.critThreshold;
  }
  if (result.armor && family.bonus?.ac) result.armor.bonusAc = Number(result.armor.bonusAc || 0) + Number(family.bonus.ac);
  return result;
}
