'use strict';
/*
 * Leitura dos cadastros (Planos 42–50) para a ficha de D&D 5e (Plano 51), sem desenhar a página de cadastros.
 * - Padrões: data/cadastros/<cadastro>.json (ou o .js de mesmo nome, quando a página abre direto do arquivo).
 * - Mudanças locais: IndexedDB 'mesarpg', chave 'cadastros' = { <cadastro>: { custom, edited, deleted } } (as mesmas regras de cadastros.js).
 * Cada cadastro só carrega quando a ficha precisa dele (os itens têm 4 MB).
 * A ficha guarda uma cópia do que usa (dado de vida, espaços, dados da arma…), então funciona sem os cadastros abertos.
 */
(function (App) {
  const D = { lists: {}, byId: {}, sources: {} };
  App.Dados5e = D;

  const clone = (o) => JSON.parse(JSON.stringify(o));
  function script(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('não achei ' + src)); document.head.append(s); });
  }
  let localP = null;
  function local() {
    // Se o banco não responder (já aconteceu no Edge sem tela), segue só com os padrões
    if (!localP) localP = new Promise((res) => {
      setTimeout(() => res({}), 3000);
      try {
        const r = indexedDB.open('mesarpg', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => {
          try {
            const q = r.result.transaction('kv', 'readonly').objectStore('kv').get('cadastros');
            q.onsuccess = () => res(q.result || {});
            q.onerror = () => res({});
          } catch { res({}); }
        };
        r.onerror = () => res({});
      } catch { res({}); }
    });
    return localP;
  }
  async function defaults(tab) {
    let data = null;
    try { const r = await fetch('data/cadastros/' + tab + '.json', { cache: 'no-cache' }); if (r.ok) data = await r.json(); } catch { /* sem servidor: usa o .js */ }
    if (!data) {
      try { await script('data/cadastros/' + tab + '.js'); data = (window.VesperCadastros || {})[tab] || null; } catch { data = null; }
    }
    if (!data) return [];
    Object.assign(D.sources, data.sources || {});
    return data[tab] || [];
  }
  const pending = {};
  // Lista de um cadastro: padrões (menos os apagados, trocados pelos editados) + os criados neste navegador
  D.load = function (tab) {
    if (D.lists[tab]) return Promise.resolve(D.lists[tab]);
    if (!pending[tab]) pending[tab] = (async () => {
      const [defs, loc] = await Promise.all([defaults(tab), local()]);
      const L = loc[tab] || {}, del = new Set(L.deleted || []), edited = L.edited || {};
      const out = [];
      for (const d of defs) { if (del.has(d.id)) continue; out.push(edited[d.id] ? clone(edited[d.id]) : d); }
      for (const c of Object.values(L.custom || {})) out.push(clone(c));
      D.lists[tab] = out;
      D.byId[tab] = new Map(out.map((r) => [r.id, r]));
      return out;
    })();
    return pending[tab];
  };
  D.get = async (tab, id) => { if (!id) return null; await D.load(tab); return D.byId[tab].get(id) || null; };
  D.srcName = (s) => D.sources[s] || s || '';
  D.editionName = (edition) => edition === '2014' ? '5e (2014)' : edition === '2024' ? '5.5e (2024)' : edition || '';
  D.editionShort = (edition) => edition === '2014' ? '5e' : edition === '2024' ? '5.5e' : edition || '';
  // Filtro reutilizado nas listas do assistente e nos seletores da ficha.
  D.sourceControl = (rows, initial, onChange, opts = {}) => {
    let selected = Array.isArray(initial) ? new Set(initial) : null;
    const wrap = document.createElement('div'); wrap.className = 'f5-source-filter';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn small';
    button.setAttribute('aria-label', 'Filtrar por fonte'); button.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div'); menu.className = 'f5-source-menu'; menu.hidden = true;
    const groups = () => {
      const out = { 2014: new Set(), 2024: new Set(), other: new Set() };
      for (const row of rows()) if (row.source) (out[row.edition] || out.other).add(row.source);
      return out;
    };
    const label = () => { button.textContent = selected === null ? 'Fonte' : 'Fonte (' + selected.size + ')'; };
    const refresh = () => {
      menu.replaceChildren();
      const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'f5-source-reset'; reset.textContent = 'Todos os livros';
      reset.onclick = () => { selected = null; label(); refresh(); onChange(null); };
      menu.append(reset);
      if (opts.top) menu.append(opts.top());
      const grouped = groups();
      const all = [...new Set(Object.values(grouped).flatMap((sources) => [...sources]))];
      for (const [edition, title] of [['2014', D.editionName('2014')], ['2024', D.editionName('2024')], ['other', 'Sem edição']]) {
        const sources = [...grouped[edition]].sort((a, b) => D.srcName(a).localeCompare(D.srcName(b)));
        if (!sources.length) continue;
        const heading = document.createElement('div'); heading.className = 'f5-source-group-title'; heading.textContent = title; menu.append(heading);
        for (const source of sources) {
          const row = document.createElement('label'); row.className = 'check-row';
          const input = document.createElement('input'); input.type = 'checkbox'; input.checked = selected === null || selected.has(source);
          input.onchange = () => {
            if (selected === null) selected = new Set(all);
            if (input.checked) selected.add(source); else selected.delete(source);
            if (selected.size === all.length) selected = null;
            label(); refresh(); onChange(selected === null ? null : [...selected]);
          };
          row.append(input, document.createTextNode(D.srcName(source))); menu.append(row);
        }
      }
      if (!all.length) menu.append(document.createTextNode('Nenhum livro disponível.'));
    };
    button.onclick = () => { menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) refresh(); };
    label(); wrap.append(button, menu);
    return { element: wrap, matches: (r) => selected === null || selected.has(r.source), refresh };
  };

  // ---------- Plano 84: ilustrações ----------
  // As 12 classes básicas: imagens/ClassesDefault.png (folha 4×3, funciona sem internet). Coluna e linha de cada uma.
  D.CLASS_SHEET = 'imagens/ClassesDefault.png';
  const TILES = { fighter: [0, 0], wizard: [1, 0], rogue: [2, 0], barbarian: [3, 0], cleric: [0, 1], paladin: [1, 1], ranger: [2, 1], druid: [3, 1], bard: [0, 2], monk: [1, 2], warlock: [2, 2], sorcerer: [3, 2] };
  // O resto: o campo img dos cadastros (caminho no repositório de imagens do 5etools; precisa de internet, como o bestiário)
  D.IMG_BASE = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/';
  D.imgUrl = (p) => (p ? D.IMG_BASE + String(p).split('/').map(encodeURIComponent).join('/') : null);
  // r = registro de classe, subclasse, espécie ou antecedente → { tile: [col, lin] } | { url } | null
  D.artOf = (kind, r) => {
    if (!r) return null;
    if (kind === 'classes') { const t = TILES[String(r.name || '').toLowerCase()]; if (t) return { tile: t }; }
    return r.img ? { url: D.imgUrl(r.img) } : null;
  };
  // Estilo CSS para mostrar uma ilustração da folha (o elemento recorta a célula)
  D.tileStyle = (t) => ({ backgroundImage: 'url("' + D.CLASS_SHEET + '")', backgroundSize: '400% 300%', backgroundPosition: (t[0] * 100 / 3) + '% ' + (t[1] * 50) + '%' });
  // A ilustração como arquivo (para virar a imagem do personagem): recorta a célula da folha ou baixa a do 5etools
  D.artBlob = async (art) => {
    if (!art) return null;
    if (art.tile) {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não achei a ilustração da classe')); i.src = D.CLASS_SHEET; });
      const w = im.naturalWidth / 4, hh = im.naturalHeight / 3;
      const cv = document.createElement('canvas');
      cv.width = Math.round(w); cv.height = Math.round(hh);
      cv.getContext('2d').drawImage(im, art.tile[0] * w, art.tile[1] * hh, w, hh, 0, 0, cv.width, cv.height);
      return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Não foi possível ler a ilustração'))), 'image/webp', 0.9));
    }
    const r = await fetch(art.url, { mode: 'cors' });
    if (!r.ok) throw new Error('Ilustração não encontrada (' + r.status + ')');
    return r.blob();
  };
})(window.App);
