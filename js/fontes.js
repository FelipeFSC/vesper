import publications from '../data/cadastros/sources.json';
import { createPublicationRegistry, formatSourceLabel } from '../src/domain/publications.mjs';
import { createSourceChip } from './source-chip.js';

const App = window.App;
const { U } = App;
const h = U.h;
const registry = createPublicationRegistry(publications);
const KEY = 'vesper-fontes-de-conteudo';
const tutorial = new URLSearchParams(location.search).has('tutorial');
const listeners = new Set();

function readSelection() {
  if (!tutorial) {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(saved)) return registry.normalizeSelection(saved);
    } catch { /* preferência indisponível */ }
  }
  return registry.definitions.map((entry) => entry.source);
}

let selection = readSelection();
let enabled = new Set(selection.map(registry.canonical));
function apply(sources) {
  selection = registry.normalizeSelection(sources);
  enabled = new Set(selection.map(registry.canonical));
  for (const fn of listeners) fn();
}
function setSelection(sources) {
  const next = registry.normalizeSelection(sources);
  if (!tutorial) {
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { U.toast('Não foi possível salvar as fontes. A seleção vale nesta página.', 'error'); }
  }
  apply(next);
}
window.addEventListener('storage', (event) => { if (!tutorial && (event.key === KEY || event.key === null)) apply(readSelection()); });

const isEnabled = (source) => !source || registry.canonical(source) === 'CUSTOM' || enabled.has(registry.canonical(source));
const allowed = (record) => !!record && (record._custom || isEnabled(record.source));
const speciesOptions = (record) => (record.options || []).filter((option) => !option.source || isEnabled(option.source));
const name = (source) => registry.lookup(source)?.name || (registry.canonical(source) === 'CUSTOM' ? 'Criado por você' : source || '');
const label = (source) => formatSourceLabel(registry.lookup(source)?.source || source);
const chip = (source, options) => createSourceChip(source, registry, options);

// A lista Svelte usa exatamente o mesmo elemento das demais interfaces.
export function mountSourceChip(element, source) {
  const render = (value) => {
    const child = chip(value, { nested: true });
    element.replaceChildren(...(child ? [child] : []));
  };
  render(source);
  return { update: render };
}
const speciesOptionLabel = (record, option) => (record.options || []).filter((entry) => entry.name === option.name).length > 1
  ? option.name + ' (' + label(option.source) + ')' : option.name;
const speciesOption = (record, value) => (record?.options || []).find((option) => speciesOptionLabel(record, option) === value) ||
  (record?.options || []).find((option) => option.name === value);
const clearDisabled = (sources) => {
  if (typeof sources === 'string') return sources && isEnabled(sources) ? [registry.canonical(sources)] : null;
  if (!Array.isArray(sources)) return sources;
  const remaining = sources.filter(isEnabled);
  return sources.length && !remaining.length ? null : remaining;
};

function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function sourceChoice(source, attrs) {
  return h('label', { class: 'source-choice' },
    h('input', { type: 'checkbox', 'aria-label': 'Fonte: ' + name(source), ...attrs }),
    h('span', { class: 'source-choice-name' }, name(source)),
    chip(source, { nested: true }));
}

function sourceControl(rows, initial, onChange, opts = {}) {
  let selected = Array.isArray(initial) ? new Set(initial.map(registry.canonical)) : initial ? new Set([registry.canonical(initial)]) : null;
  const wrap = h('div', { class: 'f5-source-filter' });
  const button = h('button', { type: 'button', class: 'btn small', 'aria-label': 'Filtrar por fonte', 'aria-expanded': 'false' });
  const menu = h('div', { class: 'f5-source-menu', hidden: true });
  const updateLabel = () => { button.textContent = selected === null ? 'Fonte' : 'Fonte (' + selected.size + ')'; };
  function refresh() {
    const scroll = menu.scrollTop;
    if (selected !== null) {
      const remaining = clearDisabled([...selected]);
      selected = remaining === null ? null : new Set(remaining);
      updateLabel();
    }
    const focused = document.activeElement?.dataset?.sourceFilter;
    const available = new Map();
    for (const row of rows()) if (row.source) available.set(registry.canonical(row.source), row.source);
    const all = [...available.keys()];
    const groups = registry.groups([...available.values()]);
    const choice = (source) => {
      const code = registry.canonical(source);
      return sourceChoice(source, { checked: selected === null || selected.has(code), 'data-source-filter': code, onchange: (event) => {
        if (selected === null) selected = new Set(all);
        if (event.currentTarget.checked) selected.add(code); else selected.delete(code);
        if (all.every((key) => selected.has(key)) && selected.size === all.length) selected = null;
        updateLabel(); refresh(); onChange(selected === null ? null : [...selected]);
      } });
    };
    menu.replaceChildren(h('button', { type: 'button', class: 'f5-source-reset', onclick: () => { selected = null; updateLabel(); refresh(); onChange(null); } }, 'Todos os livros'));
    menu.append(h('button', { type: 'button', class: 'f5-source-reset source-clear', onclick: () => { selected = new Set(); updateLabel(); refresh(); onChange([]); } }, 'Limpar seleção'));
    if (opts.top) menu.append(opts.top());
    for (const edition of groups) {
      menu.append(h('div', { class: 'f5-source-group-title' }, edition.label));
      for (const group of edition.groups) menu.append(h('div', { class: 'source-subgroup' }, group.title),
        h('div', { class: 'source-filter-chips' }, group.sources.map((entry) => choice(entry.source))));
    }
    const other = [...available.values()].filter((source) => !registry.all.has(registry.canonical(source)));
    if (other.length) menu.append(h('div', { class: 'f5-source-group-title' }, 'Outras fontes'), h('div', { class: 'source-filter-chips' }, other.map(choice)));
    if (!all.length) menu.append(h('p', { class: 'muted' }, 'Nenhum livro disponível.'));
    menu.scrollTop = scroll;
    if (focused) menu.querySelector(`[data-source-filter="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  button.onclick = () => { menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) refresh(); };
  wrap.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape' && !menu.hidden) { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); button.focus(); }
  });
  updateLabel(); wrap.append(button, menu);
  return { element: wrap, matches: (record) => selected === null || selected.has(registry.canonical(record.source)), refresh };
}

function open() {
  if (document.querySelector('.source-settings-back')) return;
  const previous = document.activeElement;
  const body = h('div', { class: 'win-body source-settings-body' });
  const close = () => { off(); back.remove(); previous?.focus(); };
  const box = h('div', { class: 'modal source-settings', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'source-settings-title' },
    h('div', { class: 'win-head' }, h('span', { class: 'win-title', id: 'source-settings-title' }, 'Fontes de Conteúdo'),
      h('button', { class: 'icon-btn', title: 'Fechar', 'aria-label': 'Fechar', onclick: close }, h('span', { html: App.Icons.svg('x') }))),
    body, h('div', { class: 'modal-foot source-settings-foot' }, h('button', { class: 'btn primary', onclick: close }, 'Concluir')));
  const back = h('div', { class: 'modal-back source-settings-back' }, box);
  function render() {
    const scroll = body.scrollTop, focused = document.activeElement?.dataset?.sourceAction;
    body.replaceChildren(h('p', { class: 'hint' }, 'Escolha quais publicações aparecem na Biblioteca, no assistente de personagem, nas fichas e no bestiário. As escolhas são salvas neste navegador.'));
    for (const edition of registry.groups()) {
      const codes = edition.groups.flatMap((group) => group.sources.map((entry) => entry.source));
      const count = codes.filter(isEnabled).length;
      const toggleEdition = (on) => setSelection(on ? selection.concat(codes) : selection.filter((source) => !codes.includes(source)));
      const section = h('section', { class: 'source-edition' }, h('div', { class: 'source-edition-head' },
        h('h3', {}, edition.label), h('span', { class: 'source-count' }, count + ' / ' + codes.length),
        h('button', { class: 'btn small', 'data-source-action': edition.edition + '-all', onclick: () => toggleEdition(true) }, 'Selecionar todas'),
        h('button', { class: 'btn small', 'data-source-action': edition.edition + '-none', onclick: () => toggleEdition(false) }, 'Limpar')));
      for (const group of edition.groups) section.append(h('div', { class: 'source-settings-group' },
        h('h4', {}, group.title), h('div', { class: 'source-chips' }, group.sources.map((entry) => sourceChoice(entry.source, {
          checked: isEnabled(entry.source), 'data-source-action': entry.source,
          onchange: (event) => setSelection(event.currentTarget.checked ? selection.concat(entry.source) : selection.filter((source) => source !== entry.source)),
        })))));
      body.append(section);
    }
    body.scrollTop = scroll;
    if (focused) body.querySelector(`[data-source-action="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  const off = subscribe(render);
  back.addEventListener('pointerdown', (event) => { if (event.target === back) close(); });
  back.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.stopPropagation(); close(); }
    if (event.key === 'Tab') {
      const controls = [...box.querySelectorAll('button:not([disabled]), input:not([disabled])')];
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    }
  });
  document.body.append(back); render(); box.querySelector('button').focus();
}

App.Fontes = { registry, name, label, chip, isEnabled, allowed, speciesOptions, speciesOptionLabel, speciesOption, clearDisabled, sourceControl, subscribe, open,
  selection: () => [...selection], setSelection };
