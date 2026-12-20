export const MAGIC_RARITIES = { Common: 'Comum', Uncommon: 'Incomum', Rare: 'Raro', 'Very Rare': 'Muito raro' };

// DMG 2014: Pouca magia, Magia padrão e Muita magia. PHB 2024: uma progressão única.
export function startingMagicSlots(edition, level, scenario = 'standard') {
  const band = level <= 4 ? 0 : level <= 10 ? 1 : level <= 16 ? 2 : 3;
  const classic = {
    low: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 1, 0, 0], [0, 2, 0, 0]],
    standard: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 2, 0, 0], [0, 2, 1, 0]],
    high: [[0, 0, 0, 0], [0, 1, 0, 0], [0, 3, 1, 0], [0, 3, 2, 1]],
  };
  const revised = [[level > 1 ? 1 : 0, 0, 0, 0], [1, 1, 0, 0], [2, 3, 1, 0], [2, 4, 3, 1]];
  const counts = edition === '2014' ? (classic[scenario] || classic.standard)[band] : revised[band];
  return Object.keys(MAGIC_RARITIES).flatMap((rarity, i) => Array.from({ length: counts[i] }, (_, index) => ({ key: rarity + ':' + index, rarity })));
}

// As tabelas de descrição já importadas usam uma coluna de dado e outra de resultado.
function parseTrinketTable(record) {
  const lines = String(record.description || '').split(/\r?\n/);
  const header = lines.findIndex((line) => /^\s*\|\s*(?:1)?d\d+\s*\|[^|]+\|\s*$/i.test(line));
  if (header < 0) return null;
  const cells = (line) => line.trim().slice(1, -1).split('|').map((value) => value.trim());
  const sides = Number(/d(\d+)/i.exec(cells(lines[header])[0])[1]);
  const rows = [];
  const covered = new Set();
  const number = (text) => sides === 100 && text === '00' ? 100 : Number(text);
  for (let i = header + 1; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i++) {
    const [range, text] = cells(lines[i]);
    const match = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(range);
    if (!match || !text) return null;
    const from = number(match[1]), to = number(match[2] || match[1]);
    if (from < 1 || to < from || to > sides) return null;
    for (let value = from; value <= to; value++) {
      if (covered.has(value)) return null;
      covered.add(value);
    }
    rows.push({ from, to, range, text });
  }
  return covered.size === sides ? { id: record.id, name: record.name, source: record.source, sides, rows } : null;
}

export function trinketTables(records) {
  return records.filter((record) => /trinket/i.test(record.name) && !record.magic).map(parseTrinketTable).filter(Boolean);
}

// Uma entrada por item concreto, incluindo cada base de uma família. Os grupos
// não são itens: suas versões já estão presentes individualmente no catálogo.
export function magicItemChoices(records) {
  const byId = new Map(records.map((record) => [record.id, record]));
  return records.flatMap((record) => {
    if (!record.magic || !Object.hasOwn(MAGIC_RARITIES, record.rarity) || record.kind === 'group') return [];
    if (record.kind !== 'family') return [record];
    return (record.bases || []).filter((entry) => byId.has(entry.id)).map((entry) => ({
      id: record.id + '::' + entry.id, familyRef: record.id, baseRef: entry.id,
      name: entry.name, source: record.source, edition: record.edition, rarity: record.rarity,
      category: byId.get(entry.id).category || record.category, magic: true,
      categories: [...new Set([...(record.categories || []), ...(byId.get(entry.id).categories || []), byId.get(entry.id).category || record.category])],
    }));
  });
}

// Constrói a hierarquia com o catálogo visível e preserva as relações do catálogo
// completo, inclusive quando a fonte de um grupo ou de uma base foi desativada.
export function magicItemTree(visible, records = visible) {
  const available = new Map(visible.map((item) => [item.id, item]));
  const all = new Map(records.map((item) => [item.id, item]));
  const members = new Set(records.filter((item) => item.magic && item.kind === 'group').flatMap((item) => item.versions || []));
  const choices = new Map();
  for (const item of magicItemChoices(visible)) {
    if (item.baseItem && all.has(item.baseItem) && !available.has(item.baseItem)) continue;
    const id = item.familyRef || item.id;
    const list = choices.get(id) || [];
    list.push({ ...item, choice: item, baseSource: available.get(item.baseRef || item.baseItem)?.source });
    choices.set(id, list);
  }
  function entry(item) {
    const leaves = choices.get(item.id) || [];
    if (!leaves.length) return null;
    return item.kind === 'family' ? { ...item, children: leaves } : leaves[0];
  }
  return visible.flatMap((item) => {
    if (item.kind === 'group' && item.magic) {
      const children = [...new Set(item.versions || [])].map((id) => available.get(id)).filter(Boolean).map(entry).filter(Boolean);
      return children.length ? [{ ...item, children }] : [];
    }
    if (members.has(item.id)) return [];
    const node = entry(item);
    return node ? [node] : [];
  });
}

export function filterMagicTree(nodes, predicate) {
  return nodes.flatMap((node) => {
    if (!node.children) return predicate(node) ? [node] : [];
    const children = filterMagicTree(node.children, predicate);
    return children.length ? [{ ...node, children }] : [];
  });
}

export function magicTreeLeaves(nodes) {
  const leaves = new Map();
  function collect(node) {
    if (node.children) node.children.forEach(collect);
    else leaves.set(node.id, node.choice || node);
  }
  nodes.forEach(collect);
  return [...leaves.values()];
}
