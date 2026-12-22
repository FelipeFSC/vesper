import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createPublicationRegistry, formatSourceLabel, getSourceChipColors, itemVisibility, sourceEdition } from '../src/domain/publications.mjs';
import { publicationRegistry } from '../tools/fontes-5etools.mjs';

const definitions = JSON.parse(readFileSync(new URL('../data/cadastros/sources.json', import.meta.url), 'utf8'));
const registry = createPublicationRegistry(definitions);

test('chips usam as siglas e as cores estáveis por publicação', () => {
  for (const [source, label] of Object.entries({ PHB: "PHB'14", XPHB: "PHB'24", DMG: "DMG'14", XDMG: "DMG'24", MM: "MM'14", XMM: "MM'25" })) {
    assert.equal(formatSourceLabel(source), label);
    assert.equal(formatSourceLabel(' ' + source.toLowerCase() + ' '), label);
    assert.deepEqual(getSourceChipColors(source), getSourceChipColors(' ' + source.toLowerCase() + ' '));
  }
  const colors = ['PHB', 'XPHB', 'DMG', 'XDMG', 'MM', 'XMM', 'TCE', 'LMoP'].map((source) => JSON.stringify(getSourceChipColors(source)));
  assert.equal(new Set(colors).size, colors.length);
  assert.deepEqual(getSourceChipColors('XPHB'), {
    backgroundColor: 'hsl(207 69% 18% / 0.82)',
    borderColor: 'hsl(207 69% 52% / 0.72)',
    color: 'hsl(207 77% 77%)',
  });
  assert.equal(formatSourceLabel('Unlisted'), 'Unlisted');
  assert.equal(formatSourceLabel(''), '');
});

test('edições, grupos, aliases e exceções das publicações', () => {
  assert.equal(sourceEdition('2024-09-16'), '5e');
  assert.equal(sourceEdition('2024-09-17'), '5.5e');
  assert.equal(registry.lookup(' XGE ').edition, '5e');
  assert.equal(registry.lookup('xphb').edition, '5.5e');
  assert.equal(registry.lookup('PS-A').source, 'PSA');
  assert.equal(registry.lookup('MisMV2').edition, '5.5e');
  assert.equal(registry.lookup('EET').published, '');
  assert.equal(registry.lookup('EET').group, 'supplement');
  assert.ok(registry.lookup('Screen'));
  assert.ok(!registry.all.has(registry.canonical('Screen')));
  assert.equal(formatSourceLabel('xmm'), "MM'25");
  assert.equal(registry.definitions.length, new Set(registry.definitions.map((entry) => registry.canonical(entry.source))).size);
  const groups = registry.groups();
  assert.deepEqual(groups.map((group) => group.edition), ['5.5e', '5e']);
  for (const edition of groups) for (const group of edition.groups) {
    const dates = group.sources.map((entry) => entry.published || '9999');
    assert.deepEqual(dates, [...dates].sort());
  }
  assert.deepEqual(registry.normalizeSelection([' xphb ', 'PHB', 'XPHB', 'unknown', 'Screen']), ['PHB', 'XPHB']);
  assert.deepEqual(registry.normalizeSelection([]), []);
});

test('primeira fonte elegível e exceções manuais prevalecem', () => {
  const entries = [
    { source: 'A', name: 'Primeiro', group: 'other', published: '2020-01-01' },
    { source: 'a', name: 'Elegível', group: 'core', published: '2020-01-01' },
    { source: 'A', name: 'Duplicado', group: 'supplement', published: '2025-01-01' },
    { source: 'eet', name: 'Substituído', group: 'other', published: '2025-01-01' },
  ];
  const actual = createPublicationRegistry(publicationRegistry(entries));
  assert.equal(actual.lookup('a').name, 'Elegível');
  assert.equal(actual.lookup('eet').name, 'Elemental Evil Trinkets');
});

test('todas as fontes publicadas nos cadastros estão no registro', () => {
  for (const tab of ['attacks', 'items', 'spells', 'feats', 'backgrounds', 'species', 'options', 'classes', 'subclasses']) {
    const data = JSON.parse(readFileSync(new URL(`../data/cadastros/${tab}.json`, import.meta.url), 'utf8'));
    for (const source of Object.keys(data.sources)) assert.ok(registry.all.has(registry.canonical(source)), `${tab}: ${source}`);
  }
});

test('grupos e famílias filtram as fontes das versões e bases sem modificar os registros', () => {
  const records = [
    { id: 'old', source: 'PHB', rarity: 'Common' },
    { id: 'new', source: 'XPHB', rarity: 'Rare' },
    { id: 'family', kind: 'family', source: 'XDMG', bases: [{ id: 'old' }, { id: 'new' }], rarity: 'Rare' },
    { id: 'group', kind: 'group', source: 'XDMG', versions: ['old', 'family'], rarities: ['Common', 'Rare'] },
  ];
  const snapshot = JSON.stringify(records);
  assert.deepEqual(itemVisibility(records, (item) => ['XPHB', 'XDMG'].includes(item.source)).map((item) => [item.id, item.bases, item.versions, item.rarities]), [
    ['new', undefined, undefined, undefined], ['family', [{ id: 'new' }], undefined, undefined], ['group', undefined, ['family'], ['Rare']],
  ]);
  assert.deepEqual(itemVisibility(records, (item) => item.source === 'XDMG'), []);
  assert.deepEqual(itemVisibility(records, () => false), []);
  assert.equal(JSON.stringify(records), snapshot);
});
