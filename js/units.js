'use strict';
/*
 * Conversor de unidades (Plano 25): pés, milhas, libras… → metros, km, kg, litros, pela tabela prática
 * usada nos livros em português (1 pé = 0,3 m; 5 pés = 1,5 m). Opcional: quem chama decide se converte.
 *   App.Units.toBR(texto)  → texto com as medidas convertidas
 *   App.Units.mode()       → 'orig' | 'br' (preferência deste navegador)
 */
(function (App) {
  const KEY = 'vesper-unidades';
  const num = (v) => {
    const r = Math.round(v * 10) / 10;
    return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };
  const n = (s) => Number(String(s).replace(/,/g, ''));
  // [expressão, fator, unidade]; a ordem importa (milhas por hora antes de milhas, "5-foot" antes de "foot")
  const RULES = [
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)(?:miles? per hour|mph)\b/gi, 1.5, 'km/h'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)miles?\b/gi, 1.5, 'km'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)(?:fluid ounces?|fl\.? oz\.?)/gi, 30, 'ml'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)gallons?\b/gi, 4, 'L'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)quarts?\b/gi, 1, 'L'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)pints?\b/gi, 0.5, 'L'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)(?:pounds?|lbs?\.?)(?![a-z])/gi, 0.5, 'kg'],
    [/(\d[\d,]*(?:\.\d+)?)(\s*|-)(?:feet|foot|ft\.?)(?![a-z])/gi, 0.3, 'm'],
  ];
  function toBR(text) {
    let s = String(text == null ? '' : text);
    // Alcances "80/320 ft." → "24/96 m"
    // "ft." que também fecha a frase: o ponto fica
    const dot = (m, at, all) => (/\.$/.test(m) && (at + m.length >= all.length || /^\s+[A-Z{]/.test(all.slice(at + m.length))) ? '.' : '');
    s = s.replace(/(\d[\d,]*)\/(\d[\d,]*)\s*(?:feet|foot|ft\.?)(?![a-z])/gi, (m, a, b, at, all) => `${num(n(a) * 0.3)}/${num(n(b) * 0.3)} m${dot(m, at, all)}`);
    for (const [re, k, unit] of RULES) s = s.replace(re, (m, v, sep, at, all) => `${num(n(v) * k)}${sep === '-' ? '-' : ' '}${unit}${dot(m, at, all)}`);
    return s;
  }
  const Units = {
    toBR,
    mode() { try { return localStorage.getItem(KEY) === 'br' ? 'br' : 'orig'; } catch { return 'orig'; } },
    setMode(m) { try { localStorage.setItem(KEY, m === 'br' ? 'br' : 'orig'); } catch { /* sem armazenamento: vale só agora */ } Units._mem = m; },
    // Converte só se a preferência for Brasil
    show(text) { return (Units._mem || Units.mode()) === 'br' ? toBR(text) : String(text == null ? '' : text); },
  };
  // =============== Plano 40: unidade da mesa (e a de cada pessoa) ===============
  // Tudo fica guardado em metros, quilos, km/h e litros; cada tela mostra na unidade de quem vê,
  // pela tabela prática: 1 pé = 0,3 m · 1 milha = 1,5 km · 1 mph = 1,5 km/h · 1 libra = 0,5 kg · 1 onça fluida = 30 ml · 1 galão = 4 L
  const MINE = 'vesper-unidades-minhas';
  Units.CATS = [
    ['dist', 'Distância', [['metric', 'Metros / Quilômetros'], ['imperial', 'Pés / Milhas']]],
    ['weight', 'Peso', [['metric', 'Quilogramas'], ['imperial', 'Libras']]],
    ['speed', 'Velocidade', [['metric', 'Quilômetros por hora'], ['imperial', 'Milhas por hora']]],
    ['liquid', 'Líquidos', [['metric', 'Litros / Mililitros'], ['imperial', 'Galões / Onças']]],
  ];
  Units.DEFAULT = { dist: 'metric', weight: 'metric', speed: 'metric', liquid: 'metric' };
  const ok = (v) => v === 'metric' || v === 'imperial';
  // da mesa (o mestre escolhe)
  Units.table = () => Object.assign({}, Units.DEFAULT, ((App.Store && App.Store.state && App.Store.state.rules) || {}).units);
  // desta pessoa: null = igual à mesa
  Units.mine = function () {
    if (Units._mine !== undefined) return Units._mine;
    try { const o = JSON.parse(localStorage.getItem(MINE) || 'null'); Units._mine = o && typeof o === 'object' ? o : null; } catch { Units._mine = null; }
    return Units._mine;
  };
  Units.setMine = function (o) {
    Units._mine = o ? Object.fromEntries(Units.CATS.map(([k]) => [k, ok(o[k]) ? o[k] : Units.table()[k]])) : null;
    try { if (Units._mine) localStorage.setItem(MINE, JSON.stringify(Units._mine)); else localStorage.removeItem(MINE); } catch { /* vale só agora */ }
  };
  Units.sys = function (cat) { const m = Units.mine(); return m && ok(m[cat]) ? m[cat] : (ok(Units.table()[cat]) ? Units.table()[cat] : 'metric'); };
  const plural = (v, one, many) => num(v) + ' ' + (Math.abs(v - 1) < 1e-9 ? one : many);
  // distância guardada em metros → texto na unidade de quem vê
  Units.dist = function (m) {
    m = Number(m) || 0;
    if (Units.sys('dist') === 'imperial') return Math.abs(m) >= 1500 ? plural(m / 1500, 'milha', 'milhas') : plural(m / 0.3, 'pé', 'pés');
    return Math.abs(m) >= 1000 ? num(m / 1000) + ' km' : num(m) + ' m';
  };
  // número nos campos (sempre em m ou em pés, para digitar) e a volta para metros
  Units.distUnit = () => (Units.sys('dist') === 'imperial' ? 'pés' : 'm');
  Units.distIn = (m) => Math.round((Number(m) || 0) / (Units.sys('dist') === 'imperial' ? 0.3 : 1) * 100) / 100;
  Units.distOut = (v) => (Number(String(v).replace(',', '.')) || 0) * (Units.sys('dist') === 'imperial' ? 0.3 : 1);
  Units.weight = (kg) => (Units.sys('weight') === 'imperial' ? plural((Number(kg) || 0) / 0.5, 'libra', 'libras') : num(Number(kg) || 0) + ' kg');
  Units.speed = (kmh) => (Units.sys('speed') === 'imperial' ? num((Number(kmh) || 0) / 1.5) + ' mph' : num(Number(kmh) || 0) + ' km/h');
  Units.liquid = function (l) {
    l = Number(l) || 0;
    if (Units.sys('liquid') === 'imperial') return l >= 4 ? plural(l / 4, 'galão', 'galões') : plural(l * 1000 / 30, 'onça', 'onças');
    return l >= 1 ? num(l) + ' L' : num(l * 1000) + ' ml';
  };
  // Medidas do texto original dos cadastros. A conversão é apenas visual.
  const descriptionUnits = {
    squareFoot: ['square feet|square foot|sq\\.? ft\\.?|ft²', 'dist', 0.09, 'pés²', 'm²'],
    cubicFoot: ['cubic feet|cubic foot|cu\\.? ft\\.?|ft³', 'dist', 0.027, 'pés³', 'm³'],
    mph: ['miles? per hour|mph', 'speed', 1.5, 'mph', 'km/h'],
    fluidOunce: ['fluid ounces?|fl\\.? oz\\.?', 'liquid', 0.03, 'onças fluidas', 'L'],
    foot: ['feet|foot|ft\\.?', 'dist', 0.3, 'pés', 'm'],
    mile: ['miles?|mi\\.?', 'dist', 1.5, 'milhas', 'km'],
    inch: ['inches|inch|in\\.?', 'dist', 2.54, 'pol', 'cm'],
    pound: ['pounds?|lbs?\\.?', 'weight', 0.5, 'lb', 'kg'],
    ounce: ['ounces?|oz\\.?', 'weight', 0.028349523125, 'onças', 'kg'],
    pint: ['pints?|pt\\.?', 'liquid', 0.5, 'pintas', 'L'],
    quart: ['quarts?|qt\\.?', 'liquid', 1, 'quartos', 'L'],
    gallon: ['gallons?|gal\\.?', 'liquid', 4, 'galões', 'L'],
  };
  const fractions = { '¼': 1/4, '½': 1/2, '¾': 3/4, '⅐': 1/7, '⅑': 1/9, '⅒': 1/10, '⅓': 1/3, '⅔': 2/3, '⅕': 1/5, '⅖': 2/5, '⅗': 3/5, '⅘': 4/5, '⅙': 1/6, '⅚': 5/6, '⅛': 1/8, '⅜': 3/8, '⅝': 5/8, '⅞': 7/8 };
  const numberPattern = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
  const fractionPattern = '[' + Object.keys(fractions).join('') + ']';
  const quantityPattern = `(?:${numberPattern}\\s+\\d+/\\d+|${numberPattern}\\s*${fractionPattern}|${fractionPattern}|${numberPattern})`;
  const rangePattern = `${quantityPattern}(?:\\s*(?:/|–|—|-|\\bto\\b)\\s*${quantityPattern})?`;
  const unitPattern = Object.values(descriptionUnits).map(([pattern]) => pattern).join('|');
  const quantityRegex = new RegExp(`^(${quantityPattern})(?:\\s*(/|–|—|-|\\bto\\b)\\s*(${quantityPattern}))?$`, 'i');
  const unitRegexes = Object.entries(descriptionUnits).map(([key, [pattern]]) => [key, new RegExp('^(?:' + pattern + ')$', 'i')]);
  const measurementPattern = new RegExp(`(?<![\\p{L}\\p{N}.,/])(${rangePattern})(\\s*|-)(` + unitPattern + ')(?![\\p{L}\\p{N}²³])(?:\\s*(per minute|/min))?', 'giu');
  const unitNamePattern = new RegExp('^(?:' + unitPattern + ')$', 'i');
  function parseNumber(value) {
    const parts = value.trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
    if (parts) return Number(parts[1] || 0) + Number(parts[2]) / Number(parts[3]);
    const fraction = fractions[value.slice(-1)];
    return fraction ? Number(value.slice(0, -1).replace(/,/g, '').trim() || 0) + fraction : n(value);
  }
  function parseQuantity(value) {
    const source = value.trim();
    const slash = source.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (slash && Number(slash[1]) < Number(slash[2]) && [2, 3, 4, 8, 16].includes(Number(slash[2]))) {
      return { values: [parseNumber(slash[1] + '/' + slash[2])], separator: '' };
    }
    if (/^\d+\s+\d+\/\d+$/.test(source)) return { values: [parseNumber(source)], separator: '' };
    const parts = source.match(quantityRegex);
    if (!parts) return { values: [NaN], separator: '' };
    return { values: [parts[1], parts[3]].filter(Boolean).map(parseNumber), separator: parts[2] === '/' ? '/' : parts[2] ? '–' : '' };
  }
  function identifyUnit(unit, context) {
    const key = unitRegexes.find(([, pattern]) => pattern.test(unit))?.[0];
    if (key === 'inch' && /^in\.?$/i.test(unit) && !/\b(length|width|height|diameter|wide|tall|long|thick|comprimento|largura|altura)\b/i.test(context)) return null;
    if (key !== 'ounce') return key;
    if (/\b(weigh\w*|weight|mass|peso|massa)\b/i.test(context)) return key;
    if (/\b(liquid\w*|water|wine|oil|acid|poison|potion|ink|líquido\w*|água|veneno|poção|óleo)\b/i.test(context)) return 'fluidOunce';
    return /\b(powder|dust|gold|silver|pó|ouro|prata)\b/i.test(context) ? key : null;
  }
  const validQuantity = (q) => q.values.every(Number.isFinite);
  Units.descriptionTokens = (text, context = text) => {
    const source = String(text ?? '').replace(/\bper (mile|pound|gallon)\b/gi, 'per 1 $1');
    const result = [];
    let last = 0;
    for (const match of source.matchAll(measurementPattern)) {
      const unit = identifyUnit(match[3], String(context) + ' ' + source.slice(Math.max(0, match.index - 45), match.index + match[0].length + 45));
      const quantity = parseQuantity(match[1]);
      if (!unit || !validQuantity(quantity) || (/^in\.?$/i.test(match[3]) && /^\s*\d/.test(source.slice(match.index + match[0].length)))) continue;
      result.push(source.slice(last, match.index));
      const trailingDot = /\.$/.test(match[0]) && !match[4] && (match.index + match[0].length === source.length || /^\s+[A-Z]/.test(source.slice(match.index + match[0].length)));
      result.push({ ...quantity, unit, perMinute: !!match[4], original: match[0] });
      if (trailingDot) result.push('.');
      last = match.index + match[0].length;
    }
    result.push(source.slice(last));
    return result;
  };
  // Cabeçalhos com unidade isolada ou entre parênteses podem dar unidade às células numéricas.
  Units.descriptionHeading = (text) => {
    const source = String(text ?? '').trim();
    if (Units.descriptionTokens(source).some((part) => typeof part !== 'string')) return null;
    const match = source.match(/\(([^()]+)\)\s*$/);
    const suffix = !match && source.match(new RegExp('(?:^|\\s)(' + unitPattern + ')$', 'i'));
    const candidate = (match ? match[1] : suffix ? suffix[1] : source).trim();
    if (!unitNamePattern.test(candidate)) return null;
    const unit = identifyUnit(candidate, source);
    return unit ? { unit, prefix: match ? source.slice(0, match.index) + '(' : source.slice(0, source.length - candidate.length), suffix: match ? ')' : '' } : null;
  };
  Units.descriptionCell = (text, heading) => {
    if (!heading || !quantityRegex.test(String(text).trim())) return null;
    const quantity = parseQuantity(String(text));
    return validQuantity(quantity) ? { ...quantity, unit: heading.unit } : null;
  };
  Units.descriptionSystem = (unit) => Units.sys(descriptionUnits[unit][1]);
  Units.descriptionUnitLabel = (unit, system) => {
    const [, category, , imperial, metric] = descriptionUnits[unit];
    return system === 'imperial' ? imperial : category === 'liquid' ? 'L / ml' : metric;
  };
  const descriptionNumber = (value) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: value !== 0 && Math.abs(value) < 0.05 ? Math.min(15, Math.ceil(-Math.log10(Math.abs(value))) + 1) : 1 }).format(value);
  Units.descriptionSquares = (measurement) => measurement.unit === 'foot' ? measurement.values.map((value) => descriptionNumber(value / 5)).join(measurement.separator) : '';
  Units.descriptionValue = (measurement, system, includeSquares = true) => {
    const [, category, factor, imperial, metric] = descriptionUnits[measurement.unit];
    const values = measurement.values.map((value) => system === 'metric' ? value * factor : value);
    const smallLiquid = system === 'metric' && category === 'liquid' && Math.max(...values) < 1;
    const singular = { foot: 'pé', mile: 'milha', ounce: 'onça', fluidOunce: 'onça fluida', pint: 'pinta', quart: 'quarto', gallon: 'galão' };
    const label = system === 'imperial' ? (values.length === 1 && values[0] === 1 ? singular[measurement.unit] || imperial : imperial) : smallLiquid ? 'ml' : metric;
    const squares = includeSquares ? Units.descriptionSquares(measurement) : '';
    return values.map((value) => descriptionNumber(smallLiquid ? value * 1000 : value)).join(measurement.separator) + ' ' + label + (measurement.perMinute ? '/min' : '') + (squares ? ' (' + squares + ')' : '');
  };
  // unidade escrita nas cenas antigas → metros por unidade (0 = não reconhecida)
  Units.legacyFactor = function (u) {
    const k = String(u == null ? 'm' : u).trim().toLowerCase().replace(/\.$/, '');
    if (['', 'm', 'metro', 'metros'].includes(k)) return 1;
    if (['pé', 'pe', 'pés', 'pes', 'ft', 'feet', 'foot'].includes(k)) return 0.3;
    if (['km', 'quilômetro', 'quilômetros', 'quilometro', 'quilometros'].includes(k)) return 1000;
    if (['mi', 'milha', 'milhas', 'mile', 'miles'].includes(k)) return 1500;
    return 0;
  };
  App.Units = Units;
})(window.App);
