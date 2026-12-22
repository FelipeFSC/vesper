import fs from 'node:fs';
import { normalizeSource, sourceEdition, SOURCE_GROUPS } from '../src/domain/publications.mjs';

// Os registros do 5etools usam `source`, que nem sempre coincide com o `id`
// de books.json/adventures.json (por exemplo, PSA e PS-A).
export function sourceNames(entries) {
  const names = new Map();
  for (const entry of entries) {
    if (entry.source && entry.name && !names.has(entry.source)) names.set(entry.source, entry.name);
  }
  for (const entry of entries) {
    if (entry.id && entry.name && !names.has(entry.id)) names.set(entry.id, entry.name);
  }
  for (const entry of entries) {
    if (entry.parentSource && entry.parentName && !names.has(entry.parentSource)) names.set(entry.parentSource, entry.parentName);
  }
  return (source) => names.get(source) || globalThis.Parser?.SOURCE_JSON_TO_FULL?.[source] || source;
}

// Publicações que não têm registro próprio em books.json/adventures.json.
// Os cinco primeiros seguem as exceções do Arcane Bazaar; os demais cobrem
// os cadastros e as criaturas do Vésper.
const supplements = [
  ['EET', 'Elemental Evil Trinkets'],
  ['HAT-LMI', 'Honor Among Thieves: Legendary Magic Items'],
  ['MCV2DC', 'Monstrous Compendium Volume 2: Dragonlance Creatures'],
  ['RoTOS', 'The Rise of Tiamat Online Supplement'],
  ['TftYP', 'Tales from the Yawning Portal'],
];
const extraGroups = {
  EEPC: 'supplement', ESK: 'supplement', MisMV1: 'supplement', MFF: 'supplement',
  MCV3MC: 'supplement-alt', SADS: 'supplement-alt', VD: 'supplement',
};

export function publicationRegistry(entries, parser = globalThis.Parser) {
  const publications = new Map();
  const add = (entry, replace = false) => {
    const source = entry.source || entry.id;
    if (!source || !entry.name) return;
    const code = normalizeSource(source);
    const previous = publications.get(code);
    const eligible = (group) => SOURCE_GROUPS.some(([key]) => key === group);
    if (!replace && previous && (eligible(previous.group) || !eligible(entry.group))) return;
    const published = entry.published || '';
    publications.set(code, {
      source, id: entry.id || source, name: entry.name, published,
      group: entry.group || '', edition: entry.edition || sourceEdition(published),
    });
  };
  for (const entry of entries) add(entry);
  for (const [source, group] of Object.entries(extraGroups)) add({
    source, group, name: parser?.SOURCE_JSON_TO_FULL?.[source], published: parser?.SOURCE_JSON_TO_DATE?.[source],
  });
  add({ source: 'MisMV2', name: 'Misplaced Monsters: Volume 2', group: 'supplement', published: '2026-12-02' });
  for (const [source, name] of supplements) add({ source, name, group: 'supplement', edition: '5e' }, true);
  return [...publications.values()];
}

export function writePublications(file, entries) {
  const registry = publicationRegistry(entries);
  fs.writeFileSync(file, JSON.stringify(registry, null, 2) + '\n');
  return registry;
}

export function checkPublicationCoverage(registry, sources) {
  const known = new Set(registry.flatMap((entry) => [normalizeSource(entry.source), normalizeSource(entry.id)]));
  const missing = [...new Set(sources)].filter((source) => source && !known.has(normalizeSource(source)));
  if (missing.length) console.warn('Fontes sem registro de publicação: ' + missing.join(', '));
  return missing;
}
