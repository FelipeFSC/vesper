'use strict';
import { flushSync, mount, unmount } from 'svelte';
import AssistantSteps from '../src/ui/AssistantSteps.svelte';
import { MAGIC_RARITIES, startingMagicSlots, trinketTables, magicItemTree, magicTreeLeaves, filterMagicTree } from '../src/domain/starting-equipment.mjs';
import { resolveItemVariant } from '../src/domain/item-variants.mjs';
/*
 * Assistente de D&D 5e (Plano 51, parte B), no modelo do Charactermancer do Roll20: cria a ficha 5e pelos cadastros e sobe de nível.
 *   App.Assist5e.open({ actor, onDone(res) })   res = { d: dnd5e pronto, name }
 *   - sem actor (ou ficha sem classe): cria do zero (nível 1–20, com tudo o que é escolha até o nível);
 *   - com actor que já tem classe: sobe de nível (só o que os níveis novos pedem; o resto da ficha fica como está).
 * Abas: Regras · Classe · Espécie · Antecedente · Atributos · Escolhas · Magias · Equipamento · Aparência · Resumo.
 * Plano 84: ilustrações (App.Dados5e.artOf), etapa Aparência (nome, imagem do personagem e do token, guardadas só ao criar)
 *   e o Resumo com a ficha completa só para leitura. Quem abre o assistente diz como guardar e mostrar imagens:
 *   App.Assist5eHost = { store(blob) → id, src(id) → url }. res.look = { size, color, art, artY, img, imgFromArt, artCrop, imgStyle, token3d } (ids).
 * As escolhas saem dos cadastros (formato de benefícios de tools/cadastros-beneficios.mjs):
 *   perícias e proficiências à escolha, aumentos de atributo, talentos (ASI ou talento), opções de classe por nível,
 *   especialização, magias à escolha (listas de talentos e espécies), magias da classe (truques e preparadas no limite).
 * Validação só avisa (decisão do usuário): o Resumo lista o que falta e deixa criar mesmo assim.
 */
(function (App) {
  const { U } = App;
  const h = U.h;
  const R = App.Regras5e, D5 = App.Dados5e;
  const editionName = D5.editionName;
  const sourceChip = App.Fontes.chip;
  const ic = (n, cls) => { const t = document.createElement('template'); t.innerHTML = App.Icons.svg(n, cls); return t.content.firstChild; };
  const btnI = (icon, label, attrs = {}) => h('button', Object.assign({ class: 'btn small' }, attrs), ic(icon), label);
  const iconBtn = (icon, title, onclick, attrs = {}) => h('button', Object.assign({ class: 'icon-btn', title, 'aria-label': title, onclick }, attrs), ic(icon));
  const num = (v, d = 0) => { const n = Number(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? n : d; };
  const keyOf = (s) => String(s || '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sg = R.sign;
  // append que ignora vazios (o append nativo escreve "null")
  const put = (el, ...kids) => { el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false && x !== '')); return el; };

  const A5 = App.Assist5e || {};
  App.Assist5e = A5;
  const STEPS = [['regras', 'settings-2', 'Regras'], ['classe', 'shield', 'Classe'], ['especie', 'footprints', 'Espécie'], ['antecedente', 'scroll-text', 'Antecedente'],
    ['atributos', 'dumbbell', 'Atributos'], ['escolhas', 'list-ordered', 'Escolhas'], ['magias', 'sparkles', 'Magias'], ['equip', 'backpack', 'Equipamento'], ['aparencia', 'user-round', 'Aparência'], ['resumo', 'check', 'Resumo']];
  const KIND_ICON = { classes: 'shield', subclasses: 'git-branch', species: 'footprints', backgrounds: 'scroll-text' };
  const POINT_COST = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
  const STANDARD = [15, 14, 13, 12, 10, 8];
  const KIND_PT = { skill: 'Perícia', tool: 'Ferramenta', language: 'Idioma', weapon: 'Arma', armor: 'Armadura', save: 'Salvaguarda', skillToolLanguage: 'Perícia, ferramenta ou idioma', abil: 'Atributo de conjuração' };
  const SCHOOL = { A: 'Abjuration', C: 'Conjuration', D: 'Divination', E: 'Enchantment', V: 'Evocation', I: 'Illusion', N: 'Necromancy', T: 'Transmutation' };
  const ASI_BLOCKS = [{ choose: { from: R.AB, count: 1, amount: 2 } }, { choose: { from: R.AB, count: 2, amount: 1 } }];

  // ---------- Dados ----------
  const X = {};
  const byId = (tab, id) => (id && D5.byId[tab] ? D5.byId[tab].get(id) : null) || null;
  async function loadAll(withItems) {
    const tabs = ['classes', 'subclasses', 'species', 'backgrounds', 'feats', 'options', 'spells'].concat(withItems ? ['items'] : []);
    await Promise.all(tabs.map((t) => D5.load(t)));
    for (const t of tabs) X[t] = D5.lists[t];
  }

  // ---------- O que cada escolha oferece ----------
  const skillOpts = (ids) => (ids || R.SKILLS.map((s) => s[0])).map((id) => ({ v: id, label: R.SKILL[id] ? R.SKILL[id][1] : id }));
  const abilOpts = (ks) => (ks || R.AB).map((k) => ({ v: k, label: R.AB_PT[k] }));
  function listOpts(kind, from) {
    if (kind === 'skill') return skillOpts(from.map(keyOf).filter((k) => R.SKILL[k]));
    if (kind === 'save' || kind === 'abil') return abilOpts(from);
    return from.map((x) => ({ v: x, label: x }));
  }
  // Filtro das magias à escolha: "level=0|class=Cleric", "level=1;2|school=V;E"
  function spellFilter(str) {
    const f = {};
    for (const part of String(str || '').split('|')) {
      const m = /^\s*([a-z ]+)\s*=\s*(.+)$/i.exec(part);
      if (m) f[m[1].trim().toLowerCase()] = m[2].split(/[;,]/).map((x) => x.trim()).filter(Boolean);
    }
    return (sp) => (!f.level || f.level.map(Number).includes(num(sp.level))) && (!f.class || f.class.some((c) => (sp.classes || []).includes(c) || (sp.classesExpanded || []).includes(c)))
      && (!f.school || f.school.some((s) => (SCHOOL[s] || s) === sp.school));
  }

  // Qual lista de magias vale: a pré-escolhida (linhagem, "Magic Initiate (Wizard)") ou a escolha da pessoa
  // "High Elf Lineage" ↔ "High Elf"; "Wizard" ↔ "Wizard Spells"
  const preIndex = (groups, pre) => {
    const p = String(pre || '').toLowerCase().replace(/ lineage$/, '').trim();
    return p ? groups.findIndex((g) => { const n = String(g.name || '').toLowerCase().replace(/ spells$/, '').trim(); return n && (p.includes(n) || n.includes(p)); }) : -1;
  };
  const chosenGroup = (key) => { const v = (A5.st.ch[key + ':sg'] || [])[0]; return v == null || v === '' ? -1 : num(v, -1); };
  function groupIndex(groups, key, pre) {
    if (groups.length <= 1) return 0;
    const i = preIndex(groups, pre);
    return i >= 0 ? i : chosenGroup(key);
  }
  // Benefícios de uma fonte → escolhas (o que é fixo entra direto em apply)
  function benefitChoices(out, b, base) {
    if (!b) return;
    const ab = b.ability || [];
    if (ab.length > 1 || (ab.length === 1 && (ab[0].choose || ab[0].weighted))) out.push(Object.assign({}, base, { key: base.key + ':ab', type: 'ability', blocks: ab, label: 'Aumento de atributo' }));
    (b.proficiencies || []).forEach((p, i) => {
      if (p.choose && (p.choose.from || []).length) out.push(Object.assign({}, base, { key: base.key + ':pf' + i, type: 'list', kind: p.kind, opts: listOpts(p.kind, p.choose.from), count: p.choose.count || 1, label: KIND_PT[p.kind] || p.kind }));
      for (const [k, n] of Object.entries(p.any || {})) {
        if (p.kind === 'skill' && k === 'any') out.push(Object.assign({}, base, { key: base.key + ':pa' + i, type: 'list', kind: 'skill', opts: skillOpts(), count: n, label: 'Perícia à escolha' }));
        else if (p.kind === 'save') out.push(Object.assign({}, base, { key: base.key + ':pa' + i, type: 'list', kind: 'save', opts: abilOpts(), count: n, label: 'Salvaguarda' }));
        else out.push(Object.assign({}, base, { key: base.key + ':pa' + i + k, type: 'text', kind: p.kind, count: n, label: (KIND_PT[p.kind] || p.kind) + ' à escolha' + (/Standard/.test(k) ? ' (padrão)' : /Gaming/.test(k) ? ' (jogo)' : /Artisan/.test(k) ? ' (artesão)' : /Musical/.test(k) ? ' (instrumento)' : ''), skillToo: p.kind === 'skillToolLanguage' }));
      }
    });
    (b.expertise || []).forEach((e, i) => {
      const n = e.choose ? e.choose.count || 1 : Object.values(e.any || {})[0] || 0;
      if (n) out.push(Object.assign({}, base, { key: base.key + ':ex' + i, type: 'expertise', count: n, label: 'Especialização', from: e.choose ? e.choose.from.map(keyOf) : null }));
    });
    if (b.spells) {
      const S = b.spells, groups = S.groups || [];
      if (S.ability && S.ability.choose) out.push(Object.assign({}, base, { key: base.key + ':sab', type: 'list', kind: 'abil', opts: abilOpts(S.ability.choose), count: 1, label: 'Atributo de conjuração' }));
      const gi = groupIndex(groups, base.key, base.groupPre);
      if (groups.length > 1 && preIndex(groups, base.groupPre) < 0)
        out.push(Object.assign({}, base, { key: base.key + ':sg', type: 'group', opts: groups.map((g, j) => ({ v: String(j), label: g.name || 'Lista ' + (j + 1) })), count: 1, label: 'Lista de magias' }));
      const g = groups[gi];
      if (g) g.items.forEach((it, j) => {
        if (!it.choose || it.how === 'expanded') return;
        if (it.at && num(String(it.at).replace(/\D/g, '')) > A5.st.level) return;
        out.push(Object.assign({}, base, { key: base.key + ':sp' + gi + '_' + j, type: 'spell', count: it.count || 1, filter: it.choose, label: it.label || 'Magia', how: it.how, uses: it.uses || '' }));
      });
    }
    (b.options || []).forEach((o, i) => out.push(Object.assign({}, base, { key: base.key + ':op' + i, type: 'option', types: String(o.type || '').split(','), count: o.count || 1, label: o.name || 'Opção' })));
    if (b.resist && b.resist.choose) out.push(Object.assign({}, base, { key: base.key + ':rs', type: 'list', kind: 'resist', opts: b.resist.choose.from.map((x) => ({ v: x, label: x })), count: b.resist.choose.count || 1, label: 'Resistência' }));
  }
  // Escolhas de um talento escolhido (recursivo: o talento traz as dele)
  function featChoices(out, featId, base) {
    const f = byId('feats', featId);
    if (!f) return;
    benefitChoices(out, f.benefits, Object.assign({}, base, { key: 'ft:' + base.key, source: 'Talento: ' + f.name }));
  }
  // Regras da casa: os valores de cada aumento continuam os mesmos, e só
  // a escolha do atributo muda. Penalidades fixas continuam no atributo original.
  function freeAbilityBenefits(benefits) {
    if (!benefits?.ability?.length) return benefits;
    const ability = benefits.ability.map((block) => {
      const fixed = Object.entries(block.fixed || {});
      const weights = fixed.filter(([, value]) => value > 0).map(([, value]) => value);
      if (block.weighted) weights.push(...block.weighted.weights);
      if (block.choose) weights.push(...Array.from({ length: block.choose.count || 1 }, () => block.choose.amount || 1));
      // Todos os atributos já recebem o mesmo bônus: não há escolha a fazer.
      const allSame = !block.choose && !block.weighted && weights.length === R.AB.length && weights.every((value) => value === weights[0]);
      if (!weights.length || allSame) return block;
      const penalties = Object.fromEntries(fixed.filter(([, value]) => value < 0));
      const result = { ...block, weighted: { from: R.AB, weights: weights.sort((a, b) => b - a) } };
      delete result.choose;
      delete result.fixed;
      if (Object.keys(penalties).length) result.fixed = penalties;
      return result;
    });
    return { ...benefits, ability };
  }
  // Benefícios da espécie com a opção (a opção traz só o que muda)
  function speciesBenefits(sp, optName) {
    const o = optName && App.Fontes.speciesOption(sp, optName);
    const benefits = o && o.benefits ? Object.assign({}, sp.benefits || {}, o.benefits) : sp.benefits || {};
    const st = A5.st;
    return st.edicao === '2014' && st.spFreeAbility ? freeAbilityBenefits(benefits) : benefits;
  }
  const backgroundRule = (bg, rule) => A5.st.edicao === '2024' && D5.recordEdition(bg) === '2024' && A5.st[rule];
  const backgroundBenefits = (bg) => backgroundRule(bg, 'bgFreeAbility') ? freeAbilityBenefits(bg.benefits || {}) : bg.benefits || {};
  // Opção de classe com contagem por nível: quantas a mais no nível L
  const inc = (arr, L) => Math.max(0, num((arr || [])[L - 1]) - (L > 1 ? num((arr || [])[L - 2]) : 0));

  // Multiclasse (Plano 52): ao subir de nível, os níveis novos vão para uma classe (st.ci: índice na ficha; igual ao total de classes = classe nova)
  const target = () => (A5.st.mode === 'up' ? (A5.st.base0.classes || [])[A5.st.ci] || null : null);
  const clsFrom = () => (A5.st.mode === 'new' ? 0 : target() ? num(target().level, 1) : 0);
  const clsTo = () => (A5.st.mode === 'new' ? A5.st.level : clsFrom() + (A5.st.level - A5.st.fromLevel));
  A5.clsTo = clsTo;
  // Requisito de multiclasse: linhas = OU; condições da linha = E; a condição de atributo vale com qualquer um dos atributos dela
  function reqOk(rec, abil) {
    const rows = ((rec && rec.multiclass) || {}).requirements || [];
    if (!rows.length) return true;
    return rows.some((row) => row.every((p) => p.type !== 'ability' || (p.abilities || []).some((k) => num(abil[k]) >= num(p.min))));
  }
  const reqTxt = (rec) => (((rec && rec.multiclass) || {}).requirements || []).map((row) => row.filter((p) => p.type === 'ability').map((p) => p.abilities.map((k) => R.AB_SH[k]).join(' ou ') + ' ' + p.min).join(' e ')).join('; ou ');
  // Todas as escolhas até o nível (no subir de nível, só as dos níveis novos)
  function needs() {
    const st = A5.st, out = [];
    const cls = byId('classes', st.classId), sub = byId('subclasses', st.subId), sp = byId('species', st.speciesId), bg = byId('backgrounds', st.bgId);
    const isNew = st.mode === 'new';
    const CL = clsTo(), CF = clsFrom();
    const lv = (L) => L > CF;
    if (cls) {
      // Classe nova na multiclasse: só as proficiências de multiclasse (e as escolhas delas)
      const profs = isNew ? cls.proficiencies || [] : !target() ? ((cls.multiclass || {}).proficiencies || []) : [];
      profs.forEach((p, i) => {
        if (p.choose && (p.choose.from || []).length) out.push({ key: (isNew ? 'cls:pf' : 'mc:pf') + i, level: 1, source: cls.name, type: 'list', kind: p.kind, opts: listOpts(p.kind, p.choose.from), count: p.choose.count || 1, label: KIND_PT[p.kind] || p.kind });
      });
      for (const f of cls.features || []) {
        if (num(f.level) > CL || !lv(num(f.level))) continue;
        if (f.mark === 'asi') {
          const key = 'asi:' + f.level;
          out.push({ key, level: num(f.level), source: cls.name, type: 'asi', label: 'Aumento de atributo ou talento', count: 1 });
          const v = st.ch[key];
          if (v && v.mode === 'feat' && v.feat) featChoices(out, v.feat, { key, level: num(f.level) });
        }
        if (/^expertise$/i.test(f.name)) out.push({ key: 'exp:' + f.level, level: num(f.level), source: cls.name, type: 'expertise', count: 2, label: 'Especialização' });
      }
      (cls.featProgression || []).forEach((fp, i) => {
        for (let L = 1; L <= CL; L++) {
          const n = inc(fp.byLevel, L);
          if (!n || !lv(L)) continue;
          const key = 'fp:' + i + ':' + L;
          out.push({ key, level: L, source: cls.name, type: 'feat', category: fp.category, count: n, label: fp.name || 'Talento' });
          for (const id of [].concat(st.ch[key] || [])) featChoices(out, id, { key: key + ':' + id, level: L });
        }
      });
      const optProg = (rec, who) => (rec.optionProgression || []).forEach((op, i) => {
        for (let L = 1; L <= CL; L++) {
          const n = inc(op.byLevel, L);
          if (n && lv(L)) out.push({ key: 'op:' + who + i + ':' + L, level: L, source: rec.name, type: 'option', types: String(op.type || '').split(','), count: n, label: op.name || 'Opções' });
        }
      });
      optProg(cls, 'c');
      if (sub) optProg(sub, 's');
    }
    if (isNew && sp) {
      benefitChoices(out, speciesBenefits(sp, st.speciesOpt), { key: 'sp', level: 0, groupPre: App.Fontes.speciesOption(sp, st.speciesOpt)?.name || '', source: sp.name + (st.speciesOpt ? ' (' + st.speciesOpt + ')' : '') });
      (sp.feats || []).forEach((f, i) => {
        const key = 'spft:' + i;
        if (f.feat) featChoices(out, f.feat, { key, level: 0 });
        else { out.push({ key, level: 0, source: sp.name, type: 'feat', category: f.category || '', count: f.count || 1, label: 'Talento' + (f.category ? ' de ' + (f.category === 'Origin' ? 'origem' : f.category) : '') }); for (const id of [].concat(st.ch[key] || [])) featChoices(out, id, { key: key + ':' + id, level: 0 }); }
      });
    }
    if (isNew && bg) {
      benefitChoices(out, backgroundBenefits(bg), { key: 'bg', level: 0, source: bg.name });
      const freeFeat = backgroundRule(bg, 'bgFreeFeat');
      (bg.feats || []).forEach((f, i) => {
        const id = freeFeat ? st.ch['bgft:' + i] : f.feat;
        if (id) featChoices(out, id, { key: 'bgft:' + i, level: 0, groupPre: freeFeat ? '' : f.choice });
      });
    }
    // Aumentos de atributo da origem ficam na aba Atributos
    for (const c of out) c.tab = c.type === 'ability' && c.level === 0 ? 'atributos' : 'escolhas';
    return out;
  }
  const picks = (key) => [].concat(A5.st.ch[key] || []).filter((x) => x != null && x !== '');
  const featMatches = (category, feat) => {
    if (!category) return true;
    if (category === 'Fighting Style/FS:P') return feat.category === 'Fighting Style' || feat.category === 'Fighting Style (Paladin)';
    if (category === 'Fighting Style/FS:R') return feat.category === 'Fighting Style' || feat.category === 'Fighting Style (Ranger)';
    return feat.category === category;
  };
  function done(c) {
    const v = A5.st.ch[c.key];
    if (c.type === 'ability') { const blk = c.blocks[(v && v.alt) || 0] || {}; return !blk.choose && !blk.weighted || ((v && v.picks) || []).filter(Boolean).length >= (blk.weighted ? blk.weighted.weights.length : blk.choose.count); }
    if (c.type === 'asi') return !!v && (v.mode === 'feat' ? !!v.feat : ((v.picks || []).filter(Boolean).length >= ((v.alt || 0) === 0 ? 1 : 2)));
    return picks(c.key).length >= c.count;
  }

  // ---------- Montar a ficha a partir das escolhas ----------
  const addList = (d, k, vals) => { const cur = String(d.prof[k] || '').split(/\s*,\s*/).filter(Boolean); for (const v of vals) if (v && !cur.some((x) => x.toLowerCase() === String(v).toLowerCase())) cur.push(v); d.prof[k] = cur.join(', '); };
  const PROF_KEY = { armor: 'armor', weapon: 'weapons', tool: 'tools', language: 'langs' };
  function abilityBonus(blocks, v, add) {
    const alt = (v && v.alt) || 0, blk = (blocks || [])[alt] || {};
    if (blk.fixed) for (const [k, n] of Object.entries(blk.fixed)) add(k, num(n), blk.max);
    if (blk.weighted) blk.weighted.weights.forEach((w, i) => { const k = ((v && v.picks) || [])[i]; if (k) add(k, w, blk.max); });
    if (blk.choose) for (const k of ((v && v.picks) || []).filter(Boolean).slice(0, blk.choose.count)) add(k, blk.choose.amount || 1, blk.max);
  }
  // PV a mais por nível escrito no texto (Dwarven Toughness, Tough)
  const perLevelOf = (txt) => (/hit point maximum increases by an amount equal to twice your (character )?level/i.test(txt) ? 2 : /hit point maximum increases by (\d+),? and it increases by \1 every time you gain a level/i.test(txt) ? num(RegExp.$1) : 0);

  function build(base) {
    const st = A5.st;
    const cls = byId('classes', st.classId), sub = byId('subclasses', st.subId), sp = byId('species', st.speciesId), bg = byId('backgrounds', st.bgId);
    const d = st.mode === 'up' ? R.norm(clone(base)) : R.blank(st.edicao);
    if (st.mode === 'new' && base) for (const k of ['bio', 'itens', 'moedas', 'attacks', 'recursos', 'tendencia']) if (base[k] && (Array.isArray(base[k]) ? base[k].length : typeof base[k] === 'object' ? Object.keys(base[k]).length : base[k])) d[k] = clone(base[k]);
    d.edicao = st.edicao;
    const F5 = App.Ficha5e;
    const bonus = {}, caps = {};
    const addAb = (k, n, max) => { if (!R.AB.includes(k)) return; bonus[k] = (bonus[k] || 0) + n; if (max) caps[k] = Math.max(caps[k] || 20, max); };
    const spellsToAdd = []; // { id, from, always, how }
    const fixedBenefits = (b, from, key, pre, atLevel, cls2) => {
      if (!b) return;
      F5.applyBenefits(d, b);
      const ab = b.ability || [];
      if (ab.length === 1 && ab[0].fixed && !ab[0].choose && !ab[0].weighted) abilityBonus(ab, null, addAb);
      for (const e of b.expertise || []) for (const s of e.fixed || []) d.skills[keyOf(s)] = 2;
      const groups = (b.spells && b.spells.groups) || [];
      const gi = groupIndex(groups, key || '', pre);
      if (groups[gi]) for (const it of groups[gi].items) {
        if (!it.spell || it.how === 'expanded') continue;
        if (it.at && num(String(it.at).replace(/\D/g, '')) > (atLevel || st.level)) continue;
        spellsToAdd.push({ id: it.spell, from, always: true, cls: cls2 || '' });
      }
    };
    const lvNew = (L) => L > clsFrom();
    // Classe (no subir de nível, só a classe escolhida muda; as outras ficam)
    if (cls) {
      const ci = st.mode === 'new' ? 0 : st.ci;
      const prev = d.classes[ci] || null;
      const c0 = R.classFrom(cls, clsTo());
      c0.sub = sub ? R.subFrom(sub) : prev ? prev.sub || null : null;
      // PV rolado: por nível da classe
      const oldRolls = prev ? prev.rolls || (ci === 0 ? d.hp.rolls : null) || {} : {};
      c0.rolls = Object.assign({}, oldRolls, st.hpMethod === 'roll' ? st.hpRolls : {});
      if (st.mode === 'new') d.classes = [c0];
      else d.classes[ci] = c0;
      if (st.mode === 'new') {
        for (const s of cls.saves || []) d.saves[s] = true;
        F5.applyProfs(d, cls.proficiencies || []);
      } else if (!prev) F5.applyProfs(d, (cls.multiclass || {}).proficiencies || []);
      // Recursos com usos na tabela da classe (Rages, Focus Points…)
      const NOT_USES = /mastery|damage|known|cantrip|spell|slot|level|dice|die|bonus|invocation|prepared|sneak|movement|martial arts|infusion|metamagic|maneuver/i;
      for (const col of R.columnsAt(c0)) {
        if (!/^\d+$/.test(col.value) || NOT_USES.test(col.name)) continue;
        const r = d.recursos.find((x) => x.name === col.name);
        if (r) { r.cur = Math.max(0, num(r.cur) + num(col.value) - num(r.max)); r.max = num(col.value); }
        else d.recursos.push({ name: col.name, cur: num(col.value), max: num(col.value), reset: 'long' });
      }
      // Magias sempre preparadas da subclasse (pelo nível da classe)
      if (sub && sub.spells) fixedBenefits({ spells: sub.spells }, sub.shortName || sub.name, '', '', clsTo(), cls.name);
    }
    // Espécie e antecedente (só ao criar)
    if (st.mode === 'new' && sp) {
      F5.applySpecies(d, sp);
      if (st.speciesOpt) { d.especie.option = st.speciesOpt; F5.applySpeciesOption(d, st.speciesOpt); }
      if (st.size) d.tamanho = st.size;
      fixedBenefits(speciesBenefits(sp, st.speciesOpt), sp.name, 'sp', App.Fontes.speciesOption(sp, st.speciesOpt)?.name || '');
      const txt = (sp.traits || []).concat((App.Fontes.speciesOption(sp, st.speciesOpt) || {}).traits || []).map((t) => t.text).join('\n');
      d.hp.perLevel = num(d.hp.perLevel) + perLevelOf(txt);
    }
    if (st.mode === 'new' && bg) { F5.applyBackground(d, bg); fixedBenefits(backgroundBenefits(bg), bg.name); }
    // Talentos (fixos do antecedente e da espécie, e os escolhidos)
    const featIds = [];
    if (st.mode === 'new' && bg) {
      d.antecedente.feats = [];
      const freeFeat = backgroundRule(bg, 'bgFreeFeat');
      (bg.feats || []).forEach((f, i) => {
        const id = freeFeat ? st.ch['bgft:' + i] : f.feat;
        const rec = byId('feats', id);
        if (!id || !rec) return;
        const pre = freeFeat ? '' : f.choice;
        const name = rec.name + (pre ? ' (' + pre + ')' : '');
        d.antecedente.feats.push({ ref: id, name });
        featIds.push({ id, key: 'bgft:' + i, pre, name });
      });
    }
    if (st.mode === 'new' && sp) (sp.feats || []).forEach((f, i) => { if (f.feat) featIds.push({ id: f.feat, key: 'spft:' + i }); });
    // Escolhas
    const all = needs();
    for (const c of all) {
      const v = st.ch[c.key];
      // Um bloco pode conter valores fixos e escolhas pendentes, como as
      // penalidades raciais. Os valores fixos valem desde a prévia inicial.
      if (v == null && c.type !== 'ability') continue;
      if (c.type === 'list') {
        for (const x of picks(c.key).slice(0, c.count)) {
          if (c.kind === 'skill') d.skills[x] = Math.max(1, num(d.skills[x]));
          else if (c.kind === 'save') d.saves[x] = true;
          else if (c.kind === 'resist') { const cur = String(d.defesas.resist || '').split(/\s*,\s*/).filter(Boolean); if (!cur.includes(x)) cur.push(x); d.defesas.resist = cur.join(', '); }
          else if (PROF_KEY[c.kind]) addList(d, PROF_KEY[c.kind], [x]);
        }
      } else if (c.type === 'text') {
        for (const x of picks(c.key).slice(0, c.count)) {
          if (R.SKILL[x]) d.skills[x] = Math.max(1, num(d.skills[x]));
          else addList(d, PROF_KEY[c.kind] || 'tools', [x]);
        }
      } else if (c.type === 'expertise') {
        for (const x of picks(c.key).slice(0, c.count)) d.skills[x] = 2;
      } else if (c.type === 'ability') abilityBonus(c.blocks, v, addAb);
      else if (c.type === 'asi') {
        if (v.mode === 'feat' && v.feat) featIds.push({ id: v.feat, key: c.key });
        else abilityBonus(ASI_BLOCKS, v, addAb);
      } else if (c.type === 'feat') { for (const id of picks(c.key).slice(0, c.count)) featIds.push({ id, key: c.key + ':' + id }); }
      else if (c.type === 'option') {
        for (const id of picks(c.key).slice(0, c.count)) {
          const o = byId('options', id);
          if (o && !d.caract.some((f) => f.ref === o.id)) d.caract.push({ id: U.uid('ft_'), source: c.source === (sub && sub.name) ? 'Subclasse' : 'Classe', name: o.name, level: c.level, text: o.description || '', ref: o.id, gen: 'option' });
        }
      } else if (c.type === 'spell') {
        for (const id of picks(c.key).slice(0, c.count)) spellsToAdd.push({ id, from: c.source.replace(/^Talento: /, ''), always: true });
      }
    }
    // Talentos: entram em Talentos, com os benefícios fixos
    for (const f of featIds) {
      const r = byId('feats', f.id);
      if (!r) continue;
      if (!d.talentos.some((t) => t.ref === r.id && t.gen === f.key)) d.talentos.push({ id: U.uid('tl_'), ref: r.id, name: f.name || r.name, source: r.source, text: r.description || '', gen: f.key });
      fixedBenefits(r.benefits, r.name, 'ft:' + f.key, f.pre);
      if (st.mode === 'new' || lvNew(num((all.find((c) => c.key === f.key) || {}).level))) d.hp.perLevel = num(d.hp.perLevel) + perLevelOf(r.description || '');
    }
    // Atributos: base + bônus (até 20, ou o máximo do bônus)
    if (st.mode === 'new') for (const k of R.AB) d.abil[k] = Math.min(Math.max(caps[k] || 20, num(st.base[k], 10)), num(st.base[k], 10) + (bonus[k] || 0));
    else for (const k of R.AB) if (bonus[k]) d.abil[k] = Math.min(Math.max(caps[k] || 20, num(d.abil[k], 10)), num(d.abil[k], 10) + bonus[k]);
    // Magias: as fixas e as escolhidas (sempre preparadas) + as da classe
    const addSp = (id, from, always, prepared, cls2) => {
      const r = byId('spells', id);
      if (!r) return;
      const ex = d.magia.list.find((s) => s.ref === id);
      if (ex) { if (always) { ex.always = true; ex.from = ex.from || from; } return; }
      F5.addSpell(d, r, always ? from : '', cls2 || '');
      const row = d.magia.list.find((s) => s.ref === id);
      if (row) { row.prepared = !!prepared || !!always; row.gen = 'assist'; }
    };
    for (const s of spellsToAdd) addSp(s.id, s.from, true, false, s.cls);
    const cn = cls ? cls.name : '';
    for (const id of st.spells.cantrips) addSp(id, '', false, true, cn);
    for (const id of st.spells.list) addSp(id, '', false, true, cn);
    // Características até o nível (sem repetir)
    F5.syncFeatures(d);
    // Equipamento inicial (só ao criar)
    if (st.mode === 'new') equipInto(d);
    d.criacao = { edicao: st.edicao, metodo: st.method, base: clone(st.base), nivel: st.level, em: Date.now() };
    return d;
  }

  // ---------- Equipamento inicial ----------
  function equipGroups() {
    const cls = byId('classes', A5.st.classId), bg = byId('backgrounds', A5.st.bgId);
    return [['cls', cls], ['bg', bg]].filter((x) => x[1]).flatMap(([who, rec]) => (rec.equipment || []).map((g, i) => ({ key: who + i, who: rec.name, opts: g.options || [] })));
  }
  // Item "à escolha" do pacote: armas pela categoria; ferramentas, instrumentos e focos pelo texto do item
  const GENERIC = {
    weaponMartial: (it) => it.weapon && it.weapon.category === 'martial',
    weaponSimple: (it) => it.weapon && it.weapon.category === 'simple',
    weaponMartialMelee: (it) => it.weapon && it.weapon.category === 'martial' && it.weapon.kind !== 'ranged',
    weaponSimpleMelee: (it) => it.weapon && it.weapon.category === 'simple' && it.weapon.kind !== 'ranged',
    setGaming: (it) => /gaming set/i.test(it.description || ''),
    toolArtisan: (it) => it.category === 'Tool' && /artisan|• craft:/i.test(it.description || ''),
    instrumentMusical: (it) => it.category === 'Instrument' || /musical instrument/i.test(it.description || ''),
    focusSpellcastingHoly: (it) => it.category === 'Spellcasting Focus' && /holy symbol/i.test(it.description || ''),
    focusSpellcastingArcane: (it) => it.category === 'Spellcasting Focus' && /arcane focus/i.test(it.description || ''),
    focusSpellcastingDruidic: (it) => it.category === 'Spellcasting Focus' && /druidic focus/i.test(it.description || ''),
  };
  // Alguns itens vêm sem edição no cadastro: o livro decide (XPHB = 2024)
  const itemEd = (it) => D5.recordEdition(it) || '2014';
  const genericItems = (type) => D5.visible('items').filter((it) => it.kind !== 'family' && it.kind !== 'group' && !it.magic && itemEd(it) === A5.st.edicao && (GENERIC[type] || (() => false))(it));
  let startingCatalog = null;
  function startingEquipmentCatalog() {
    if (!D5.lists.items) return null;
    if (!startingCatalog) {
      const records = D5.visible('items');
      const tree = magicItemTree(records, D5.lists.items);
      const magic = magicTreeLeaves(tree);
      startingCatalog = { tables: trinketTables(records), tree, magic, byId: new Map(magic.map((item) => [item.id, item])) };
    }
    return startingCatalog;
  }
  function magicSlots(st) {
    return st.mode === 'new' && st.initialMagic ? startingMagicSlots(st.edicao, st.level, st.magicScenario) : [];
  }
  const magicAllowed = (item, st) => !!item && (st.magicOtherEditions || D5.matchesEdition(item, st.edicao));
  function availableTrinketTables(st) {
    const primary = st.edicao === '2014' ? 'trinket-phb' : 'trinket-xphb';
    return (startingEquipmentCatalog()?.tables || []).filter((table) => !['trinket-phb', 'trinket-xphb'].includes(table.id) || table.id === primary)
      .sort((a, b) => Number(b.id === primary) - Number(a.id === primary) || a.name.localeCompare(b.name));
  }
  function currentTrinket(st) {
    if (!st.initialTrinkets || !st.trinketChoice) return null;
    const table = availableTrinketTables(st).find((entry) => entry.id === st.trinketChoice.tableId);
    const row = table?.rows.find((entry) => entry.from === st.trinketChoice.from);
    return row ? { table, row, roll: st.trinketChoice.roll, rollSides: st.trinketChoice.rollSides || table.sides } : null;
  }
  function reconcileStartingEquipment(st) {
    if (st.mode !== 'new') return;
    const slots = magicSlots(st);
    const catalog = startingEquipmentCatalog();
    for (const [key, id] of Object.entries(st.magicSelections)) {
      const slot = slots.find((entry) => entry.key === key);
      const item = catalog?.byId.get(id);
      if (!slot || (catalog && (!magicAllowed(item, st) || item.rarity !== slot.rarity))) delete st.magicSelections[key];
    }
    if (!st.initialTrinkets || (catalog && st.trinketChoice && !currentTrinket(st))) st.trinketChoice = null;
    if (!st.initialTrinkets || (catalog && st.trinketTable !== 'all' && !availableTrinketTables(st).some((table) => table.id === st.trinketTable))) st.trinketTable = 'all';
  }
  function resetStartingEquipment(st) {
    st.trinketTable = 'all';
    st.trinketChoice = null;
    st.magicSelections = {};
    st.magicScenario = 'standard';
    st.magicOtherEditions = false;
  }
  function addStartingEquipment(d) {
    const st = A5.st, F5 = App.Ficha5e;
    const trinket = currentTrinket(st);
    if (trinket) F5.addItem(d, { id: trinket.table.id, name: trinket.row.text, source: trinket.table.source, description: trinket.row.text, category: 'Bugiganga' });
    const catalog = startingEquipmentCatalog();
    if (!catalog) return;
    for (const slot of magicSlots(st)) {
      const choice = catalog.byId.get(st.magicSelections[slot.key]);
      if (!magicAllowed(choice, st) || choice.rarity !== slot.rarity) continue;
      const item = concreteMagicItem(choice);
      if (item) F5.addItem(d, item);
    }
  }
  function concreteMagicItem(choice) {
    return choice.familyRef ? resolveItemVariant(byId('items', choice.familyRef), byId('items', choice.baseRef)) : choice;
  }
  function equipInto(d) {
    const st = A5.st, F5 = App.Ficha5e;
    for (const g of equipGroups()) {
      const lab = st.equip[g.key] || (g.opts[0] && g.opts[0].label);
      const o = g.opts.find((x) => x.label === lab) || g.opts[0];
      if (!o) continue;
      (o.items || []).forEach((it, j) => {
        if (it.gold) { d.moedas.gp = num(d.moedas.gp) + Math.floor(num(it.gold) / 100); d.moedas.cp = num(d.moedas.cp) + num(it.gold) % 100; return; }
        if (it.contains) { d.moedas.gp = num(d.moedas.gp) + Math.floor(num(it.contains) / 100); }
        const id = it.item || (it.type ? st.equip[g.key + ':' + j] : null);
        const r = id ? byId('items', id) : null;
        if (r) {
          const qty = num(it.qty, 1);
          F5.addItem(d, r);
          const row = d.itens[d.itens.length - 1]; row.qty = qty;
        } else if (it.name && !it.type) d.itens.push({ id: U.uid('it_'), name: it.name, qty: num(it.qty, 1), weight: 0, category: '', equipped: false, attuned: false, attune: false, armor: null, text: '' });
      });
    }
    addStartingEquipment(d);
  }

  // ---------- Estado inicial ----------
  function fresh(actor) {
    const d = actor && actor.dnd5e ? R.norm(clone(actor.dnd5e)) : null;
    const c0 = d && d.classes[0];
    const up = !!(c0 && c0.ref && byId('classes', c0.ref));
    // Nível do personagem = soma das classes (multiclasse)
    const from = up ? Math.max(1, d.classes.reduce((t, x) => t + num(x.level, 0), 0)) : 0;
    return {
      mode: up ? 'up' : 'new', fromLevel: from, level: up ? Math.min(20, from + 1) : 1,
      edicao: (d && d.edicao) || '2024', name: actor ? actor.name : '',
      method: up ? 'manual' : 'standard', base: up ? clone(d.abil) : { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
      std: {}, pb: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }, manual: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, rolls: [null, null, null, null, null, null], rollAssign: {},
      hpMethod: 'avg', hpRolls: {},
      classId: up ? c0.ref : null, subId: up && c0.sub ? c0.sub.ref : null,
      speciesId: d && d.especie ? d.especie.ref : null, speciesOpt: d && d.especie ? d.especie.option || '' : '', size: '',
      bgId: d && d.antecedente ? d.antecedente.ref : null, bgFreeAbility: false, bgFreeFeat: false, spFreeAbility: false,
      initialTrinkets: true, initialMagic: true, magicScenario: 'standard', magicOtherEditions: false,
      trinketTable: 'all', trinketChoice: null, magicSelections: {},
      ch: {}, spells: { cantrips: [], list: [] }, equip: {}, base0: d, tab: up ? 'classe' : 'regras', ci: 0,
    };
  }
  // Valores base pelo método
  function baseScores() {
    if (A5.st.mode === 'up') return A5.st.base;
    return Object.fromEntries(R.AB.map((k) => { const v = chosen(k); return [k, v == null ? 10 : v]; }));
  }

  // ---------- Avisos ----------
  function casterInfo() {
    const st = A5.st, cls = byId('classes', st.classId), sub = byId('subclasses', st.subId);
    if (!cls) return null;
    const src = cls.spellcasting ? cls : sub && sub.spellcasting ? sub : null;
    if (!src) return null;
    const P = src.progression || {}, L = clsTo(), LF = clsFrom();
    const slots = (P.slots || [])[L - 1] || [];
    let max = 0;
    slots.forEach((n, i) => { if (num(n) > 0) max = i + 1; });
    if (P.pact && P.pact.level) max = Math.max(max, num(P.pact.level[L - 1]));
    return {
      name: src === cls ? cls.name : sub.name, cls: cls.name, sub: sub ? sub.shortName || sub.name : '', mode: src.spellcasting.mode, ability: src.spellcasting.ability,
      cantrips: P.cantrips ? num(P.cantrips[L - 1]) : 0, prepared: P.prepared ? num(P.prepared[L - 1]) : 0, max,
      cantripsBefore: P.cantrips && LF ? num(P.cantrips[LF - 1]) : 0, preparedBefore: P.prepared && LF ? num(P.prepared[LF - 1]) : 0,
    };
  }
  const haveSpells = () => {
    const st = A5.st, cls = byId('classes', st.classId);
    if (st.mode !== 'up' || !target() || !cls) return [];
    return (st.base0.magia.list || []).filter((sp) => !sp.always && (sp.cls === cls.name || (!sp.cls && st.ci === 0)));
  };
  const inList = (sp, ci) => (sp.classes || []).includes(ci.cls) || (sp.classesExpanded || []).includes(ci.cls) || (ci.sub && (sp.subclasses || []).some((s) => s === ci.cls + ': ' + ci.sub));
  function warnings() {
    const st = A5.st, w = {};
    const add = (tab, m) => { (w[tab] = w[tab] || []).push(m); };
    const cls = byId('classes', st.classId);
    if (!cls) add('classe', 'Escolha a classe.');
    else if (cls.subclassLevels && cls.subclassLevels.length && clsTo() >= cls.subclassLevels[0] && !st.subId) add('classe', 'No nível ' + cls.subclassLevels[0] + ' de ' + cls.name + ' a classe pede a subclasse.');
    // Requisito da multiclasse (só avisa): a classe nova; na regra de 2014, também as que o personagem já tem
    if (cls && st.mode === 'up' && !target()) {
      const ab = st.base0.abil || {};
      if (!reqOk(cls, ab)) add('classe', 'Multiclasse em ' + cls.name + ' pede ' + reqTxt(cls) + '.');
      if (((cls.multiclass || {}).rule || '') !== '2024') for (const x of st.base0.classes || []) { const r = byId('classes', x.ref); if (r && !reqOk(r, ab)) add('classe', 'Na regra de 2014, sair de ' + r.name + ' pede ' + reqTxt(r) + '.'); }
    }
    if (st.mode === 'new') {
      if (!st.speciesId) add('especie', 'Escolha a espécie.');
      if (!st.bgId) add('antecedente', 'Escolha o antecedente.');
      const bg = byId('backgrounds', st.bgId);
      if (bg && backgroundRule(bg, 'bgFreeFeat')) (bg.feats || []).forEach((f, i) => { if (f.feat && !st.ch['bgft:' + i]) add('antecedente', 'Escolha o Talento de Origem livre.'); });
      if (st.method === 'pointbuy' && pbSpent(st) > 27) add('atributos', 'Compra de pontos: ' + pbSpent(st) + ' de 27 pontos.');
      const empty = R.AB.filter((k) => chosen(k) == null);
      if (st.method === 'roll' && st.rolls.some((r) => !r)) add('atributos', 'Role os atributos (Rolar tudo).');
      if (empty.length && (st.method === 'standard' || st.method === 'roll')) add('atributos', 'Falta o valor de: ' + empty.map((k) => R.AB_PT[k]).join(', ') + '.');
    }
    for (const c of needs()) if (!done(c)) add(c.tab, (c.level ? 'Nível ' + c.level + ' · ' : 'Origem · ') + c.label + ' (' + c.source + ')');
    // Talentos: pré-requisitos de nível e atributo
    const preview = previewSheet();
    for (const t of preview.d.talentos) {
      const r = byId('feats', t.ref);
      if (!r || !(r.prerequisites || []).length) continue;
      const okRow = r.prerequisites.some((row) => row.every((p) => p.type === 'level' ? st.level >= num(p.value != null ? p.value : p.level) : p.type === 'ability' ? (p.abilities || []).some((k) => num(preview.d.abil[k]) >= num(p.min)) : true));
      if (!okRow) add('escolhas', 'Pré-requisito de ' + r.name + ' não atendido.');
    }
    const ci = casterInfo();
    if (ci) {
      const nC = st.spells.cantrips.length + haveSpells().filter((s) => s.level === 0).length;
      const nP = st.spells.list.length + haveSpells().filter((s) => s.level > 0).length;
      if (ci.cantrips && nC !== ci.cantrips) add('magias', 'Truques: ' + nC + ' de ' + ci.cantrips + '.');
      if (ci.prepared && nP !== ci.prepared) add('magias', (ci.mode === 'known' ? 'Magias conhecidas' : 'Magias preparadas') + ': ' + nP + ' de ' + ci.prepared + '.');
    }
    if (st.mode === 'new') for (const g of equipGroups()) {
      const lab = st.equip[g.key] || (g.opts[0] && g.opts[0].label), o = g.opts.find((x) => x.label === lab) || g.opts[0];
      (o ? o.items : []).forEach((it, j) => { if (it.type && !st.equip[g.key + ':' + j]) add('equip', 'Escolha: ' + typeLabel(it.type) + ' (' + g.who + ').'); });
    }
    if (st.mode === 'new') {
      if (st.initialTrinkets && !currentTrinket(st)) add('equip', 'Escolha ou role uma bugiganga.');
      const missing = magicSlots(st).filter((slot) => !st.magicSelections[slot.key]).length;
      if (missing) add('equip', 'Itens mágicos iniciais: faltam ' + missing + (missing === 1 ? ' escolha.' : ' escolhas.'));
    }
    return w;
  }
  const typeLabel = (t) => ({ weaponMartial: 'arma marcial', weaponSimple: 'arma simples', weaponMartialMelee: 'arma marcial corpo a corpo', weaponSimpleMelee: 'arma simples corpo a corpo', focusSpellcastingArcane: 'foco arcano', focusSpellcastingHoly: 'símbolo sagrado', focusSpellcastingDruidic: 'foco druídico', instrumentMusical: 'instrumento musical', toolArtisan: 'ferramenta de artesão', setGaming: 'jogo' }[t] || t);

  let previewCache = null;
  function previewSheet() {
    if (previewCache) return previewCache;
    const st = A5.st;
    if (st.mode === 'new') st.base = Object.assign({}, st.base, baseScores());
    const d = build(st.base0);
    const a = { name: st.name || 'Personagem', bars: st.mode === 'up' && A5.actor ? clone(A5.actor.bars || []) : [], dnd5e: d };
    R.apply(a);
    previewCache = { a, d, c: R.calc(a) };
    return previewCache;
  }

  // ---------- Janela ----------
  A5.open = async function (opts) {
    opts = opts || {};
    const back = h('div', { class: 'modal-back a5-back' });
    const box = h('div', { class: 'modal a5' }, h('div', { class: 'win-head' }, ic('wand'), h('span', { class: 'win-title' }, 'Assistente de personagem'), iconBtn('x', 'Fechar', () => close())),
      h('div', { class: 'win-body' }, h('p', { class: 'muted' }, 'Abrindo os cadastros…')));
    back.append(box);
    document.body.append(back);
    let cancelled = false;
    function close() {
      App.Ficha5e.closeSpellBook();
      closeArtPreview();
      cancelled = true;
      dropLook();
      if (A5.cur?.back === back) {
        A5.cur.subCarouselObserver?.disconnect();
      A5.cur.spellGridObserver?.disconnect();
        if (A5.cur.steps) void unmount(A5.cur.steps);
        A5.cur = null;
      }
      back.remove();
    }
    try { await loadAll(false); } catch (e) { box.querySelector('.win-body').textContent = 'Não consegui abrir os cadastros: ' + e.message; return; }
    if (cancelled) return;
    A5.actor = opts.actor || null;
    A5.st = fresh(opts.actor);
    dropLook();
    A5.look = freshLook(opts.actor);
    A5.sourceFilters = {};
    A5.spellSources = {};
    A5.spellEditionAll = {};
    A5.onDone = opts.onDone;
    A5.cur = { back, box, close };
    render();
  };
  A5.close = () => { if (A5.cur) A5.cur.close(); };
  function set(fn, keepScroll = true) {
    const edition = A5.st.edicao;
    fn(A5.st);
    if (A5.st.edicao !== edition) resetStartingEquipment(A5.st);
    previewCache = null;
    render(keepScroll);
  }
  A5.set = set;

  App.Fontes.subscribe(() => {
    startingCatalog = null;
    if (!A5.cur) return;
    const st = A5.st;
    const allowedId = (tab, id) => !id || App.Fontes.allowed(byId(tab, id));
    if (!target() && !allowedId('classes', st.classId)) {
      st.classId = null; st.subId = null; st.ch = {}; st.spells = { cantrips: [], list: [] }; st.equip = {};
    }
    if (!target()?.sub && !allowedId('subclasses', st.subId)) { st.subId = null; st.ch = {}; }
    if (st.mode === 'new') {
      if (!allowedId('species', st.speciesId)) { st.speciesId = null; st.speciesOpt = ''; st.ch = {}; }
      else if (st.speciesOpt && !App.Fontes.isEnabled(App.Fontes.speciesOption(byId('species', st.speciesId), st.speciesOpt)?.source)) { st.speciesOpt = ''; st.ch = {}; }
      if (!allowedId('backgrounds', st.bgId)) { st.bgId = null; st.ch = {}; st.equip = {}; }
    }
    for (const key of Object.keys(st.spells)) st.spells[key] = st.spells[key].filter((id) => allowedId('spells', id));
    for (const [key, value] of Object.entries(st.ch)) {
      if (Array.isArray(value)) st.ch[key] = value.filter((id) => !['feats', 'options', 'spells'].some((tab) => byId(tab, id) && !allowedId(tab, id)));
      else if (value?.feat && !allowedId('feats', value.feat)) delete st.ch[key];
      else if (typeof value === 'string' && byId('feats', value) && !allowedId('feats', value)) delete st.ch[key];
    }
    for (const [key, value] of Object.entries(st.equip)) if (byId('items', value) && !allowedId('items', value)) delete st.equip[key];
    for (const filters of [A5.sourceFilters, A5.spellSources]) for (const key of Object.keys(filters || {})) filters[key] = App.Fontes.clearDisabled(filters[key]);
    render(true);
  });

  function render(keepScroll) {
    if (!A5.cur) return;
    A5.cur.subCarouselObserver?.disconnect();
    A5.cur.subCarouselObserver = null;
    A5.cur.spellGridObserver?.disconnect();
    A5.cur.spellGridObserver = null;
    closeArtPreview();
    App.Ficha5e.closeSpellBook();
    const st = A5.st, box = A5.cur.box;
    reconcileStartingEquipment(st);
    const old = box.querySelector('.a5-pane'), scroll = keepScroll && old ? old.scrollTop : 0;
    const spellScroll = new Map(keepScroll && old ? [...old.querySelectorAll('[data-spell-grid]')].map((grid) => [grid.dataset.spellGrid, grid.scrollTop]) : []);
    const act = document.activeElement, fkey = act && act.dataset && act.dataset.f;
    previewCache = null;
    const W = warnings();
    const steps = STEPS.filter(([id]) => !(st.mode === 'up' && (id === 'especie' || id === 'antecedente' || id === 'equip' || id === 'aparencia')) && !(id === 'magias' && !casterInfo() && !needs().some((c) => c.type === 'spell')));
    if (!steps.some((s) => s[0] === st.tab)) st.tab = steps[0][0];
    const body = h('div', { class: 'win-body a5-body' });
    if (A5.cur.steps) void unmount(A5.cur.steps);
    const stepIcons = steps.map(([id, icon, label]) => ({
      id, label, icon: App.Icons.svg(icon), warn: !!W[id], detail: stepDetail(id),
      status: id === 'resumo' || id === 'aparencia' ? '' : W[id] ? App.Icons.svg('triangle-alert', 'a5-w') : App.Icons.svg('check', 'a5-ok'),
    }));
    const who = st.name || (A5.actor && A5.actor.name) || 'Novo personagem';
    A5.cur.steps = flushSync(() => mount(AssistantSteps, { target: body, props: {
      steps: stepIcons, selected: st.tab, onselect: (id) => set((s) => { s.tab = id; }, false),
      head: { name: who, img: tokenUrl(), initial: (who.trim()[0] || '?').toUpperCase(), sub: st.mode === 'up' ? 'Subir de nível' : 'Nível ' + st.level, watchImage: U.watchImage },
    } }));
    const pane = h('div', { class: 'a5-pane' });
    const T = { regras: tabRegras, classe: tabClasse, especie: tabEspecie, antecedente: tabAntecedente, atributos: tabAtributos, escolhas: tabEscolhas, magias: tabMagias, equip: tabEquip, aparencia: tabAparencia, resumo: tabResumo }[st.tab];
    T(pane, W);
    if (W[st.tab] && st.tab !== 'resumo') pane.prepend(h('div', { class: 'a5-warns' }, ic('triangle-alert'), h('div', {}, W[st.tab].map((m) => h('div', {}, m)))));
    put(body, pane);
    const i = steps.findIndex((s) => s[0] === st.tab);
    const foot = h('div', { class: 'a5-foot' },
      h('span', { class: 'muted small-text grow' }, st.mode === 'up' ? 'Subir de nível: ' + st.fromLevel + ' → ' + st.level + (byId('classes', st.classId) ? ' · ' + byId('classes', st.classId).name + ' ' + clsFrom() + ' → ' + clsTo() : ' · escolha a classe') : 'Nova ficha · nível ' + st.level),
      btnI('chevron-left', 'Anterior', { disabled: i <= 0, 'data-act': 'prev', onclick: () => set((s) => { s.tab = steps[i - 1][0]; }, false) }),
      i < steps.length - 1 ? btnI('chevron-right', 'Próximo', { 'data-act': 'next', onclick: () => set((s) => { s.tab = steps[i + 1][0]; }, false) }) : null,
      h('button', { class: 'btn small primary', 'data-act': 'finish', disabled: !!A5.look?.busy, onclick: finish }, ic('check'), st.mode === 'up' ? 'Aplicar' : 'Criar ficha'));
    const winBody = box.querySelector('.win-body');
    winBody.replaceWith(body);
    box.querySelector('.a5-foot') && box.querySelector('.a5-foot').remove();
    box.append(foot);
    if (st.tab === 'magias') {
      const resize = new ResizeObserver(() => sizeSpellGrids(pane));
      A5.cur.spellGridObserver = resize;
      resize.observe(pane);
      sizeSpellGrids(pane);
      for (const grid of pane.querySelectorAll('[data-spell-grid]')) grid.scrollTop = spellScroll.get(grid.dataset.spellGrid) || 0;
    }
    pane.scrollTop = scroll;
    if (fkey) { const el = box.querySelector('[data-f="' + fkey + '"]'); if (el) el.focus({ preventScroll: true }); }
  }
  A5.render = render;

  async function finish() {
    const W = warnings();
    const groups = Object.entries(W).filter(([k, v]) => k !== 'resumo' && v && v.length);
    if (groups.length) {
      // Plano 85: lista por passo; clicar no passo fecha a modal e vai direto para ele
      const n = groups.reduce((t, [, v]) => t + v.length, 0);
      let goTo = null, close = null;
      const body = h('div', { class: 'dlg-list' }, groups.map(([k, v]) => {
        const step = STEPS.find((x) => x[0] === k) || [k, 'chevron-right', k];
        return h('div', { class: 'dlg-group' },
          h('button', { class: 'dlg-group-head', title: 'Ir para o passo ' + step[2], onclick: () => { goTo = k; close && close(false); } }, ic(step[1]), step[2], ic('chevron-right')),
          v.map((m) => h('div', { class: 'dlg-item' }, ic('triangle-alert'), h('span', {}, m))));
      }));
      const go = await App.Dialog.confirm({
        title: n === 1 ? 'Ainda falta 1 escolha' : 'Ainda faltam ' + n + ' escolhas', warn: true, icon: 'triangle-alert', body,
        text: (A5.st.mode === 'up' ? 'Você pode aplicar assim e completar depois na ficha.' : 'Você pode criar a ficha assim e completar depois.') + ' Clique num passo para ir direto a ele.',
        ok: A5.st.mode === 'up' ? 'Aplicar assim' : 'Criar assim', cancel: 'Voltar e escolher', onOpen: (f) => { close = f; },
      });
      if (goTo) { set((s) => { s.tab = goTo; }, false); return; }
      if (!go) return;
    }
    if (A5.st.mode === 'new') { try { await loadAll(true); } catch { /* sem itens: segue sem o equipamento */ } }
    previewCache = null;
    const st = A5.st;
    if (st.mode === 'new') st.base = Object.assign({}, st.base, baseScores());
    const d = build(st.base0);
    const cb = A5.onDone, name = st.name;
    let look = null;
    try { look = await storeLook(); } catch (e) { U.toast('Não consegui guardar as imagens: ' + e.message, 'error'); }
    A5.close();
    if (cb) cb({ d, name, mode: st.mode, look });
  }

  // ---------- Pedaços ----------
  const field = (label, el, attrs = {}) => h('label', Object.assign({ class: 'f5-f' }, attrs), h('span', {}, label), el);
  const sel = (v, opts, onset, attrs = {}) => h('select', Object.assign({ value: v == null ? '' : String(v), onchange: (e) => onset(e.target.value) }, attrs), (Array.isArray(opts) ? opts : Object.entries(opts).map(([k, l]) => ({ v: k, label: l }))).map((o) => h('option', { value: o.v }, o.label)));
  const sec = (title, ...body) => h('section', { class: 'f5-sec' }, h('div', { class: 'f5-sec-head' }, h('h3', {}, title)), body);
  function textView(t) {
    return App.Descricao.render(t, { className: 'f5-text' });
  }
  // Lista com busca (classe, espécie, antecedente): só a lista redesenha ao digitar
  function recordList(tab, current, filter, onPick, sub, view) {
    const st = A5.st;
    const wrap = h('div', { class: 'a5-list' });
    let q = (A5.q && A5.q[tab]) || '', edOnly = !(A5.edAll && A5.edAll[tab]);
    const list = h('div', { class: 'a5-list-items' + (view ? ' a5-v-' + view : '') });
    if (view) wrap.classList.add('a5-list-' + view);
    const candidates = () => D5.visible(tab).filter((r) => (!edOnly || D5.matchesEdition(r, st.edicao)) && (!filter || filter(r)));
    const changeEdition = (checked) => {
      edOnly = checked;
      (A5.edAll = A5.edAll || {})[tab] = !edOnly;
      if (tab === 'classes') {
        const selected = byId('subclasses', st.subId);
        if (edOnly && selected && !D5.matchesEdition(selected, st.edicao)) st.subId = null;
        render(true);
        A5.cur?.box.querySelector('.a5-list .f5-source-filter > button')?.click();
      } else { sources.refresh(); fill(); }
    };
    const editionControl = () => h('label', { class: 'check-row small-text', 'data-edition-filter': tab },
      h('input', { type: 'checkbox', checked: edOnly, onchange: (e) => changeEdition(e.target.checked) }), 'Só da edição ' + editionName(st.edicao));
    const sources = D5.sourceControl(candidates, (A5.sourceFilters || {})[tab], (value) => { (A5.sourceFilters = A5.sourceFilters || {})[tab] = value; fill(); }, { top: editionControl });
    const fill = () => {
      list.innerHTML = '';
      const words = U.slug(q).split(/[_-]+/).filter(Boolean);
      const L = candidates().filter((r) => sources.matches(r) && (!words.length || words.every((w) => U.slug([r.name, r.source, App.Fontes.label(r.source), D5.srcName(r.source)].join(' ')).includes(w))))
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const r of L.slice(0, 300)) {
        const txt = [h('b', {}, r.name), h('small', { class: 'source-meta' }, sub ? sub(r) : D5.recordEditionName(r), sourceChip(r.source, { nested: true }) || (r.source === 'custom' ? 'Criado por você' : null))];
        list.append(view
          ? h('button', { class: 'a5-item a5-rcard' + (r.id === current ? ' on' : ''), 'data-id': r.id, title: r.name, onclick: () => onPick(r) }, artEl(tab, r, view === 'thumbs' ? 'a5-thumb' : 'a5-rcard-art'), h('div', { class: 'a5-rcard-txt' }, txt))
          : h('button', { class: 'a5-item' + (r.id === current ? ' on' : ''), 'data-id': r.id, onclick: () => onPick(r) }, txt));
      }
      if (!L.length) list.append(h('p', { class: 'empty' }, 'Nada encontrado.'));
    };
    put(wrap, h('div', { class: 'a5-search-row' }, h('div', { class: 'search-box' }, ic('search'), h('input', { placeholder: 'Buscar…', value: q, 'data-f': 'a5-q-' + tab, oninput: (e) => { q = e.target.value; (A5.q = A5.q || {})[tab] = q; fill(); } })), sources.element), list);
    fill();
    setTimeout(() => { const on = list.querySelector('.a5-item.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' }); }, 0);
    return wrap;
  }
  const profRows = (list, highlight = false, prefix = '') => (list || []).map((p) => {
    const label = (KIND_PT[p.kind] || p.kind) + ':';
    const value = [].concat(p.fixed || []).join(', ') + (p.choose ? (p.fixed ? '; ' : '') + p.choose.count + ' entre ' + p.choose.from.join(', ') : '') + (p.any ? ' ' + Object.entries(p.any).map(([k, n]) => n + ' à escolha').join(', ') : '');
    return h('div', {}, prefix, highlight && ['armor', 'weapon', 'tool', 'skill'].includes(p.kind) ? h('strong', {}, label) : label, ' ' + value);
  });
  const featureLevelTitle = (f) => (f.level ? 'Nível ' + f.level + ': ' : '') + f.name;


  // ---------- Plano 84: ilustrações e imagens do personagem ----------
  // Ilustração de um registro (classe, subclasse, espécie, antecedente). Sem imagem (ou sem internet): o ícone da etapa.
  function artEl(kind, r, cls) {
    const art = D5.artOf(kind, r);
    const box = h('div', { class: 'a5-art ' + (cls || '') + (art ? '' : ' none'), 'aria-hidden': 'true' }, ic(KIND_ICON[kind] || 'image', 'a5-art-ico'));
    if (art) {
      const im = h('img', { alt: '', loading: 'lazy', draggable: 'false' });
      box.prepend(im);
      U.watchImage(box, im, art.url, { onerror: () => { im.remove(); box.classList.add('none'); } });
    }
    return box;
  }
  let artPreview = null;
  function closeArtPreview() { artPreview?.(); }
  function showArtPreview(r, art, trigger) {
    closeArtPreview();
    const close = () => {
      window.removeEventListener('keydown', key, true);
      back.remove();
      artPreview = null;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
    const key = (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { e.preventDefault(); closeButton.focus(); }
      if (e.target === closeButton && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); close(); }
    };
    const closeButton = iconBtn('x', 'Fechar imagem', close);
    const im = h('img', { alt: 'Ilustração de ' + r.name, draggable: 'false' });
    const stage = h('div', { class: 'a5-image-stage' }, im);
    const back = h('div', { class: 'modal-back a5-image-back' },
      h('div', { class: 'modal a5-image-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Ilustração de ' + r.name },
        h('div', { class: 'win-head' }, ic('image'), h('span', { class: 'win-title' }, r.name), closeButton),
        h('figure', { class: 'a5-image-figure' }, stage, art.credit ? h('figcaption', {}, art.credit) : null)));
    back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
    artPreview = close;
    document.body.append(back);
    window.addEventListener('keydown', key, true);
    closeButton.focus();
    U.watchImage(stage, im, art.url, { onerror: () => {
      im.remove();
      stage.append(h('p', { class: 'muted' }, 'Não foi possível carregar a imagem.'));
    } });
  }
  // Banner do topo da etapa: a ilustração da escolha ao fundo, o nome e os dados por cima
  function hero(kind, r, title, ...meta) {
    const art = D5.artOf(kind, r);
    const el = h('div', { class: 'a5-hero' + (art ? '' : ' none'), 'data-hero': kind });
    if (art) {
      const im = h('img', { class: 'a5-hero-img', alt: '', draggable: 'false' });
      const button = iconBtn('image', 'Ver imagem completa', () => showArtPreview(r, art, button), { class: 'icon-btn a5-hero-view', 'data-art-view': kind, disabled: true });
      el.append(im, button);
      U.watchImage(el, im, art.url, {
        onload: () => { button.disabled = false; },
        onerror: () => { im.remove(); button.remove(); el.classList.add('none'); },
      });
    }
    el.append(h('div', { class: 'a5-hero-ico' }, ic(KIND_ICON[kind] || 'image')), put(h('div', { class: 'a5-hero-txt' }), title, meta));
    return el;
  }
  function castingMeta(record) {
    const casting = record.spellcasting;
    if (!casting) return null;
    return h('span', {}, h('small', {}, 'Conjuração'), [R.AB_PT[casting.ability], R.CASTER_LABELS[casting.progression] || 'Conjurador'].filter(Boolean).join(' · '));
  }
  // O que foi escolhido, embaixo do nome de cada etapa
  function stepDetail(id) {
    const st = A5.st;
    if (id === 'regras') return editionName(st.edicao) + ' · nível ' + st.level;
    if (id === 'classe') { const c = byId('classes', st.classId), sb = byId('subclasses', st.subId); return c ? c.name + (sb ? ' · ' + (sb.shortName || sb.name) : '') : ''; }
    if (id === 'especie') { const sp = byId('species', st.speciesId); return sp ? sp.name + (st.speciesOpt ? ' (' + st.speciesOpt + ')' : '') : ''; }
    if (id === 'antecedente') { const bg = byId('backgrounds', st.bgId); return bg ? bg.name : ''; }
    if (id === 'aparencia') return st.name || '';
    return '';
  }
  // Imagens da etapa Aparência: ficam na memória da janela e só são guardadas ao criar a ficha.
  // Cada imagem ganha um id temporário (a5img_N) em A5.blobs, para o token 3D (Plano 76) funcionar como na mesa.
  // A5.look = { art, img: ids temporários; artUrl, imgUrl; imgFromArt, artCrop, imgStyle, artY, token3d, size, color, busy }
  const host = () => App.Assist5eHost || {};
  let blobSeq = 0;
  function keepBlob(blob) {
    const id = 'a5img_' + (++blobSeq);
    (A5.blobs = A5.blobs || new Map()).set(id, { blob, url: URL.createObjectURL(blob) });
    return id;
  }
  const blobUrl = (id) => (id && A5.blobs && A5.blobs.get(id) ? A5.blobs.get(id).url : null);
  function dropLook() {
    for (const b of (A5.blobs || new Map()).values()) URL.revokeObjectURL(b.url);
    A5.blobs = new Map();
    A5.look = null;
  }
  function freshLook(actor) {
    return { art: null, artUrl: null, img: null, imgUrl: null, imgFromArt: false, artCrop: null, imgStyle: null, artY: 12, token3d: null,
      size: actor && actor.size ? actor.size : 1, color: actor && actor.color ? actor.color : U.randColor(), busy: false };
  }
  const artUrl = () => (A5.look && A5.look.artUrl) || (A5.actor && A5.actor.art && host().src ? host().src(A5.actor.art) : null);
  const tokenUrl = () => (A5.look && A5.look.imgUrl) || (A5.actor && A5.actor.img && host().src ? host().src(A5.actor.img) : null);
  // patch.art / patch.img: Blob (nova imagem) ou null (sem imagem)
  function lookSet(patch) {
    const L = A5.look;
    if (!L) return;
    const p = Object.assign({}, patch);
    if ('art' in p) { L.art = p.art ? keepBlob(p.art) : null; L.artUrl = blobUrl(L.art); delete p.art; }
    if ('img' in p) { L.img = p.img ? keepBlob(p.img) : null; L.imgUrl = blobUrl(L.img); delete p.img; }
    Object.assign(L, p);
  }
  async function busy(fn, target = 'art') {
    const L = A5.look;
    if (!L || L.busy) return;
    L.busy = target; render(true);
    try { await fn(L); } catch (e) { if (A5.look === L) U.toast(e.message, 'error'); }
    if (A5.look === L) { L.busy = false; render(true); }
  }
  // Mesmas regras da mesa (Plano 74): arte nova sem token (ou com token recortado dela) refaz o token por recorte automático
  async function lookArt(blob, L) {
    if (A5.look !== L) return;
    lookSet({ art: blob, artY: 12 });
    if (!L.img || L.imgFromArt) {
      const r = await App.SheetArt.cropBlob(L.artUrl, null);
      if (A5.look === L) lookSet({ img: r.blob, imgFromArt: true, artCrop: r.crop, imgStyle: null });
    }
  }
  const lookArtFile = (f) => busy(async (L) => { const r = await App.Images.toWebP(f, App.Images.ART); await lookArt(r.blob, L); });
  const lookPickArt = async () => { const f = await U.pickFile('image/*'); if (f) lookArtFile(f); };
  const lookClassArt = () => busy(async (L) => {
    const blob = await D5.artBlob(D5.artOf('classes', byId('classes', A5.st.classId)));
    if (!blob) throw new Error('Esta classe não tem ilustração.');
    const r = await App.Images.toWebP(blob, App.Images.ART);
    await lookArt(r.blob, L);
  });
  const lookCrop = async () => {
    const L = A5.look;
    if (!L || !L.artUrl) return;
    await busy(async () => {
      const c = await App.SheetArt.crop(L.artUrl, L.artCrop);
      if (!c || A5.look !== L) return;
      const r = await App.SheetArt.cropBlob(L.artUrl, c);
      if (A5.look === L) lookSet({ img: r.blob, imgFromArt: true, artCrop: r.crop, imgStyle: null });
    }, 'token');
  };
  // Plano 75: token enviado = token pronto (aparece inteiro no mapa)
  const lookPickToken = async () => {
    const f = await U.pickFile('image/*');
    if (f) busy(async (L) => { const r = await App.Images.toWebP(f, App.Images.TOKEN); if (A5.look === L) lookSet({ img: r.blob, imgFromArt: false, artCrop: null, imgStyle: 'token' }); }, 'token');
  };
  // Plano 76: montar token 3D (o personagem sai por cima da moldura), com as escolhas guardadas para ajustar depois
  const lookMake3d = async () => {
    const L = A5.look;
    if (!L || !App.Token3D) return;
    const r = await App.Token3D.open({ state: L.token3d, artId: L.art || null, srcOf: blobUrl, loading: true,
      storeFile: async (f) => keepBlob((await App.Images.toWebP(f, App.Images.ART)).blob) });
    if (!r || A5.look !== L) return;
    lookSet({ img: r.blob, imgFromArt: false, artCrop: null, imgStyle: 'pop', token3d: r.state });
    render(true);
  };
  const lookRemoveArt = () => { const L = A5.look; lookSet(L.imgFromArt ? { art: null, img: null, imgFromArt: false, artCrop: null } : { art: null }); render(true); };
  const lookRemoveToken = () => { lookSet({ img: null, imgFromArt: false, artCrop: null }); render(true); };
  // Ao criar: guarda as imagens pelo host da página (ids temporários → ids de verdade).
  // Em ficha nova volta sempre (tamanho e cor do token); as imagens só entram se foram escolhidas.
  async function storeLook() {
    const L = A5.look;
    if (!L || A5.st.mode !== 'new') return null;
    const out = { size: L.size, color: L.color };
    if (!L.art && !L.img) return out;
    if (!host().store) return out;
    const real = new Map();
    const realOf = async (id) => {
      if (!id || !String(id).startsWith('a5img_')) return id || null;
      if (!real.has(id)) { const b = A5.blobs.get(id); real.set(id, b ? await host().store(b.blob) : null); }
      return real.get(id);
    };
    if (L.art) Object.assign(out, { art: await realOf(L.art), artY: L.artY });
    if (L.img) Object.assign(out, { img: await realOf(L.img), imgFromArt: !!L.imgFromArt, artCrop: L.artCrop || null, imgStyle: L.imgStyle || null });
    if (L.token3d) out.token3d = Object.assign({}, L.token3d, { cutout: await realOf(L.token3d.cutout), bgImage: await realOf(L.token3d.bgImage) });
    return out;
  }
  // Círculo do token (topo das etapas, Aparência e Resumo): como o avatar da mesa (cor e inicial sem imagem; token pronto e 3D inteiros)
  function tokenCircle(size, name) {
    const L = A5.look || {}, src = tokenUrl();
    const style = L.img ? L.imgStyle : A5.actor && A5.actor.img ? A5.actor.imgStyle : null;
    const ready = !!(src && (style === 'token' || style === 'pop'));
    const col = U.safeColor(L.color || (A5.actor && A5.actor.color), '#6c4fe0');
    const el = h('div', { class: 'a5-tok' + (ready ? ' ready' : '') + (src ? '' : ' empty'), style: { width: size + 'px', height: size + 'px' } });
    const fallback = () => { el.classList.remove('ready'); el.classList.add('empty'); el.style.background = col; el.append(h('span', { style: { fontSize: Math.round(size * 0.42) + 'px' } }, (String(name || '?').trim()[0] || '?').toUpperCase())); };
    if (src) {
      const im = h('img', { alt: '', draggable: 'false' });
      el.append(im);
      U.watchImage(el, im, src, { onerror: () => { im.remove(); fallback(); } });
    } else fallback();
    if (L.busy === 'token' && size === 150) el.append(U.loadingDots());
    return el;
  }

  // ---------- Abas ----------
  function tabRegras(pane) {
    const st = A5.st, up = st.mode === 'up';
    const lvOpts = []; for (let L = up ? st.fromLevel + 1 : 1; L <= 20; L++) lvOpts.push({ v: String(L), label: 'Nível ' + L });
    put(pane, sec(up ? 'Subir de nível' : 'Regras',
      up ? h('p', { class: 'hint' }, 'A ficha está no nível ' + st.fromLevel + '. Os níveis novos vão para a classe escolhida na etapa Classe (uma das que a ficha tem, ou uma nova). O assistente mostra só o que eles pedem; o resto da ficha (PV atual, itens, moedas, biografia) fica como está.') : null,
      h('div', { class: 'f5-grid3' },
        field('Edição', sel(st.edicao, { 2024: editionName('2024'), 2014: editionName('2014') }, (v) => set((s) => { s.edicao = v; if (!up) { s.classId = s.subId = s.speciesId = s.bgId = null; s.speciesOpt = s.size = ''; s.bgFreeAbility = s.bgFreeFeat = s.spFreeAbility = false; s.ch = {}; s.equip = {}; s.spells = { cantrips: [], list: [] }; } }), { disabled: up, 'data-f': 'a5-ed' })),
        field(up ? 'Subir até o nível' : 'Nível', sel(st.level, lvOpts, (v) => set((s) => { s.level = num(v, 1); }), { 'data-f': 'a5-level' })),
        field('Pontos de vida', sel(st.hpMethod, { avg: 'Média (arredondada para cima)', roll: 'Rolar o dado de vida' }, (v) => set((s) => { s.hpMethod = v; }), { 'data-f': 'a5-hp' })))));
    if (!up) {
      const equipmentOption = (key, label, id) => h('label', { class: 'check-row' }, h('input', {
        type: 'checkbox', checked: st[key], 'data-f': id, onchange: (event) => set((s) => { s[key] = event.target.checked; }),
      }), label);
      put(pane, sec('Equipamento inicial', h('div', { class: 'a5-house-rule-grid a5-initial-equipment-rules' },
        equipmentOption('initialTrinkets', 'Bugigangas', 'a5-initial-trinkets'),
        equipmentOption('initialMagic', 'Equipamento mágico inicial', 'a5-initial-magic')),
        st.initialMagic && st.edicao === '2014' ? h('fieldset', { class: 'a5-house-rule-group' }, h('legend', {}, 'Nível de magia no cenário'),
          h('div', { class: 'a5-house-rule-grid a5-initial-equipment-rules' }, Object.entries({ low: 'Pouca magia', standard: 'Magia padrão', high: 'Muita magia' }).map(([value, label]) =>
            h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: st.magicScenario === value, 'data-magic-scenario': value,
              onchange: () => set((s) => { s.magicScenario = value; }) }), label)))) : null));
      const option = (key, label, id, clear) => h('label', { class: 'check-row' },
        h('input', { type: 'checkbox', checked: st[key], 'data-f': id, onchange: (e) => set((s) => {
          s[key] = e.target.checked;
          for (const k of Object.keys(s.ch)) if (clear.test(k)) delete s.ch[k];
        }) }), label);
      put(pane, sec('Regras da Casa', h('div', { class: 'a5-house-rules' },
        st.edicao === '2024' ? h('fieldset', { class: 'a5-house-rule-group' },
          h('legend', {}, 'Antecedente'),
          h('div', { class: 'a5-house-rule-grid' },
            option('bgFreeAbility', 'Escolha livre de distribuição de pontos de atributo bônus', 'a5-bg-free-ability', /^bg:ab$/),
            option('bgFreeFeat', 'Escolha livre para talento de origem', 'a5-bg-free-feat', /^(bgft:|ft:bgft:)/))) :
          h('fieldset', { class: 'a5-house-rule-group' },
            h('legend', {}, 'Espécie'),
            h('div', { class: 'a5-house-rule-grid' },
              option('spFreeAbility', 'Escolha livre de distribuição de pontos de atributo bônus', 'a5-sp-free-ability', /^sp:ab$/))))));
    }
  }
  function hpRolls() {
    const st = A5.st, cls = byId('classes', st.classId);
    if (!cls) return h('p', { class: 'hint' }, 'Escolha a classe para rolar os PV.');
    const firstCls = st.mode === 'new' || st.ci === 0;
    const first = Math.max(firstCls ? 2 : 1, clsFrom() + 1);
    if (clsTo() < first) return h('p', { class: 'hint' }, 'No 1º nível o PV é o dado cheio.');
    const levels = []; for (let L = first; L <= clsTo(); L++) levels.push(L);
    return h('div', { class: 'a5-hprolls' }, h('small', { class: 'muted' }, 'd' + cls.hd + ' por nível (vazio = média ' + (cls.hd / 2 + 1) + ')'),
      levels.map((L) => field(cls.name + ' ' + L, h('input', { class: 'num', type: 'number', min: 1, max: cls.hd, value: st.hpRolls[L] || '', 'data-f': 'a5-hpr-' + L, onchange: (e) => set((s) => { s.hpRolls[L] = Math.max(0, Math.min(cls.hd, num(e.target.value))); }) }))),
      btnI('dices', 'Rolar os que faltam', { 'data-act': 'roll-hp', onclick: () => set((s) => { for (const L of levels) if (!s.hpRolls[L]) s.hpRolls[L] = 1 + Math.floor(Math.random() * cls.hd); }) }));
  }
  function tabClasse(pane) {
    const st = A5.st, cls = byId('classes', st.classId), up = st.mode === 'up';
    const CL = clsTo(), CF = clsFrom();
    const n = st.level - st.fromLevel;
    const pickTarget = (ci, classId, subId) => set((s2) => { s2.ci = ci; s2.classId = classId; s2.subId = subId || null; s2.ch = {}; s2.spells = { cantrips: [], list: [] }; s2.hpRolls = {}; });
    const nNew = (st.base0 && st.base0.classes || []).length;
    const left = up ? h('div', { class: 'a5-which' },
      h('h4', {}, 'Em qual classe?'),
      h('div', { class: 'a5-which-list' },
        (st.base0.classes || []).map((x, i) => h('button', { class: 'a5-item' + (st.ci === i ? ' on' : ''), 'data-up': i, onclick: () => pickTarget(i, x.ref, x.sub ? x.sub.ref : null) },
          h('b', {}, x.name), h('small', {}, 'nível ' + x.level + ' → ' + (num(x.level) + n) + (x.sub ? ' · ' + (x.sub.shortName || x.sub.name) : '')))),
        h('button', { class: 'a5-item' + (st.ci === nNew ? ' on' : ''), 'data-up': 'nova', onclick: () => pickTarget(nNew, null, null) }, h('b', {}, '+ Classe nova (multiclasse)'), h('small', {}, 'nível 1' + (n > 1 ? ' → ' + n : '')))),
      st.ci === nNew ? recordList('classes', st.classId, (r) => !(st.base0.classes || []).some((x) => x.ref === r.id), (r) => set((s2) => { s2.classId = r.id; s2.subId = null; s2.ch = {}; s2.spells = { cantrips: [], list: [] }; }),
        (r) => [reqOk(r, st.base0.abil || {}) ? '' : 'pede ' + reqTxt(r), 'd' + r.hd, D5.recordEditionName(r)].filter(Boolean).join(' · '), 'thumbs') : null) :
      recordList('classes', st.classId, null, (r) => set((s) => { s.classId = r.id; s.subId = null; s.ch = {}; s.spells = { cantrips: [], list: [] }; s.equip = {}; }, false), (r) => ['d' + r.hd, D5.recordEditionName(r)].filter(Boolean).join(' · '), cls ? 'banners' : 'grid');
    // Sem classe escolhida: a grade de cartões ocupa a etapa toda
    if (!cls && !up) { put(pane, h('p', { class: 'hint a5-lead' }, 'Escolha a classe do personagem. Ela define o dado de vida, as salvaguardas e o que ele aprende a cada nível.'), left); return; }
    const right = h('div', { class: 'a5-detail' });
    if (cls) {
      const subAt = (cls.subclassLevels || [])[0];
      put(right, hero('classes', cls, h('h3', { class: 'a5-title' }, cls.name, h('small', { class: 'muted source-meta' }, D5.recordEditionName(cls), sourceChip(cls.source, { detail: true }))),
        h('div', { class: 'f5-kv' }, h('span', {}, h('small', { class: 'a5-hit-die' }, 'Dado de vida'), 'd' + cls.hd), h('span', {}, h('small', { class: 'a5-saves' }, 'Salvaguardas'), (cls.saves || []).map((k) => R.AB_PT[k]).join(', ')),
          castingMeta(cls))),
        up && !target() ? h('div', { class: 'a5-profs a5-class-profs' }, h('div', {}, 'Multiclasse: ' + (reqTxt(cls) ? 'pede ' + reqTxt(cls) : 'sem requisito') + '.'), h('strong', { class: 'a5-profs-title' }, 'Proficiências'), profRows((cls.multiclass || {}).proficiencies, true, 'Ganha · '), h('div', {}, 'Sem salvaguardas nem equipamento inicial.'))
          : h('div', { class: 'a5-profs a5-class-profs' }, h('strong', { class: 'a5-profs-title' }, 'Proficiências'), profRows(cls.proficiencies, true)));
      if (subAt) {
        const subs = D5.visible('subclasses').filter((s) => s.classId === cls.id);
        const visibleSubs = () => subs.filter((s) => A5.edAll?.classes || D5.matchesEdition(s, st.edicao));
        const subName = (s) => visibleSubs().some((other) => other !== s && other.name === s.name && D5.recordEdition(other) !== D5.recordEdition(s))
          ? s.name + ' (' + D5.editionShort(D5.recordEdition(s)) + ')' : s.name;
        const oldList = A5.cur.box.querySelector('.a5-subs');
        const previousScroll = oldList?.dataset.classId === cls.id ? oldList.scrollLeft : 0;
        const focusedSub = document.activeElement?.dataset.sub;
        const subList = h('div', { class: 'a5-subs', 'data-class-id': cls.id, role: 'group', 'aria-label': 'Escolher subclasse' });
        subList.append(...visibleSubs().sort((a, b) => a.name.localeCompare(b.name)).map((s) => h('button', {
            class: 'a5-subcard' + (st.subId === s.id ? ' on' : ''), 'data-sub': s.id, type: 'button', 'aria-pressed': String(st.subId === s.id),
            'aria-label': s.name + ' · ' + D5.srcName(s.source) + (s.copyOf ? ' · do livro de ' + editionName('2014') : ''),
            onclick: () => set((x) => { x.subId = s.id; }),
          }, artEl('subclasses', s, 'a5-subart'), h('span', { class: 'a5-sub-label' }, h('span', { class: 'a5-sub-name' }, subName(s)), sourceChip(s.source, { nested: true })))));
        const move = (direction) => {
          const card = subList.firstElementChild;
          if (!card) return;
          const gap = parseFloat(getComputedStyle(subList).columnGap) || 0;
          subList.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        };
        subList.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault(); e.stopPropagation();
          move(e.key === 'ArrowLeft' ? -1 : 1);
        });
        const prev = iconBtn('chevron-left', 'Subclasses anteriores', () => move(-1), { class: 'icon-btn a5-sub-arrow prev', type: 'button', disabled: true });
        const next = iconBtn('chevron-right', 'Próximas subclasses', () => move(1), { class: 'icon-btn a5-sub-arrow next', type: 'button', disabled: true });
        const carousel = h('div', { class: 'a5-sub-carousel' }, subList, prev, next);
        const updateArrows = () => {
          const limit = subList.scrollWidth - subList.clientWidth;
          prev.hidden = next.hidden = limit <= 1;
          prev.disabled = subList.scrollLeft <= 1;
          next.disabled = subList.scrollLeft >= limit - 1;
        };
        subList.addEventListener('scroll', updateArrows, { passive: true });
        requestAnimationFrame(() => {
          if (!subList.isConnected) return;
          subList.scrollLeft = previousScroll;
          const selected = subList.querySelector('.a5-subcard.on');
          if (selected) {
            const a = selected.getBoundingClientRect(), b = subList.getBoundingClientRect();
            if (a.left < b.left || a.right > b.right) subList.scrollLeft += a.left - b.left - 3;
            if (focusedSub === selected.dataset.sub) selected.focus({ preventScroll: true });
          }
          updateArrows();
          const observer = new ResizeObserver(updateArrows);
          observer.observe(subList);
          if (A5.cur) A5.cur.subCarouselObserver = observer;
        });
        put(right, h('h4', { class: 'a5-subtitle f5-feature-title', 'data-feature-source': 'Subclasse' }, (cls.subclassTitle || 'Subclasse') + ' (nível ' + subAt + ')'),
          CL < subAt ? h('p', { class: 'hint' }, 'Escolhida no nível ' + subAt + ' de ' + cls.name + '.') :
            up && st.subId && CF >= subAt ? h('p', { class: 'source-meta' }, h('b', {}, (byId('subclasses', st.subId) || {}).name || ''), sourceChip(byId('subclasses', st.subId)?.source)) :
              carousel);
        const sub = byId('subclasses', st.subId);
        if (sub && (D5.artOf('subclasses', sub) || sub.spellcasting)) put(right, hero('subclasses', sub, h('h4', { class: 'a5-hero-sub' }, sub.name), sourceChip(sub.source, { detail: true }), sub.spellcasting ? h('div', { class: 'f5-kv' }, castingMeta(sub)) : null));
        if (sub) put(right, h('div', { class: 'a5-feats' }, (sub.features || []).filter((f) => num(f.level) <= CL).map((f) => h('details', {}, h('summary', { class: 'a5-feature-heading f5-feature-title', 'data-feature-source': 'Subclasse' }, featureLevelTitle(f)), textView(f.text)))));
      }
      put(right, h('h4', { class: 'a5-features-title f5-feature-title', 'data-feature-source': 'Classe' }, 'Características de ' + cls.name + ' até o nível ' + CL),
        h('div', { class: 'a5-feats' }, (cls.features || []).filter((f) => num(f.level) <= CL).map((f) => h('details', { class: num(f.level) > CF && up ? 'new' : '' }, h('summary', { class: 'a5-feature-heading f5-feature-title', 'data-feature-source': 'Classe' }, featureLevelTitle(f) + (num(f.level) > CF && up ? ' · novo' : '')), textView(f.text)))));
    } else put(right, h('p', { class: 'empty' }, 'Escolha uma classe na lista.'));
    put(pane, h('div', { class: 'a5-split' }, left, right));
  }
  function tabEspecie(pane) {
    const st = A5.st, sp = byId('species', st.speciesId);
    const left = recordList('species', st.speciesId, null, (r) => set((s) => { s.speciesId = r.id; s.speciesOpt = ''; s.size = ''; for (const k of Object.keys(s.ch)) if (/^(sp(:|ft)|ft:spft:)/.test(k)) delete s.ch[k]; }, !!sp), null, sp ? 'banners' : 'grid');
    if (!sp) { put(pane, h('p', { class: 'hint a5-lead' }, 'Escolha a espécie do personagem.'), left); return; }
    const right = h('div', { class: 'a5-detail' });
    if (sp) {
      const sizes = sp.size || [];
      put(right, hero('species', sp, h('h3', { class: 'a5-title' }, sp.name, h('small', { class: 'muted source-meta' }, D5.recordEditionName(sp), sourceChip(sp.source, { detail: true }))),
          h('div', { class: 'f5-kv' }, h('span', {}, h('small', {}, 'Tamanho'), sizes.map((x) => R.SIZES[x] || x).join(' ou ')),
            h('span', {}, h('small', {}, 'Deslocamento'), Object.entries(sp.speed || {}).filter(([, v]) => num(v)).map(([k, v]) => (R.SPEEDS[k] || k) + ' ' + (App.Units ? App.Units.dist(num(v)) : v + ' m')).join(', ')))),
        (sp.options || []).length ? field(st.edicao === '2014' ? 'Sub-raça' : 'Linhagem', sel(st.speciesOpt, [{ v: '', label: 'Nenhuma' }].concat(App.Fontes.speciesOptions(sp).map((o) => { const label = App.Fontes.speciesOptionLabel(sp, o); return { v: label, label }; })), (v) => set((s) => { s.speciesOpt = v; for (const k of Object.keys(s.ch)) if (/^(sp(:|ft)|ft:spft:)/.test(k)) delete s.ch[k]; }), { 'data-f': 'a5-spopt' })) : null,
        sizes.length > 1 ? field('Tamanho', sel(st.size || sizes[sizes.length - 1], sizes.map((x) => ({ v: x, label: R.SIZES[x] || x })), (v) => set((s) => { s.size = v; }), { 'data-f': 'a5-size' })) : null,
        h('div', { class: 'a5-feats' }, (sp.traits || []).concat((App.Fontes.speciesOption(sp, st.speciesOpt) || {}).traits || []).map((t) => h('details', {}, h('summary', { class: 'f5-feature-title', 'data-feature-source': 'Espécie' }, t.name), textView(t.text)))));
    }
    put(pane, h('div', { class: 'a5-split' }, left, right));
  }
  function tabAntecedente(pane) {
    const st = A5.st, bg = byId('backgrounds', st.bgId);
    const left = recordList('backgrounds', st.bgId, null, (r) => set((s) => { s.bgId = r.id; s.equip = Object.fromEntries(Object.entries(s.equip).filter(([k]) => !/^bg/.test(k))); for (const k of Object.keys(s.ch)) if (/^(bg|ft:bgft)/.test(k)) delete s.ch[k]; }, !!bg), null, bg ? 'banners' : 'grid');
    if (!bg) { put(pane, h('p', { class: 'hint a5-lead' }, 'Escolha o antecedente do personagem.'), left); return; }
    const right = h('div', { class: 'a5-detail' });
    if (bg) {
      const freeFeat = backgroundRule(bg, 'bgFreeFeat');
      put(right, hero('backgrounds', bg, h('h3', { class: 'a5-title' }, bg.name, h('small', { class: 'muted source-meta' }, D5.recordEditionName(bg), sourceChip(bg.source, { detail: true })))),
        h('div', { class: 'a5-profs' }, profRows((bg.benefits || {}).proficiencies),
          (bg.feats || []).length ? h('div', {}, 'Talento: ', bg.feats.flatMap((f, i) => {
            const sep = i ? ', ' : '';
            if (!freeFeat) return [sep, h('span', { class: 'f5-feature-title', 'data-feature-source': 'Talento' }, f.name), f.choice ? ' (' + f.choice + ')' : '', byId('feats', f.feat) ? App.Ficha5e.featBookButton(byId('feats', f.feat)) : null];
            const chosen = byId('feats', st.ch['bgft:' + i]);
            return [sep, chosen ? h('span', { class: 'f5-feature-title', 'data-feature-source': 'Talento' }, chosen.name) : 'pendente'];
          })) : null,
          (bg.benefits && bg.benefits.ability || []).length ? h('div', {}, 'Atributos: ' + (backgroundRule(bg, 'bgFreeAbility') ? R.AB : ((bg.benefits.ability[0].weighted || {}).from || [])).map((k) => R.AB_PT[k]).join(', ') + ' (escolha na aba Atributos)') : null),
        bg.feature ? h('details', { open: true }, h('summary', { class: 'f5-feature-title', 'data-feature-source': 'Antecedente' }, bg.feature.name), textView(bg.feature.text)) : null);
      if (freeFeat && (bg.feats || []).some((f) => f.feat)) put(right, h('div', { class: 'a5-bg-free' },
        (bg.feats || []).map((f, i) => {
          if (!f.feat) return null;
          const chosen = byId('feats', st.ch['bgft:' + i]);
          return h('div', { class: 'row wrap' }, chosen ? h('span', { class: 'f5-feature-title', 'data-feature-source': 'Talento' }, chosen.name) : h('span', {}, 'Escolha um Talento de Origem'),
            chosen ? App.Ficha5e.featBookButton(chosen) : null,
            btnI('library', chosen ? 'Trocar talento' : 'Escolher talento', { 'data-bg-feat': i, onclick: () => App.Ficha5e.pick('feats', { edition: '2024', filter: (r) => r.category === 'Origin', title: 'Talento de Origem' }, (r) => set((s) => {
              s.ch['bgft:' + i] = r.id;
              for (const k of Object.keys(s.ch)) if (k.startsWith('ft:bgft:' + i)) delete s.ch[k];
            })) }));
        })));
      if (bg.description) put(right, h('details', { open: D5.recordEdition(bg) === '2024' }, h('summary', { class: 'f5-feature-title', 'data-feature-source': 'Antecedente' }, 'Texto do antecedente'), textView(bg.description)));
    }
    put(pane, h('div', { class: 'a5-split' }, left, right));
  }
  // ---------- Atributos (Plano 54: modelo do Roll20) ----------
  const METHOD_TABS = [['standard', 'Conjunto padrão'], ['pointbuy', 'Compra de pontos'], ['roll', 'Rolar'], ['manual', 'Digitar']];
  const METHOD_TXT = {
    standard: 'O conjunto padrão dá seis números: 8, 10, 12, 13, 14 e 15. Escolha um para cada atributo.',
    pointbuy: 'A compra de pontos dá 27 pontos para gastar nos atributos. Valores maiores custam mais: 14 custa 7 pontos e 15 custa 9. Por este método, 15 é o maior valor antes dos aumentos, e nenhum fica abaixo de 8.',
    roll: 'Role 4 dados de seis lados e descarte o menor (4d6, fica com os 3 maiores), para um total entre 3 e 18. Faça isso seis vezes e distribua os resultados entre os atributos. Pode rolar de novo.',
    manual: 'Digite o valor de cada atributo. No livro, os valores iniciais vão de 3 a 18, mas aqui é livre (por exemplo, para um inimigo forte).',
  };
  const ABIL_INFO = {
    str: 'Força mede o poder físico: erguer, empurrar, agarrar e golpear. Entra nos ataques corpo a corpo e nas armas de arremesso, e no quanto se carrega.',
    dex: 'Destreza mede agilidade, reflexos e equilíbrio. Entra na CA (sem armadura ou com armadura leve/média), na iniciativa e nos ataques à distância e com armas de acuidade.',
    con: 'Constituição mede saúde e resistência. Soma nos pontos de vida de cada nível e entra nas salvaguardas para manter a concentração.',
    int: 'Inteligência mede raciocínio, memória e estudo. É o atributo de conjuração do Wizard (e do Artificer).',
    wis: 'Sabedoria mede percepção, intuição e força de vontade. É o atributo de conjuração de Cleric, Druid e Ranger.',
    cha: 'Carisma mede presença e força de personalidade. É o atributo de conjuração de Bard, Sorcerer, Warlock e Paladin.',
  };
  const STD_ASC = STANDARD.slice().sort((x, y) => x - y);
  const roll4d6 = () => { const dice = [0, 0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6)); const s2 = dice.slice().sort((x, y) => y - x); return { dice, total: s2[0] + s2[1] + s2[2] }; };
  const pbSpent = (st) => R.AB.reduce((t, k) => t + (POINT_COST[num(st.pb[k], 8)] != null ? POINT_COST[num(st.pb[k], 8)] : 99), 0);
  function tabAtributos(pane) {
    const st = A5.st, up = st.mode === 'up';
    const P = previewSheet();
    if (up) return attrTable(pane, P);
    const m = st.method;
    // Abas de método
    put(pane, h('div', { class: 'a5-mtabs', role: 'tablist' }, METHOD_TABS.map(([id, label]) =>
      h('button', { class: m === id ? 'on' : '', role: 'tab', 'aria-selected': String(m === id), 'data-method': id, onclick: () => set((s) => { s.method = id; }) }, label))));
    // Coluna da esquerda: explicação, contador ou rolagens, e o aumento da origem
    const left = h('div', { class: 'a5-attr-left' }, h('div', { class: 'a5-attr-box a5-attr-txt' }, METHOD_TXT[m]));
    if (m === 'pointbuy') {
      const left27 = 27 - pbSpent(st);
      put(left, h('div', { class: 'a5-attr-box a5-pb-count' }, h('b', {}, 'Compra de pontos'), h('div', { class: 'a5-pb-num' + (left27 < 0 ? ' bad' : '') }, left27 + ' / 27'), h('small', { class: 'muted' }, left27 < 0 ? 'Passou de 27 pontos.' : 'pontos sobrando')));
      put(left, h('p', { class: 'hint' }, 'Os bônus ' + (st.edicao === '2024' ? 'do antecedente' : 'da raça') + ' são somados aos atributos sem gastar os 27 pontos.'));
    }
    if (m === 'roll') {
      put(left, h('div', { class: 'a5-attr-box a5-rolls' },
        h('div', { class: 'a5-rolls-head' }, h('b', { class: 'grow' }, 'Rolagens'), btnI('dices', 'Rolar tudo', { 'data-act': 'roll-all', onclick: () => set((s) => { s.rolls = s.rolls.map(() => roll4d6()); }) })),
        st.rolls.map((r, i) => h('div', { class: 'a5-roll-row' },
          h('span', { class: 'muted' }, 'Rolagem ' + (i + 1)),
          r ? h('span', { class: 'a5-roll-dice' }, r.dice.slice().sort((x, y) => y - x).map((dv, j) => h(j === 3 ? 's' : 'span', {}, String(dv))), h('b', {}, '= ' + r.total)) : h('span', { class: 'grow' }),
          btnI('dices', r ? 'De novo' : 'Rolar', { 'data-roll5': i, onclick: () => set((s) => { s.rolls[i] = roll4d6(); }) })))));
    }
    const orig = needs().filter((c) => c.tab === 'atributos');
    const src = byId('backgrounds', st.bgId), spc = byId('species', st.speciesId);
    if (orig.length) put(left, h('details', { class: 'a5-attr-box a5-orig', open: true },
      h('summary', {}, h('b', {}, orig.map((c) => c.source).filter((v, i, arr) => arr.indexOf(v) === i).join(', ')), orig.some((c) => !done(c)) ? ic('triangle-alert', 'a5-w') : ic('check', 'a5-ok')),
      (st.edicao === '2024' ? src : spc) && (st.edicao === '2024' ? src : spc).description ? h('p', { class: 'a5-orig-txt' }, String((st.edicao === '2024' ? src : spc).description).split(/\n/)[0].slice(0, 420)) : null,
      orig.map(choiceView)));
    else {
      const origin = st.edicao === '2024' ? src : spc;
      const benefits = origin && (st.edicao === '2024' ? backgroundBenefits(origin) : speciesBenefits(origin, st.speciesOpt));
      const message = origin
        ? benefits?.ability?.length ? 'Os ajustes fixos da origem já estão somados aos atributos.' : 'A origem escolhida não oferece bônus de atributo para distribuir.'
        : st.edicao === '2024' ? 'Os aumentos de atributo vêm do antecedente: escolha o antecedente para vê-los aqui.' : 'Os aumentos de atributo vêm da espécie: escolha a espécie para vê-los aqui.';
      put(left, h('div', { class: 'a5-attr-box muted small-text' }, message));
    }
    // Cartões
    const cards = h('div', { class: 'a5-cards' }, R.AB.map((k) => abilCard(k, P)));
    put(pane, h('div', { class: 'a5-attr' }, left, cards));
  }
  // Valor escolhido pelo método (null = ainda sem valor)
  function chosen(k) {
    const st = A5.st;
    if (st.method === 'standard') return st.std[k] != null ? st.std[k] : null;
    if (st.method === 'pointbuy') return num(st.pb[k], 8);
    if (st.method === 'roll') { const i = st.rollAssign[k]; return i != null && st.rolls[i] ? st.rolls[i].total : null; }
    return num(st.manual[k], 10);
  }
  function abilCard(k, P) {
    const st = A5.st, m = st.method;
    const v = chosen(k), fin = num(P.d.abil[k], 10), bonus = v == null ? 0 : fin - v;
    const info = A5.info && A5.info[k];
    // Valor já usado por outro atributo: clicar troca os dois (como no Roll20)
    const swap = (field, val) => set((s) => {
      const map = field === 'std' ? s.std : s.rollAssign;
      const other = R.AB.find((x) => x !== k && map[x] === val);
      const mine = map[k];
      if (mine === val) { delete map[k]; return; }
      map[k] = val;
      if (other) { if (mine != null) map[other] = mine; else delete map[other]; }
    });
    let pick;
    if (m === 'standard') pick = h('div', { class: 'a5-vals' }, STD_ASC.map((val) => {
      const owner = R.AB.find((x) => st.std[x] === val);
      return h('button', { class: (owner === k ? 'on' : owner ? 'used' : ''), title: owner && owner !== k ? 'Em ' + R.AB_PT[owner] + ': clique para trocar' : '', 'data-std': k + '=' + val, onclick: () => swap('std', val) }, String(val));
    }));
    else if (m === 'pointbuy') pick = sel(String(num(st.pb[k], 8)), [8, 9, 10, 11, 12, 13, 14, 15].map((x) => ({ v: String(x), label: x + ' (' + POINT_COST[x] + (POINT_COST[x] === 1 ? ' ponto)' : ' pontos)') })), (val) => set((s) => { s.pb[k] = num(val, 8); }), { class: 'a5-pb-sel', 'data-f': 'a5-pb-' + k, 'aria-label': R.AB_PT[k] });
    else if (m === 'roll') pick = h('div', { class: 'a5-vals' }, st.rolls.map((r, i) => {
      const owner = R.AB.find((x) => st.rollAssign[x] === i);
      return h('button', { class: (owner === k ? 'on' : owner ? 'used' : ''), disabled: !r, title: owner && owner !== k ? 'Em ' + R.AB_PT[owner] + ': clique para trocar' : 'Rolagem ' + (i + 1), 'data-rollv': k + '=' + i, onclick: () => swap('roll', i) }, r ? String(r.total) : '–');
    }));
    else pick = h('input', { class: 'a5-man', type: 'number', value: num(st.manual[k], 10), 'data-f': 'a5-man-' + k, 'aria-label': R.AB_PT[k], onchange: (e) => set((s) => { s.manual[k] = num(e.target.value, 10); }) });
    const skills = R.SKILLS.filter((x) => x[2] === k).map((x) => x[1]);
    return h('div', { class: 'a5-card' + (v == null ? ' empty' : ''), 'data-card': k },
      h('div', { class: 'a5-card-head' }, h('b', {}, R.AB_PT[k]), h('button', { class: 'a5-info' + (info ? ' on' : ''), title: 'Para que serve', 'data-info': k, onclick: () => { A5.info = Object.assign({}, A5.info, { [k]: !info }); render(true); } }, 'i')),
      info ? h('div', { class: 'a5-card-info' }, ABIL_INFO[k], skills.length ? h('div', { class: 'muted' }, 'Perícias: ' + skills.join(', ')) : h('div', { class: 'muted' }, 'Sem perícias; muito usado em salvaguardas.')) : null,
      pick,
      h('div', { class: 'a5-shield' + (v == null ? ' empty' : '') },
        v == null ? h('span', { class: 'a5-shield-warn' }, '!') : h('b', {}, sg(R.mod(fin))),
        h('small', {}, R.AB_SH[k]),
        h('span', { class: 'a5-shield-val' }, v == null ? '–' : String(fin))),
      v != null && bonus ? h('div', { class: 'a5-card-sum muted' }, v + (bonus > 0 ? ' + ' : ' − ') + Math.abs(bonus) + ' = ' + fin) : null);
  }
  // Subir de nível: os atributos atuais e os aumentos dos níveis novos
  function attrTable(pane, P) {
    const st = A5.st, b = st.base;
    const rows = R.AB.map((k) => {
      const base = num(b[k], 10), fin = num(P.d.abil[k], 10);
      return h('tr', { 'data-ab': k }, h('th', {}, R.AB_PT[k]), h('td', {}, h('b', {}, String(base))), h('td', { class: 'muted' }, fin - base ? sg(fin - base) : '—'), h('td', {}, h('b', {}, String(fin))), h('td', {}, sg(R.mod(fin))));
    });
    put(pane, sec('Atributos (atuais e com os aumentos dos níveis novos)',
      h('table', { class: 'a5-abil' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Atual'), h('th', {}, 'Bônus'), h('th', {}, 'Total'), h('th', {}, 'Mod.'))), h('tbody', {}, rows)),
      h('p', { class: 'hint' }, 'Os bônus vêm dos aumentos de atributo e talentos escolhidos em Escolhas. O total para em 20.')));
  }
  function tabEscolhas(pane) {
    const list = needs().filter((c) => c.tab === 'escolhas');
    if (!list.length && A5.st.hpMethod !== 'roll') { put(pane, h('p', { class: 'empty' }, A5.st.mode === 'up' ? 'Os níveis novos não pedem escolhas além das magias.' : 'Nada a escolher ainda. Escolha a classe, a espécie e o antecedente.')); return; }
    if (A5.st.hpMethod === 'roll') put(pane, sec('Dados de vida', hpRolls()));
    const byLevel = {};
    for (const c of list) (byLevel[c.level] = byLevel[c.level] || []).push(c);
    for (const L of Object.keys(byLevel).map(Number).sort((a, b) => a - b)) put(pane, sec(L ? 'Nível ' + L : 'Origem', byLevel[L].map(choiceView)));
  }

  // Uma escolha
  function choiceView(c) {
    const st = A5.st, v = st.ch[c.key];
    const ok = done(c);
    const head = h('div', { class: 'a5-ch-head' }, ic(ok ? 'check' : 'circle', ok ? 'a5-ok' : 'a5-w'), h('b', {}, c.label), h('span', { class: 'muted small-text' }, ' · ' + c.source),
      c.type !== 'ability' && c.type !== 'asi' ? h('span', { class: 'a5-count' + (ok ? '' : ' warn') }, picks(c.key).length + ' / ' + c.count) : null);
    const body = h('div', { class: 'a5-ch-body' });
    const toggle = (val) => set((s) => { const cur = [].concat(s.ch[c.key] || []); const i = cur.indexOf(val); if (i >= 0) cur.splice(i, 1); else cur.push(val); s.ch[c.key] = cur; });
    if (c.type === 'list' || c.type === 'expertise' || c.type === 'group') {
      let opts = c.opts;
      if (c.type === 'expertise') {
        const P = previewSheet();
        const prof = Object.keys(P.d.skills).filter((k) => num(P.d.skills[k]) >= 1 && R.SKILL[k]);
        opts = skillOpts(c.from ? prof.filter((k) => c.from.includes(k)) : prof.concat(picks(c.key).filter((k) => !prof.includes(k))));
        if (!opts.length) put(body, h('p', { class: 'hint' }, 'Escolha antes as perícias com proficiência.'));
      }
      const single = c.type === 'group';
      put(body, h('div', { class: 'f5-chips' }, opts.map((o) => h('button', { class: 'chip' + (picks(c.key).includes(o.v) ? ' on' : ''), 'data-ch': c.key + '=' + o.v,
        onclick: () => single ? set((s) => { s.ch[c.key] = [o.v]; for (const k of Object.keys(s.ch)) if (k.startsWith(c.key.replace(/:sg$/, ':sp'))) delete s.ch[k]; }) : toggle(o.v) }, o.label))));
    } else if (c.type === 'text') {
      for (let i = 0; i < c.count; i++) {
        const cur = [].concat(v || [])[i] || '';
        const input = h('input', { value: R.SKILL[cur] ? R.SKILL[cur][1] : cur, list: c.skillToo ? 'a5-skill-list' : null, placeholder: c.kind === 'language' ? 'Ex.: Elvish' : c.skillToo ? 'Perícia, ferramenta ou idioma' : 'Ex.: Thieves\' Tools', 'data-f': 'a5-t-' + c.key + i,
          onchange: (e) => set((s) => { const arr = [].concat(s.ch[c.key] || []); const t = e.target.value.trim(); const sk = R.SKILLS.find((x) => x[1].toLowerCase() === t.toLowerCase() || x[3].toLowerCase() === t.toLowerCase()); arr[i] = sk ? sk[0] : t; s.ch[c.key] = arr; }) });
        put(body, input);
      }
      if (c.skillToo) put(body, h('datalist', { id: 'a5-skill-list' }, R.SKILLS.map((x) => h('option', { value: x[1] }))));
    } else if (c.type === 'ability' || c.type === 'asi') {
      let blocks = c.blocks, val = v || {};
      if (c.type === 'asi') {
        put(body, h('div', { class: 'f5-chips' },
          h('button', { class: 'chip' + (val.mode === 'asi' ? ' on' : ''), 'data-asi': c.key + '=asi', onclick: () => set((s) => { s.ch[c.key] = { mode: 'asi', alt: 0, picks: [] }; }) }, 'Aumento de atributo'),
          h('button', { class: 'chip' + (val.mode === 'feat' ? ' on' : ''), 'data-asi': c.key + '=feat', onclick: () => set((s) => { s.ch[c.key] = { mode: 'feat', feat: null }; }) }, 'Talento')));
        if (val.mode === 'feat') {
          const f = byId('feats', val.feat);
          put(body, h('div', { class: 'row' }, f ? h('b', { class: 'f5-feature-title', 'data-feature-source': 'Talento' }, f.name) : h('span', { class: 'muted' }, 'Nenhum talento escolhido.'),
            f ? App.Ficha5e.featBookButton(f) : null,
            btnI('library', f ? 'Trocar' : 'Escolher talento', { 'data-pickfeat': c.key, onclick: () => App.Ficha5e.pick('feats', { edition: st.edicao, extra: { label: st.edicao === '2024' ? 'Só talentos gerais' : 'Esconder dons épicos', test: (r) => st.edicao === '2024' ? r.category === 'General' || r.category === 'Ability Score Improvement' : r.category !== 'Epic Boon' } },
              (r) => set((s) => { s.ch[c.key] = { mode: 'feat', feat: r.id }; for (const k of Object.keys(s.ch)) if (k.startsWith('ft:' + c.key)) delete s.ch[k]; })) })));
          return h('div', { class: 'a5-ch' + (ok ? ' ok' : ''), 'data-choice': c.key }, head, body);
        }
        if (val.mode !== 'asi') return h('div', { class: 'a5-ch' + (ok ? ' ok' : ''), 'data-choice': c.key }, head, body);
        blocks = ASI_BLOCKS;
      }
      const alt = val.alt || 0;
      const fixedLabel = (blk) => Object.entries(blk.fixed || {}).map(([k, n]) => R.AB_SH[k] + ' ' + sg(n)).join(', ');
      const altLabel = (blk) => blk.weighted ? blk.weighted.weights.map((w) => '+' + w).join(' / ') : blk.choose ? (blk.choose.count > 1 ? '+' + (blk.choose.amount || 1) + ' em ' + blk.choose.count : '+' + (blk.choose.amount || 1) + ' em um') : fixedLabel(blk);
      if (blocks.length > 1) put(body, h('div', { class: 'f5-chips' }, blocks.map((blk, i) => h('button', { class: 'chip' + (alt === i ? ' on' : ''), 'data-alt': c.key + '=' + i, onclick: () => set((s) => { s.ch[c.key] = Object.assign({}, s.ch[c.key] || {}, { alt: i, picks: [] }); }) }, altLabel(blk)))));
      const blk = blocks[alt] || {};
      const pk = (val.picks || []);
      const setPick = (i, k) => set((s) => { const cur = Object.assign({ mode: c.type === 'asi' ? 'asi' : undefined, alt }, s.ch[c.key] || {}); const p = [].concat(cur.picks || []); p[i] = k; cur.picks = p; s.ch[c.key] = cur; });
      if (blk.weighted) put(body, h('div', { class: 'f5-grid3' }, blk.weighted.weights.map((w, i) => field('+' + w, sel(pk[i] || '', [{ v: '', label: 'Escolha…' }].concat(abilOpts(blk.weighted.from).filter((o) => o.v === pk[i] || !pk.includes(o.v))), (k) => setPick(i, k), { 'data-f': 'a5-w-' + c.key + i })))));
      if (blk.choose) put(body, h('div', { class: 'f5-chips' }, abilOpts(blk.choose.from).map((o) => h('button', { class: 'chip' + (pk.includes(o.v) ? ' on' : ''), 'data-ab': c.key + '=' + o.v,
        onclick: () => set((s) => { const cur = Object.assign({ alt }, s.ch[c.key] || {}); if (c.type === 'asi') cur.mode = 'asi'; let p = [].concat(cur.picks || []).filter(Boolean); if (p.includes(o.v)) p = p.filter((x) => x !== o.v); else { p.push(o.v); if (p.length > blk.choose.count) p.shift(); } cur.picks = p; s.ch[c.key] = cur; }) }, o.label + ' +' + (blk.choose.amount || 1)))));
      if (blk.fixed) put(body, h('p', { class: 'hint' }, fixedLabel(blk)));
    } else if (c.type === 'feat' || c.type === 'option' || c.type === 'spell') {
      const tab = c.type === 'feat' ? 'feats' : c.type === 'option' ? 'options' : 'spells';
      const chosen = picks(c.key);
      put(body, h('div', { class: 'a5-picked' }, chosen.map((id) => { const r = byId(tab, id); return h('span', { class: 'chip on' }, r ? r.name : id, r && tab === 'feats' ? App.Ficha5e.featBookButton(r) : null, iconBtn('x', 'Tirar', () => toggle(id))); })),
        chosen.length < c.count ? btnI('library', c.type === 'feat' ? 'Escolher talento' : c.type === 'option' ? 'Escolher opção' : 'Escolher magia', { 'data-pick': c.key, onclick: () => {
          const filter = c.type === 'feat' ? (r) => featMatches(c.category, r)
            : c.type === 'option' ? (r) => (r.types || []).some((t) => c.types.includes(t)) && !chosen.includes(r.id)
              : spellFilter(c.filter);
          App.Ficha5e.pick(tab, { edition: st.edicao, filter, title: c.label + ' (' + c.source + ')' }, (r) => set((s) => { const cur = [].concat(s.ch[c.key] || []); if (!cur.includes(r.id)) cur.push(r.id); s.ch[c.key] = cur; }));
        } }) : null);
    }
    return h('div', { class: 'a5-ch' + (ok ? ' ok' : ''), 'data-choice': c.key }, head, body);
  }

  function sizeSpellGrids(root) {
    for (const grid of root.querySelectorAll('[data-spell-grid]')) {
      const cards = [...grid.children];
      const rows = [...new Set(cards.map((card) => card.offsetTop))];
      const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
      grid.style.maxHeight = rows.length > 4 ? (rows[4] - rows[0] - gap) + 'px' : '';
    }
  }
  function spellMeta(sp, origin, nested = false) {
    const time = sp.time;
    const units = { action: 'ação', bonus: 'ação bônus', reaction: 'reação', minute: 'minuto', hour: 'hora', round: 'rodada', day: 'dia', special: 'especial' };
    const casting = time && typeof time === 'object' ? [time.number, units[time.unit] || time.unit].filter(Boolean).join(' ') : (time || '').split(',')[0];
    const c = sp.components;
    const components = c ? [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ') : (sp.comp || '').replace(/\s*\([^)]*\)/g, '');
    const details = [origin, sp.school, casting, components, (sp.duration?.concentration || sp.conc) && 'Concentração', sp.ritual && 'Ritual'].filter(Boolean);
    return h('small', { class: 'muted source-meta' }, details.join(' · '), sourceChip(sp.source, { nested }));
  }
  function spellOrigin(sp, d) {
    const from = sp.from;
    if (!from) return '';
    const feat = d.talentos.map((t) => byId('feats', t.ref)).find((f) => f?.name === from);
    if (feat) return (feat.category === 'Origin' ? 'Talento de Origem: ' : 'Talento: ') + from;
    if (d.classes.some((c) => c.sub && [c.sub.name, c.sub.shortName].includes(from))) return 'Fonte: Subclasse ' + from;
    if (d.especie?.name && (from === d.especie.name || from.startsWith(d.especie.name + ' ('))) return 'Fonte: Espécie ' + from;
    if (d.antecedente?.name === from) return 'Fonte: Antecedente ' + from;
    if (d.classes.some((c) => c.name === from)) return 'Fonte: Classe ' + from;
    return 'Fonte: ' + from;
  }
  function tabMagias(pane) {
    const st = A5.st, ci = casterInfo();
    const P = previewSheet();
    const always = P.d.magia.list.filter((s) => s.always);
    const extra = needs().filter((c) => c.type === 'spell');
    if (extra.length) put(pane, sec('Magias de talentos e espécie', extra.map(choiceView)));
    if (always.length) {
      const groups = [...new Set(always.map((s) => s.level))].sort((a, b) => a - b);
      const sections = groups.map((level) => {
        const cards = always.filter((s) => s.level === level).map((s) => h('div', { class: 'a5-spell on' },
          h('span', { class: 'a5-spell-text' }, h('b', {}, s.name), spellMeta(byId('spells', s.ref) || s, spellOrigin(s, P.d))), App.Ficha5e.spellBookButton(s.ref ? () => D5.get('spells', s.ref).then((record) => record || s).catch(() => s) : s, { 'data-spell-name': s.name })));
        return h('div', { class: 'a5-spell-level' }, h('h4', {}, level ? level + 'º nível' : 'Truques'), h('div', { class: 'a5-spell-grid', 'data-spell-grid': 'always:' + level }, cards));
      });
      put(pane, sec('Sempre preparadas', sections));
    }
    if (!ci) { if (!extra.length) put(pane, h('p', { class: 'empty' }, 'Esta classe não conjura magias neste nível.')); return; }
    const up = st.mode === 'up';
    const have = up ? haveSpells() : [];
    const pickBox = (lvl0, key, limit, before) => {
      const chosen = st.spells[key];
      const haveN = have.filter((s) => (s.level === 0) === lvl0).length;
      const total = chosen.length + haveN;
      const list = D5.visible('spells').filter((sp) => inList(sp, ci) && (lvl0 ? sp.level === 0 : sp.level > 0 && sp.level <= ci.max)
        && !have.some((s) => s.ref === sp.id) && !always.some((s) => s.ref === sp.id));
      let edOnly = !A5.spellEditionAll[key];
      const candidates = () => list.filter((sp) => !edOnly || D5.matchesEdition(sp, st.edicao));
      let q = (A5.sq && A5.sq[key]) || '';
      const items = h('div', { class: 'a5-spell-list' });
      const editionControl = () => h('label', { class: 'check-row small-text', 'data-edition-filter': 'spells-' + key },
        h('input', { type: 'checkbox', checked: edOnly, onchange: (e) => { edOnly = e.target.checked; A5.spellEditionAll[key] = !edOnly; sources.refresh(); fill(); } }), 'Só da edição ' + editionName(st.edicao));
      const sources = D5.sourceControl(candidates, (A5.spellSources || {})[key], (value) => { (A5.spellSources = A5.spellSources || {})[key] = value; fill(); }, { top: editionControl });
      const fill = () => {
        const scroll = new Map([...items.querySelectorAll('[data-spell-grid]')].map((grid) => [grid.dataset.spellGrid, grid.scrollTop]));
        items.replaceChildren();
        const words = U.slug(q).split(/[_-]+/).filter(Boolean);
        const L = candidates().filter((sp) => sources.matches(sp) && (!words.length || words.every((w) => U.slug([sp.name, sp.school, sp.source, App.Fontes.label(sp.source), D5.srcName(sp.source)].join(' ')).includes(w)))).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
        for (const level of [...new Set(L.map((sp) => sp.level))]) {
          const group = h('div', { class: 'a5-spell-level' });
          if (!lvl0) put(group, h('h4', {}, level + 'º nível'));
          const cards = L.filter((sp) => sp.level === level).map((sp) => h('div', { class: 'a5-spell' + (chosen.includes(sp.id) ? ' on' : ''), 'data-spell': sp.id },
            h('label', { class: 'a5-spell-select' }, h('input', { type: 'checkbox', 'data-f': 'a5-spell-' + key + '-' + sp.id, checked: chosen.includes(sp.id), onchange: () => set((s) => { const arr = s.spells[key]; const i = arr.indexOf(sp.id); if (i >= 0) arr.splice(i, 1); else arr.push(sp.id); }) }),
              h('span', { class: 'a5-spell-text' }, h('b', {}, sp.name), spellMeta(sp, '', true))), App.Ficha5e.spellBookButton(sp)));
          put(group, h('div', { class: 'a5-spell-grid', 'data-spell-grid': key + ':' + level }, cards));
          put(items, group);
        }
        if (!L.length) put(items, h('p', { class: 'empty' }, 'Nada encontrado.'));
        if (items.isConnected) {
          sizeSpellGrids(items);
          for (const grid of items.querySelectorAll('[data-spell-grid]')) grid.scrollTop = scroll.get(grid.dataset.spellGrid) || 0;
        }
      };
      fill();
      return sec((lvl0 ? 'Truques' : ci.mode === 'known' ? 'Magias conhecidas' : ci.mode === 'spellbook' ? 'Magias preparadas (do grimório)' : 'Magias preparadas') + ' · ' + total + ' de ' + limit,
        up && haveN ? h('p', { class: 'hint' }, 'Já na ficha: ' + haveN + '. No nível ' + st.level + ' o limite é ' + limit + (before ? ' (antes ' + before + ')' : '') + '.') : null,
        h('div', { class: 'a5-search-row' }, h('div', { class: 'search-box' }, ic('search'), h('input', { placeholder: 'Buscar…', value: q, 'data-f': 'a5-sq-' + key, oninput: (e) => { q = e.target.value; (A5.sq = A5.sq || {})[key] = q; fill(); } })), sources.element), items);
    };
    put(pane, h('p', { class: 'hint' }, ci.name + ': conjura com ' + R.AB_PT[ci.ability] + ', magias até o ' + ci.max + 'º nível. ' + (ci.mode === 'known' ? 'Magias conhecidas.' : 'Prepara as magias da lista' + (ci.mode === 'spellbook' ? ' (Wizard: as preparadas saem do grimório).' : '.'))));
    if (ci.cantrips) put(pane, pickBox(true, 'cantrips', ci.cantrips, ci.cantripsBefore));
    if (ci.prepared && ci.max) put(pane, pickBox(false, 'list', ci.prepared, ci.preparedBefore));
  }
  function trinketEquipment() {
    const st = A5.st, tables = availableTrinketTables(st);
    const table = tables.find((entry) => entry.id === st.trinketTable) || tables[0];
    if (!table) return sec('Bugigangas', h('p', { class: 'empty' }, 'Nenhuma tabela disponível nas fontes habilitadas.'));
    const all = !st.trinketTable || st.trinketTable === 'all';
    const selectedTable = all ? 'all' : table.id;
    const tableEntries = () => availableTrinketTables(st).filter((entry) => all || entry.id === table.id).flatMap((entry) => entry.rows.map((row) => ({ table: entry, row })));
    const sides = all ? tableEntries().length : table.sides;
    const chosen = currentTrinket(st);
    const choose = (entry, roll = null) => set((s) => {
      s.trinketTable = selectedTable;
      s.trinketChoice = { tableId: entry.table.id, from: entry.row.from, roll, rollSides: sides };
    });
    return sec('Bugigangas', field('Tabela', sel(selectedTable, [{ v: 'all', label: 'Todos' }].concat(tables.map((entry) => ({ v: entry.id,
      label: entry.name + ' [' + App.Fontes.label(entry.source) + '] · d' + entry.sides }))), (value) => set((s) => {
      s.trinketTable = value; s.trinketChoice = null;
    }), { 'data-f': 'a5-trinket-table' })),
    h('div', { class: 'a5-initial-slot', 'data-initial-trinket': '' },
      h('div', { class: 'grow a5-initial-result' }, chosen ? h('div', { class: 'row wrap' }, h('b', {}, chosen.row.text), App.Ficha5e.itemBookButton({ name: chosen.row.text, description: chosen.row.text, source: chosen.table.source, category: 'Bugiganga' })) : h('span', { class: 'muted' }, 'Escolha ou role uma bugiganga.'),
        chosen?.roll != null ? h('div', { class: 'a5-trinket-roll-result' }, h('span', {}, 'd' + chosen.rollSides), h('b', {}, chosen.roll)) : null,
        chosen ? h('small', { class: 'source-meta' }, chosen.table.name + ' · Resultado ' + chosen.row.range, sourceChip(chosen.table.source, { nested: true })) : null),
      h('div', { class: 'row wrap' }, btnI('dices', 'Rolar d' + sides, { 'data-act': 'a5-trinket-roll', onclick: () => {
        const roll = 1 + Math.floor(Math.random() * sides);
        const entry = all ? tableEntries()[roll - 1] : { table, row: table.rows.find((row) => row.from <= roll && roll <= row.to) };
        if (entry?.row) choose(entry, roll);
      } }), btnI('library', 'Escolher', { 'data-act': 'a5-trinket-pick', onclick: () => App.Ficha5e.pick('items', {
        title: 'Escolher bugiganga', records: () => tableEntries().map((entry) => ({ id: entry.table.id + ':' + entry.row.from, name: entry.row.text, description: entry.row.text, source: entry.table.source, category: entry.table.name, className: entry.table.name, entry })),
      }, (record) => { if (A5.cur && A5.st === st && st.initialTrinkets) choose(record.entry); }) }),
      chosen ? btnI('x', 'Remover', { 'data-act': 'a5-trinket-remove', onclick: () => set((s) => { s.trinketChoice = null; }) }) : null)));
  }
  function magicEquipment() {
    const st = A5.st, slots = magicSlots(st), catalog = startingEquipmentCatalog();
    if (!slots.length) return sec('Equipamento mágico inicial', h('p', { class: 'muted' }, 'O nível e as regras selecionados não concedem itens mágicos iniciais.'));
    const eligible = (rarity) => catalog.magic.filter((item) => item.rarity === rarity && magicAllowed(item, st));
    const groups = Object.entries(MAGIC_RARITIES).map(([rarity, label]) => {
      const group = slots.filter((slot) => slot.rarity === rarity);
      if (!group.length) return null;
      const pool = eligible(rarity);
      return h('div', { class: 'a5-initial-rarity', 'data-magic-rarity': rarity },
        h('h4', {}, label, ' · ' + group.filter((slot) => !!st.magicSelections[slot.key]).length + '/' + group.length),
        group.map((slot) => {
          const item = catalog.byId.get(st.magicSelections[slot.key]);
          const choose = (record) => {
            if (A5.cur && A5.st === st && magicSlots(st).some((entry) => entry.key === slot.key)) set((s) => { s.magicSelections[slot.key] = record.id; });
          };
          return h('div', { class: 'a5-initial-slot', 'data-magic-slot': slot.key },
            h('div', { class: 'grow a5-initial-result' }, item ? h('div', { class: 'row wrap a5-initial-item-name' }, h('b', {}, item.name), App.Ficha5e.itemBookButton(concreteMagicItem(item))) : h('span', { class: 'muted' }, pool.length ? 'Item à escolha' : 'Nenhum item disponível nas fontes habilitadas.'),
              item ? h('small', { class: 'source-meta' }, item.category, sourceChip(item.source, { nested: true })) : null),
            h('div', { class: 'row wrap' }, btnI('dices', 'Rolar', { 'data-act': 'a5-magic-roll', disabled: !pool.length, onclick: () => choose(pool[Math.floor(Math.random() * pool.length)]) }),
              btnI('library', 'Escolher', { 'data-act': 'a5-magic-pick', disabled: !pool.length, onclick: () => App.Ficha5e.pickMagicItem({
                title: 'Escolher item mágico · ' + label, tree: () => filterMagicTree(startingEquipmentCatalog()?.tree || [], (entry) => entry.rarity === rarity && magicAllowed(entry, st)), resolve: concreteMagicItem,
              }, choose) }),
              item ? btnI('x', 'Remover', { 'data-act': 'a5-magic-remove', onclick: () => set((s) => { delete s.magicSelections[slot.key]; }) }) : null));
        }));
    });
    return sec('Equipamento mágico inicial', h('label', { class: 'check-row a5-initial-equipment-rules' }, h('input', { type: 'checkbox', checked: !st.magicOtherEditions,
      'data-f': 'a5-magic-edition-only', onchange: (event) => set((s) => { s.magicOtherEditions = !event.target.checked; }) }), 'Só da edição ' + editionName(st.edicao)), groups);
  }
  function tabEquip(pane) {
    const st = A5.st;
    const groups = equipGroups();
    if (!groups.length) put(pane, h('p', { class: 'empty' }, 'Escolha a classe e o antecedente para ver o equipamento inicial.'));
    if (!groups.length && !st.initialTrinkets && !st.initialMagic) return;
    if (!X.items) {
      put(pane, h('p', { class: 'muted' }, 'Abrindo o cadastro de itens…'));
      loadAll(true).then(() => render()).catch(() => {});
      return;
    }
    const itemTxt = (it) => it.gold ? (num(it.gold) / 100).toLocaleString('pt-BR') + ' PO' : (num(it.qty, 1) > 1 ? it.qty + '× ' : '') + (it.type ? typeLabel(it.type) + ' à escolha' : it.name);
    const itemDetails = (items) => h('div', { class: 'row wrap a5-equipment-details' }, items.map((it) => {
      const record = byId('items', it.item);
      return h('span', { class: 'row' }, itemTxt(it), record ? App.Ficha5e.itemBookButton(record) : null);
    }));
    for (const who of [...new Set(groups.map((g) => g.who))]) {
      const gs = groups.filter((g) => g.who === who);
      put(pane, sec('Equipamento de ' + who, gs.map((g) => {
        const lab = st.equip[g.key] || (g.opts[0] && g.opts[0].label);
        const o = g.opts.find((x) => x.label === lab) || g.opts[0];
        return h('div', { class: 'a5-eq' },
          g.opts.length > 1 ? h('div', { class: 'a5-equipment-options' }, g.opts.map((x) => h('div', { class: 'a5-equipment-option' }, h('button', { class: 'chip' + (x === o ? ' on' : ''), 'data-eq': g.key + '=' + x.label, 'aria-pressed': String(x === o), 'aria-label': 'Escolher pacote ' + x.label + ': ' + x.items.map(itemTxt).join(', '), onclick: () => set((s) => { s.equip[g.key] = x.label; }) }, '(' + (x.label || '·') + ')'), itemDetails(x.items)))) :
            o ? itemDetails(o.items) : null,
          o ? o.items.map((it, j) => {
            if (!it.type) return null;
            const id = st.equip[g.key + ':' + j], record = byId('items', id);
            return h('div', { class: 'row a5-equipment-choice' }, field(typeLabel(it.type), sel(id || '', [{ v: '', label: 'Escolha…' }].concat(genericItems(it.type).sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ v: r.id, label: r.name }))),
              (v) => set((s) => { s.equip[g.key + ':' + j] = v; }), { 'data-f': 'a5-eqp-' + g.key + j })), record ? App.Ficha5e.itemBookButton(record) : null);
          }) : null);
      })));
    }
    if (st.initialTrinkets) put(pane, trinketEquipment());
    if (st.initialMagic) put(pane, magicEquipment());
  }

  // ---------- Aparência (Plano 84): nome, imagem do personagem e imagem do token ----------
  function tabAparencia(pane) {
    const st = A5.st, L = A5.look || freshLook(null), cls = byId('classes', st.classId);
    const has = !!L.art, clsArt = cls && D5.artOf('classes', cls);
    const who = st.name || (A5.actor && A5.actor.name);
    const name = h('input', { class: 'a5-name-in', value: st.name, 'data-f': 'a5-name', placeholder: (A5.actor && A5.actor.name) || 'Novo personagem', maxlength: 80,
      onchange: (e) => set((s) => { s.name = e.target.value.trim(); }) });
    // Imagem do personagem: prévia como o topo da ficha; soltar um arquivo também troca
    const stage = h('div', { class: 'a5-look-art' + (has ? ' has' : ''), 'data-look': 'art', title: 'Solte uma imagem aqui' });
    if (has) {
      const bg = h('div', { class: 'a5-look-bg', style: { backgroundPosition: 'center ' + L.artY + '%' } });
      stage.append(bg);
      U.watchImage(stage, new Image(), L.artUrl, { onload: () => { bg.style.backgroundImage = 'url("' + L.artUrl + '")'; }, onerror: () => { bg.remove(); stage.append(h('div', { class: 'a5-look-empty' }, ic('image'))); } });
    }
    stage.append(h('div', { class: 'a5-look-over' }, tokenCircle(84, who),
      h('div', {}, h('b', { class: 'a5-look-name' }, who || 'Novo personagem'),
        h('small', {}, stepDetail('classe') || 'Sem classe', stepDetail('especie') ? ' · ' + stepDetail('especie') : ''))));
    if (!has) stage.append(h('div', { class: 'a5-look-empty' }, ic('image'), h('span', {}, 'Solte aqui a imagem do personagem ou clique em Escolher imagem')));
    if (L.busy === 'art') stage.append(U.loadingDots());
    stage.addEventListener('dragover', (e) => { if ([...(e.dataTransfer && e.dataTransfer.items) || []].some((x) => x.kind === 'file')) { e.preventDefault(); stage.classList.add('drop'); } });
    stage.addEventListener('dragleave', () => stage.classList.remove('drop'));
    stage.addEventListener('drop', (e) => {
      stage.classList.remove('drop');
      const f = [...((e.dataTransfer && e.dataTransfer.files) || [])].find((x) => /^image\//.test(x.type));
      if (!f) return;
      e.preventDefault();
      lookArtFile(f);
    });
    // Os mesmos textos da ficha na mesa (Configurar → Imagens)
    const tokTxt = L.imgFromArt ? 'Recortado da imagem do personagem' : L.imgStyle === 'pop' && L.img ? 'Token 3D: o personagem sai da moldura' : L.img ? (L.imgStyle === 'token' ? 'Imagem própria, inteira no mapa' : 'Imagem própria, recortada em círculo') : has ? 'Sem token' : 'Sem token: o mapa mostra a cor e a inicial';
    const sizeSel = sel(String(L.size || 1), [[0.5, 'Minúsculo (½)'], [1, '1 quadrado'], [2, '2×2'], [3, '3×3'], [4, '4×4'], [6, '6×6']].map(([v, l]) => ({ v: String(v), label: l })),
      (v) => { L.size = Number(v) || 1; }, { 'data-f': 'a5-tok-size' });
    const colorIn = h('input', { type: 'color', value: U.safeColor(L.color, '#64748b'), 'data-f': 'a5-tok-color', onchange: (e) => { L.color = e.target.value; render(true); } });
    const styleSel = sel(L.imgStyle === 'token' ? 'token' : 'portrait', { portrait: 'Retrato (círculo)', token: 'Token pronto (imagem inteira)' },
      (v) => { L.imgStyle = v === 'token' ? 'token' : null; render(true); }, { 'data-f': 'a5-img-style',
        title: 'Token pronto: a imagem já tem moldura e vai inteira, do tamanho do token (o padrão de um token enviado). Retrato: recortada em círculo, com o aro do Vésper (o padrão do token recortado da imagem do personagem).' });
    put(pane,
      h('p', { class: 'hint a5-lead' }, 'Como o personagem aparece: o nome, a imagem do topo da ficha e o token do mapa. As imagens só são guardadas quando você clica em Criar ficha.'),
      sec('Nome', field('Nome do personagem', name)),
      h('div', { class: 'a5-look' },
        h('section', { class: 'f5-sec a5-look-col' }, h('div', { class: 'f5-sec-head' }, h('h3', {}, 'Imagem do personagem')),
          stage,
          h('div', { class: 'row wrap' },
            btnI(has ? 'image' : 'upload', has ? 'Trocar imagem' : 'Escolher imagem', { class: 'btn small primary', 'data-look-act': 'art', disabled: L.busy, onclick: lookPickArt }),
            clsArt ? btnI('shield', 'Usar a ilustração da classe', { 'data-look-act': 'class-art', disabled: L.busy, title: 'A ilustração de ' + cls.name + ' vira a imagem do personagem (dá para trocar depois)', onclick: lookClassArt }) : null,
            has ? btnI('x', 'Remover', { class: 'btn small', 'data-look-act': 'art-remove', disabled: !!L.busy, onclick: lookRemoveArt }) : null),
          // Plano 78: qual altura da arte aparece no topo da ficha (igual à mesa: 0 a 60)
          has ? h('label', { class: 'a5-look-y', title: 'Qual parte da imagem aparece no topo da ficha' }, h('span', { class: 'small-text' }, 'Enquadramento'), h('span', { class: 'muted small-text' }, 'Alto'),
            h('input', { type: 'range', min: 0, max: 60, step: 1, value: L.artY, 'data-f': 'a5-art-y', 'aria-label': 'Enquadramento da imagem',
              oninput: (e) => { L.artY = Number(e.target.value); const bg = stage.querySelector('.a5-look-bg'); if (bg) bg.style.backgroundPosition = 'center ' + L.artY + '%'; } }),
            h('span', { class: 'muted small-text' }, 'Meio')) : null,
          !cls ? h('p', { class: 'hint' }, 'Escolha a classe para poder usar a ilustração dela.') : !clsArt ? h('p', { class: 'hint' }, cls.name + ' não tem ilustração.') : null),
        h('section', { class: 'f5-sec a5-look-col a5-look-tokcol' }, h('div', { class: 'f5-sec-head' }, h('h3', {}, 'Token')),
          h('div', { class: 'a5-look-tok' }, tokenCircle(150, who), h('small', { class: 'muted', 'data-look': 'tok-txt' }, tokTxt)),
          h('div', { class: 'row wrap a5-look-btns' },
            has ? btnI('crop', 'Recortar da imagem', { 'data-look-act': 'crop', disabled: L.busy, title: 'Escolha onde o círculo do token pega na imagem do personagem', onclick: lookCrop }) : null,
            btnI('upload', L.img && !L.imgFromArt && L.imgStyle !== 'pop' ? 'Trocar' : 'Enviar token', { 'data-look-act': 'tok', disabled: L.busy, title: 'Uma imagem própria para o token (ex.: token pronto com moldura)', onclick: lookPickToken }),
            App.Token3D ? btnI('layers', L.token3d ? 'Ajustar token 3D' : 'Montar token 3D', { 'data-look-act': 't3', disabled: L.busy, title: 'O personagem (PNG sem fundo) sai por cima de uma moldura', onclick: lookMake3d }) : null,
            L.img ? btnI('x', 'Remover', { 'data-look-act': 'tok-remove', disabled: !!L.busy, onclick: lookRemoveToken }) : null),
          h('div', { class: 'f5-grid2 a5-look-tokopts' },
            field('Tamanho do token', sizeSel),
            field('Cor', colorIn, { title: 'Sem imagem, o token mostra esta cor com a inicial' }),
            field('Imagem no tabuleiro', styleSel, { class: 'f5-f a5-span2' })))),
      A5.actor && (A5.actor.art || A5.actor.img) ? h('p', { class: 'hint' }, 'Se você não escolher imagens aqui, a ficha continua com as que já tem.') : null);
  }

  // ---------- Resumo (Plano 84): a ficha completa, só para leitura ----------
  function tabResumo(pane, W) {
    const st = A5.st;
    const all = Object.entries(W).filter(([k]) => k !== 'resumo');
    // O que falta fica recolhido, para a ficha aparecer logo
    const nW = all.reduce((t, [, v]) => t + v.length, 0);
    if (all.length) put(pane, h('details', { class: 'a5-warns a5-warns-sum', 'data-warns': nW }, h('summary', {}, ic('triangle-alert'), h('b', {}, (nW === 1 ? 'Ainda falta 1 escolha' : 'Ainda faltam ' + nW + ' escolhas') + ' (você pode criar mesmo assim)'), h('span', { class: 'muted small-text' }, 'ver')),
      h('div', { class: 'a5-warns-list' }, all.flatMap(([k, v]) => v.map((m) => h('div', {}, h('button', { class: 'f5-link', onclick: () => set((s) => { s.tab = k; }, false) }, (STEPS.find((x) => x[0] === k) || [0, 0, k])[2] + ': ' + m)))))));
    else put(pane, h('p', { class: 'a5-allok' }, ic('check'), 'Tudo escolhido. Esta é a ficha que você vai receber.'));
    // O equipamento inicial precisa do cadastro de itens
    if (st.mode === 'new' && !X.items) loadAll(true).then(() => { if (A5.cur && A5.st.tab === 'resumo') render(true); }).catch(() => {});
    const P = previewSheet(), d = P.d;
    if (st.mode === 'up') {
      const isNew = newNames();
      put(pane, h('div', { class: 'a5-news' }, h('b', {}, 'Novo nos níveis ' + (st.fromLevel + 1) + '–' + st.level + ':'),
        isNew.size ? [...isNew].map((n) => h('span', { class: 'chip a5-new-chip' }, n)) : h('span', { class: 'muted' }, 'PV e proficiência')));
    }
    const a = Object.assign({ id: 'a5-preview', kind: 'pc', color: (A5.look && A5.look.color) || (A5.actor && A5.actor.color) || '#6c4fe0' }, P.a, { name: st.name || (A5.actor && A5.actor.name) || 'Novo personagem' });
    const wrap = h('div', { class: 'a5-sheet', 'data-preview': 'sheet' });
    const src = artUrl(), y = A5.look && A5.look.art ? A5.look.artY : (A5.actor && A5.actor.artY != null ? Number(A5.actor.artY) : 12);
    const ctx = {
      ro: true, wide: true,
      edit: () => {},
      rerender: () => draw(),
      roll: (label) => U.toast('Na prévia os dados não rolam (' + label + ').'),
      avatar: (size) => tokenCircle(size, a.name),
      art: (el) => (src ? App.SheetArt.decorate(el, { src, y, loading: true }) : el),
    };
    const draw = () => {
      const sc = wrap.closest('.a5-pane'), top = sc ? sc.scrollTop : 0;
      wrap.replaceChildren(App.Ficha5e.render(a, ctx));
      if (st.mode === 'up') markNew(wrap);
      if (sc) sc.scrollTop = top;
    };
    draw();
    put(pane, wrap);
  }
  // Subir de nível: o que os níveis novos trazem (características, magias e talentos)
  function newNames() {
    const st = A5.st, d = previewSheet().d, b = st.base0 || {};
    return new Set(d.caract.filter((f) => num(f.level) > st.fromLevel && !(b.caract || []).some((x) => x.name === f.name && num(x.level) === num(f.level))).map((f) => f.name)
      .concat(d.magia.list.filter((x) => !((b.magia || {}).list || []).some((y) => y.ref === x.ref)).map((x) => x.name),
        d.talentos.filter((t) => !(b.talentos || []).some((y) => y.id === t.id)).map((t) => t.name)));
  }
  function markNew(root) {
    const isNew = newNames();
    for (const el of root.querySelectorAll('[data-feat], .f5-spell')) {
      const n = el.dataset.feat || (el.querySelector('[data-spell-name]') || {}).dataset?.spellName;
      if (n && isNew.has(n)) { el.classList.add('a5-isnew'); el.title = 'Novo nestes níveis'; }
    }
  }

  // Para os testes: estado e escolhas
  A5.needs = needs;
  A5.warnings = warnings;
  A5.preview = () => { previewCache = null; return previewSheet(); };
  A5.build = () => { previewCache = null; return build(A5.st.base0); };
})(window.App);
export {};
