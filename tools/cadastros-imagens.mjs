/*
 * Plano 84: ilustração de classes, subclasses, espécies e antecedentes (campo `img` = caminho no repositório de imagens do 5etools).
 * Lê os arquivos fluff-* do 5etools-src. O endereço completo é montado no navegador (App.Dados5e.imgUrl).
 *   - importar-cadastros.mjs chama addImages() depois de montar cada cadastro;
 *   - sozinho, atualiza os cadastros já gerados sem regerar o resto:  node tools/cadastros-imagens.mjs [pasta do 5etools-src]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const lc = (s) => String(s || '').toLowerCase();

// name|source → fluff (resolvendo _copy, que herda as imagens da origem)
function fluffMap(list) {
  const map = new Map(list.map((f) => [lc(f.name) + '|' + lc(f.source), f]));
  const images = (f, depth = 0) => {
    if (!f || depth > 5) return [];
    if (f.images && f.images.length) return f.images;
    if (f._copy) return images(map.get(lc(f._copy.name) + '|' + lc(f._copy.source)), depth + 1);
    return [];
  };
  return (name, source) => {
    const im = images(map.get(lc(name) + '|' + lc(source))).find((x) => x && x.href && x.href.type === 'internal' && x.href.path);
    return im ? im.href.path : null;
  };
}

export function loadFluff(SRC) {
  const D = path.join(SRC, 'data');
  const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
  const cls = [], subs = [];
  for (const f of fs.readdirSync(path.join(D, 'class')).filter((x) => /^fluff-class-.*\.json$/.test(x))) {
    const j = read(path.join('class', f));
    cls.push(...(j.classFluff || []));
    subs.push(...(j.subclassFluff || []));
  }
  const subMap = new Map(subs.map((f) => [[f.shortName || f.name, f.source, f.className, f.classSource].map(lc).join('|'), f]));
  const subByName = new Map(subs.map((f) => [[f.name, f.source, f.className].map(lc).join('|'), f]));
  const races = read('fluff-races.json').raceFluff || [], backgrounds = read('fluff-backgrounds.json').backgroundFluff || [];
  const credits = new Map();
  for (const f of [...cls, ...subs, ...races, ...backgrounds]) {
    for (const im of f.images || []) {
      if (im?.href?.type === 'internal' && im.href.path && im.credit) credits.set(im.href.path, im.credit);
    }
  }
  return {
    cls: fluffMap(cls),
    sub: (r) => {
      const f = subMap.get([r.shortName || r.name, r.source, r.className, r.classSource].map(lc).join('|')) || subByName.get([r.name, r.source, r.className].map(lc).join('|'))
        || subs.find((x) => lc(x.className) === lc(r.className) && lc(x.source) === lc(r.source) && (lc(x.shortName) === lc(r.shortName) || lc(x.name) === lc(r.name)));
      const im = f && (f.images || []).find((x) => x && x.href && x.href.type === 'internal' && x.href.path);
      return im ? im.href.path : null;
    },
    race: fluffMap(races),
    bg: fluffMap(backgrounds),
    credits,
  };
}

// kind: 'classes' | 'subclasses' | 'species' | 'backgrounds'. Grava r.img (ou apaga, se não houver). Devolve quantos ganharam imagem.
export function addImages(kind, list, F) {
  const byId = new Map(list.map((r) => [r.id, r]));
  const get = { classes: (r) => F.cls(r.name, r.source), subclasses: (r) => F.sub(r), species: (r) => F.race(r.name, r.source), backgrounds: (r) => F.bg(r.name, r.source) }[kind];
  let n = 0;
  for (const r of list) {
    let p = get(r);
    // cópia (subclasse de 2014 ligada à classe de 2024): a imagem da original
    if (!p && r.copyOf && byId.get(r.copyOf)) p = get(byId.get(r.copyOf));
    if (!p && r.variantOf && byId.get(r.variantOf)) p = get(byId.get(r.variantOf));
    if (p) { r.img = p; n++; } else delete r.img;
    const credit = F.credits.get(p);
    if (credit) r.imgCredit = credit; else delete r.imgCredit;
  }
  return n;
}

// Sozinho: atualiza data/cadastros/{classes,subclasses,species,backgrounds}.{json,js}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const SRC = path.resolve(process.argv[2] || 'D:/Projetos/5etools-src');
  const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'cadastros');
  const F = loadFluff(SRC);
  for (const kind of ['classes', 'subclasses', 'species', 'backgrounds']) {
    const file = path.join(OUT, kind + '.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const n = addImages(kind, data[kind], F);
    const json = JSON.stringify(data);
    fs.writeFileSync(file, json);
    const jsFile = path.join(OUT, kind + '.js');
    const head = fs.readFileSync(jsFile, 'utf8').split(/\r?\n/)[0];
    fs.writeFileSync(jsFile, head + '\n(window.VesperCadastros = window.VesperCadastros || {}).' + kind + ' = ' + json + ';\n');
    console.log(kind + ': ' + n + ' de ' + data[kind].length + ' com imagem');
  }
}
