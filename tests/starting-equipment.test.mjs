import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAGIC_RARITIES, startingMagicSlots, trinketTables, magicItemChoices, magicItemTree, filterMagicTree, magicTreeLeaves } from '../src/domain/starting-equipment.mjs';
import { itemVisibility } from '../src/domain/publications.mjs';
import { resolveItemVariant } from '../src/domain/item-variants.mjs';

const items = JSON.parse(readFileSync(new URL('../data/cadastros/items.json', import.meta.url), 'utf8')).items;
const counts = (edition, level, scenario) => Object.keys(MAGIC_RARITIES).map((rarity) => startingMagicSlots(edition, level, scenario).filter((slot) => slot.rarity === rarity).length);

test('equipamento inicial por edição, nível e cenário', () => {
  const classic = {
    low: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 1, 0, 0], [0, 2, 0, 0]],
    standard: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 2, 0, 0], [0, 2, 1, 0]],
    high: [[0, 0, 0, 0], [0, 1, 0, 0], [0, 3, 1, 0], [0, 3, 2, 1]],
  };
  const revised = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [2, 3, 1, 0], [2, 4, 3, 1]];
  for (let level = 1; level <= 20; level++) {
    const band = level <= 4 ? 0 : level <= 10 ? 1 : level <= 16 ? 2 : 3;
    for (const [scenario, table] of Object.entries(classic)) assert.deepEqual(counts('2014', level, scenario), table[band]);
    assert.deepEqual(counts('2024', level), revised[level === 1 ? 0 : band + 1]);
    const slots = startingMagicSlots('2024', level);
    assert.equal(new Set(slots.map((slot) => slot.key)).size, slots.length);
  }
});

test('bugigangas usam o dado e intervalos da tabela, inclusive 00', () => {
  const tables = trinketTables(items);
  const get = (id) => tables.find((table) => table.id === id);
  for (const id of ['trinket-phb', 'trinket-xphb', 'trinket-eet']) {
    const table = get(id);
    assert.equal(table.sides, 100);
    assert.equal(table.rows.length, 100);
    assert.equal(table.rows.at(-1).to, 100);
  }
  assert.equal(get('trinket-xphb').rows.at(-1).range, '00');
  assert.equal(get('aerenal-trinket-erlw').sides, 8);
  assert.equal(get('goose-egg-trinket-bgg').rows.at(-1).to, 12);
  assert.deepEqual([get('trinket-cos').rows.at(-1).from, get('trinket-cos').rows.at(-1).to], [99, 100]);
  assert.deepEqual(trinketTables([{ name: 'Trinket', description: '| d6 | Trinket |\n| 1 | incomplete |' }]), []);
});

test('sorteio inclui variantes concretas e o resolvedor mantém os bônus e a fonte', () => {
  const choices = magicItemChoices(items);
  assert.equal(new Set(choices.map((item) => item.id)).size, choices.length);
  assert.ok(choices.every((item) => item.magic && Object.hasOwn(MAGIC_RARITIES, item.rarity) && item.kind !== 'family' && item.kind !== 'group'));
  const family = items.find((item) => item.id === 'f-1-weapon-xdmg');
  const base = items.find((item) => item.id === 'longsword-xphb');
  const choice = choices.find((item) => item.familyRef === family.id && item.baseRef === base.id);
  assert.equal(choice.name, '+1 Longsword');
  const result = resolveItemVariant(family, base);
  assert.equal(result.name, choice.name);
  assert.equal(result.source, 'XDMG');
  assert.equal(result.baseRef, base.id);
  assert.equal(result.weapon.bonusAttack, 1);
  assert.equal(result.weapon.bonusDamage, 1);
  assert.equal(result.weapon.damage.dice, base.weapon.damage.dice);
  assert.ok(result.description.includes(family.description));
  assert.equal(base.weapon.bonusAttack || 0, 0);
  assert.equal(resolveItemVariant(family, { id: 'incompatible' }), null);
  assert.equal(magicItemChoices([family]).length, 0);
  const armor = items.find((item) => item.kind === 'family' && item.name === '+1 Armor' && item.edition === '2024');
  const armorBase = items.find((item) => item.id === armor.bases[0].id);
  assert.equal(resolveItemVariant(armor, armorBase).armor.bonusAc, 1);
});

test('seletor hierárquico conserva versões e bases e deduplica os candidatos de sorteio', () => {
  const tree = magicItemTree(items);
  const rare = filterMagicTree(tree, (leaf) => leaf.rarity === 'Rare');
  const group = rare.find((node) => node.id === 'g-armor-of-resistance-xdmg');
  const fire = group.children.find((node) => node.id === 'f-armor-of-fire-resistance-xdmg');
  assert.ok(fire.children.some((node) => node.id === 'f-armor-of-fire-resistance-xdmg::chain-mail-xphb'));
  assert.equal(rare.some((node) => node.id === fire.id), false);
  assert.equal(rare.some((node) => node.id === fire.children[0].id), false);
  const common = filterMagicTree(tree, (leaf) => leaf.rarity === 'Common');
  const potion = common.find((node) => node.id === 'g-potions-of-healing-xdmg');
  assert.deepEqual(potion.children.map((node) => node.id), ['potion-of-healing-xdmg']);
  assert.equal(common.some((node) => node.id === 'potion-of-healing-xdmg'), false);
  const leaves = magicTreeLeaves(tree);
  assert.equal(leaves.length, new Set(leaves.map((leaf) => leaf.id)).size);
  assert.equal(leaves.filter((leaf) => leaf.id === 'potion-of-healing-dmg').length, 1);
  const restricted = magicItemTree(itemVisibility(items, (item) => item.source !== 'XPHB'), items);
  assert.equal(magicTreeLeaves(restricted).some((leaf) => leaf.baseRef === 'chain-mail-xphb'), false);
});
