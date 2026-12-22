export const SOURCE_GROUPS = [
  ['core', 'Básico'], ['setting', 'Cenário'], ['setting-alt', 'Cenário Alternativo'],
  ['supplement', 'Suplemento'], ['supplement-alt', 'Suplemento Alternativo'],
];
export const SOURCE_EDITIONS = [['5.5e', '5.5e (2024)'], ['5e', '5e (2014)']];
export const EDITION_CUTOFF = '2024-09-16';

export function normalizeSource(source) {
  return String(source ?? '').trim().toLocaleUpperCase('en-US');
}

export function sourceEdition(date) {
  return date ? (date > EDITION_CUTOFF ? '5.5e' : '5e') : '';
}

export function formatSourceLabel(source) {
  return ({ PHB: "PHB'14", DMG: "DMG'14", MM: "MM'14", XPHB: "PHB'24", XDMG: "DMG'24", XMM: "MM'25" })[normalizeSource(source)] || source || '';
}

export function getSourceChipColors(source) {
  let hash = 2166136261;
  for (const character of normalizeSource(source)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const unsignedHash = hash >>> 0;
  const hue = unsignedHash % 360;
  const saturation = 58 + ((unsignedHash >>> 8) % 19);
  const textLightness = 74 + ((unsignedHash >>> 16) % 9);
  return {
    backgroundColor: `hsl(${hue} ${saturation}% 18% / 0.82)`,
    borderColor: `hsl(${hue} ${saturation}% 52% / 0.72)`,
    color: `hsl(${hue} ${Math.min(saturation + 8, 90)}% ${textLightness}%)`,
  };
}

const compareSource = (a, b) => (a.published || '9999').localeCompare(b.published || '9999') ||
  normalizeSource(a.source).localeCompare(normalizeSource(b.source));

export function createPublicationRegistry(entries) {
  const byCode = new Map(), byId = new Map();
  for (const entry of entries) {
    const code = normalizeSource(entry.source), id = normalizeSource(entry.id);
    if (!byCode.has(code)) byCode.set(code, entry);
    if (id && !byId.has(id)) byId.set(id, entry);
  }
  const lookup = (source) => byCode.get(normalizeSource(source)) || byId.get(normalizeSource(source));
  const definitions = [...byCode.values()].filter((entry) => SOURCE_EDITIONS.some(([edition]) => edition === entry.edition) &&
    SOURCE_GROUPS.some(([group]) => group === entry.group)).sort(compareSource);
  const canonical = (source) => normalizeSource(lookup(source)?.source || source);
  const all = new Set(definitions.map((entry) => canonical(entry.source)));
  const normalizeSelection = (sources) => {
    const chosen = new Set(sources.map(canonical));
    return definitions.filter((entry) => chosen.has(canonical(entry.source))).map((entry) => entry.source);
  };
  const groups = (sources = definitions.map((entry) => entry.source)) => {
    const chosen = new Set(sources.map(canonical));
    return SOURCE_EDITIONS.map(([edition, label]) => ({ edition, label, groups: SOURCE_GROUPS.map(([group, title]) => ({
      group, title, sources: definitions.filter((entry) => entry.edition === edition && entry.group === group && chosen.has(canonical(entry.source))),
    })).filter((entry) => entry.sources.length) })).filter((entry) => entry.groups.length);
  };
  return { definitions, lookup, canonical, all, normalizeSelection, groups };
}

// A seleção de uma publicação controla somente o que pode ser escolhido.
// Os registros completos continuam disponíveis para referências de fichas.
export function itemVisibility(records, allowed) {
  const byId = new Map(records.map((record) => [record.id, record]));
  const visible = new Map();
  const resolving = new Set();
  function resolve(id) {
    if (visible.has(id)) return visible.get(id);
    const record = byId.get(id);
    if (!record || resolving.has(id) || !allowed(record)) return null;
    resolving.add(id);
    let result = record;
    if (record.kind === 'family' && record.bases?.length) {
      const bases = record.bases.filter((base) => resolve(base.id));
      result = bases.length ? { ...record, bases } : null;
    }
    if (record.kind === 'group' && record.versions?.length) {
      const versions = record.versions.filter((version) => resolve(version));
      result = versions.length ? { ...record, versions, rarities: [...new Set(versions.flatMap((version) => {
        const item = resolve(version);
        return item.rarities || [item.rarity];
      }).filter(Boolean))] } : null;
    }
    resolving.delete(id);
    visible.set(id, result);
    return result;
  }
  return records.map((record) => resolve(record.id)).filter(Boolean);
}
