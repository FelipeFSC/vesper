'use strict';

(function (App) {
  const { h } = App.U;
  const Units = App.Units;
  const tooltipId = 'description-measurement-tooltip';
  let active = null;

  function closeTooltip() {
    if (!active) return;
    const { anchor, tooltip, observer, intersection } = active;
    active = null;
    anchor.removeAttribute('aria-describedby');
    tooltip.remove();
    observer.disconnect();
    intersection.disconnect();
    window.removeEventListener('scroll', positionTooltip, true);
    window.removeEventListener('resize', positionTooltip);
  }

  function positionTooltip() {
    if (!active) return;
    const { anchor, tooltip } = active;
    const rect = anchor.getBoundingClientRect();
    if (!anchor.isConnected || !rect.width || rect.bottom < 0 || rect.top > innerHeight) { closeTooltip(); return; }
    const gap = 8;
    const top = rect.bottom + gap + tooltip.offsetHeight <= innerHeight - gap ? rect.bottom + gap : rect.top - gap - tooltip.offsetHeight;
    tooltip.style.top = Math.max(gap, Math.min(top, innerHeight - tooltip.offsetHeight - gap)) + 'px';
    tooltip.style.left = Math.max(gap, Math.min(rect.left, innerWidth - tooltip.offsetWidth - gap)) + 'px';
  }

  function showTooltip(anchor, measurement) {
    if (active?.anchor === anchor) return;
    closeTooltip();
    const squares = Units.descriptionSquares(measurement);
    const tooltip = h('span', { id: tooltipId, class: 'source-tooltip description-measurement-tooltip', role: 'tooltip' },
      h('span', {}, 'Imperial: ' + Units.descriptionValue(measurement, 'imperial', false)),
      h('span', {}, 'Métrico: ' + Units.descriptionValue(measurement, 'metric', false)),
      squares ? h('span', {}, 'Quadrados do Grid: (' + squares + ')') : null);
    document.body.append(tooltip);
    const observer = new MutationObserver(() => { if (!anchor.isConnected) closeTooltip(); });
    const intersection = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && active?.anchor === anchor) closeTooltip(); });
    active = { anchor, tooltip, observer, intersection };
    observer.observe(document.body, { childList: true, subtree: true });
    intersection.observe(anchor);
    anchor.setAttribute('aria-describedby', tooltipId);
    positionTooltip();
    window.addEventListener('scroll', positionTooltip, true);
    window.addEventListener('resize', positionTooltip);
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeTooltip();
  }, true);
  document.addEventListener('pointerdown', (event) => {
    if (active && !active.anchor.contains(event.target)) closeTooltip();
  }, true);

  const systemFor = (unit, options) => options.system || Units.descriptionSystem(unit);
  function measure(measurement, options) {
    const squares = Units.descriptionSquares(measurement);
    const original = options.original && measurement.original;
    const value = original ? original + (squares ? ' (' + squares + ')' : '') : Units.descriptionValue(measurement, systemFor(measurement.unit, options));
    const anchor = h('button', { type: 'button', class: 'description-measurement',
      onpointerenter: () => showTooltip(anchor, measurement),
      onpointerleave: () => { if (active?.anchor === anchor && document.activeElement !== anchor) closeTooltip(); },
      onfocus: () => showTooltip(anchor, measurement),
      onblur: () => { if (active?.anchor === anchor) closeTooltip(); },
      onclick: (event) => { event.stopPropagation(); showTooltip(anchor, measurement); },
    }, value);
    return anchor;
  }

  function inline(text, options = {}, context = text) {
    const source = String(text ?? '');
    const plain = options.inline || ((value) => value);
    return Units.descriptionTokens(source, context).map((part) => typeof part === 'string' ? plain(part) : measure(part, options));
  }

  function paragraphContent(text, options = {}) {
    const source = String(text ?? '');
    // Os importadores do Vésper também usam "Nome. texto" nas entradas nomeadas.
    const colon = source.match(/^([^:\n.!?]{1,80}:)(?=\s|$)/)?.[1];
    const dot = source.match(/^([A-Z0-9À-ÖØ-Þ][^.!?\n:]{0,47}\.) /)?.[1];
    const words = dot?.slice(0, -1).split(/\s+/) || [];
    const named = words.length <= 6 && words.every((word) => /^[\p{Lu}\d]/u.test(word) || /^(of|the|a|an|in|on|with|to|from|and|or|for|de|da|do|das|dos|e|ou|em|para|com)$/i.test(word));
    const label = colon || (named ? dot : null);
    return label ? [h('strong', {}, inline(label, options, source)), inline(source.slice(label.length), options, source)] : inline(source, options);
  }

  const paragraph = (text, options) => h('p', {}, paragraphContent(text, options));
  const isData = (value) => /^(?:d\d+|\d+d\d+(?:\s*[+−-]\s*\d+)?|[\d\s.,%+−–—/⁄-]+)$/i.test(String(value).trim());
  function table(caption, columns, rows, options = {}) {
    const headings = columns.map(Units.descriptionHeading);
    const cell = (tag, value, index, context) => {
      if (value instanceof Node) return h(tag, {}, value);
      const source = String(value ?? '');
      const heading = headings[index];
      const inherited = tag === 'td' && Units.descriptionCell(source, heading);
      const attrs = { class: isData(source) || inherited ? 'description-data' : null, scope: tag === 'th' ? 'col' : null };
      if (tag === 'th' && heading) return h(tag, attrs, options.original ? source : heading.prefix + Units.descriptionUnitLabel(heading.unit, systemFor(heading.unit, options)) + heading.suffix);
      return h(tag, attrs, inherited ? measure(inherited, options) : inline(source, options, context));
    };
    const body = rows.map((row) => {
      const context = row.map((part) => part instanceof Node ? part.textContent : part).join(' ');
      return h('tr', {}, row.map((value, i) => cell('td', value, i, context)));
    });
    return h('div', { class: 'description-table cd-table' }, h('table', {},
      caption ? h('caption', {}, inline(caption, options)) : null,
      columns.length ? h('thead', {}, h('tr', {}, columns.map((value, i) => cell('th', value, i, value)))) : null,
      h('tbody', {}, body)));
  }

  const tableRow = (line) => /^\s*\|.*\|\s*$/.test(line);
  const listItem = (line) => /^\s*•\s+/.test(line);
  const rowCells = (line) => line.trim().slice(1, -1).split('|').map((value) => value.trim());
  function render(text, options = {}) {
    const box = h('div', { class: 'description-text ' + (options.className || '') });
    for (const block of String(text ?? '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/)) {
      const lines = block.split('\n');
      let index = 0;
      while (index < lines.length) {
        const line = lines[index];
        if (!line.trim()) { index++; continue; }
        const hasCaption = /:\s*$/.test(line) && tableRow(lines[index + 1] || '');
        if (tableRow(line) || hasCaption) {
          const caption = hasCaption ? lines[index++].trim().replace(/:$/, '') : '';
          const columns = rowCells(lines[index++]);
          const rows = [];
          while (index < lines.length && tableRow(lines[index])) rows.push(rowCells(lines[index++]));
          box.append(table(caption, columns, rows, options));
        } else if (listItem(line)) {
          const items = [];
          while (index < lines.length && listItem(lines[index])) items.push(h('li', {}, paragraphContent(lines[index++].replace(/^\s*•\s+/, ''), options)));
          box.append(h('ul', {}, items));
        } else {
          const content = [lines[index++]];
          while (index < lines.length && !tableRow(lines[index]) && !listItem(lines[index]) && !(/:\s*$/.test(lines[index]) && tableRow(lines[index + 1] || ''))) content.push(lines[index++]);
          box.append(paragraph(content.join('\n').trim(), options));
        }
      }
    }
    return box;
  }

  App.Descricao = { render, paragraphContent, paragraph, inline, table, closeTooltip };
})(window.App);
