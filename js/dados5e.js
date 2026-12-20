'use strict';
import { itemVisibility } from '../src/domain/publications.mjs';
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
      for (const d of defs) {
        if (del.has(d.id)) continue;
        const r = edited[d.id] ? clone(edited[d.id]) : d;
        if (r !== d && r.img && r.img === d.img && !r.imgCredit && d.imgCredit) r.imgCredit = d.imgCredit;
        out.push(r);
      }
      for (const c of Object.values(L.custom || {})) out.push({ ...clone(c), _custom: true });
      D.lists[tab] = out;
      D.byId[tab] = new Map(out.map((r) => [r.id, r]));
      return out;
    })();
    return pending[tab];
  };
  D.get = async (tab, id) => { if (!id) return null; await D.load(tab); return D.byId[tab].get(id) || null; };
  D.srcName = (s) => App.Fontes.registry.lookup(s)?.name || D.sources[s] || App.Fontes.name(s);
  D.visible = (tab) => {
    const list = D.lists[tab] || [];
    if (tab === 'items') return itemVisibility(list, App.Fontes.allowed);
    return list.filter(App.Fontes.allowed).map((record) => tab === 'species' && record.options?.length
      ? { ...record, options: App.Fontes.speciesOptions(record) } : record);
  };
  D.editionName = (edition) => edition === '2014' ? '5e (2014)' : edition === '2024' ? '5.5e (2024)' : edition || '';
  D.editionShort = (edition) => edition === '2014' ? '5e' : edition === '2024' ? '5.5e' : edition || '';
  // Alguns registros antigos não têm edição mecânica definida. Nesses casos,
  // usamos a edição da publicação; conteúdo sem edição conhecida continua livre.
  D.recordEdition = (record) => {
    const edition = String(record?.edition || '').trim();
    if (edition) return edition;
    const publication = App.Fontes.registry.lookup(record?.source);
    return publication?.edition === '5.5e' ? '2024' : publication?.edition === '5e' ? '2014' : '';
  };
  D.matchesEdition = (record, edition) => {
    const actual = D.recordEdition(record);
    return !edition || !actual || actual === edition;
  };
  D.recordEditionName = (record) => D.editionName(D.recordEdition(record));
  // Filtro reutilizado nas listas do assistente e nos seletores da ficha.
  D.sourceControl = App.Fontes.sourceControl;

  // ---------- Plano 84: ilustrações ----------
  // Arte original de cada registro, conforme a fonte e a edição do cadastro.
  D.IMG_BASE = 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-img/main/';
  D.imgUrl = (p) => (p ? D.IMG_BASE + String(p).split('/').map(encodeURIComponent).join('/') : null);
  D.artOf = (kind, r) => r?.img ? { url: D.imgUrl(r.img), credit: r.imgCredit || '' } : null;
  // A ilustração original como arquivo para virar a imagem do personagem.
  D.artBlob = async (art) => {
    if (!art) return null;
    const r = await fetch(art.url, { mode: 'cors' });
    if (!r.ok) throw new Error('Ilustração não encontrada (' + r.status + ')');
    return r.blob();
  };
})(window.App);
