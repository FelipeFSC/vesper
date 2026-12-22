import { formatSourceLabel, getSourceChipColors } from '../src/domain/publications.mjs';

const SELECTOR = '[data-source-chip]';
const ID = 'publication-source-tooltip';
let active = null;
let closeTimer;
let dismissedFocus = null;

function focusChip(element) {
  if (!(element instanceof Element)) return null;
  if (element.matches(SELECTOR)) return element;
  const optionId = element.getAttribute('aria-activedescendant');
  if (optionId) return document.getElementById(optionId)?.querySelector(SELECTOR) || null;
  if (element.matches('button, a[href], summary, input, [role="option"]')) {
    return element.querySelector(SELECTOR) || element.closest('label')?.querySelector(SELECTOR) || null;
  }
  return null;
}

function describedBy(element, add) {
  if (!element) return;
  const ids = (element.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== ID);
  if (add) ids.push(ID);
  if (ids.length) element.setAttribute('aria-describedby', ids.join(' '));
  else element.removeAttribute('aria-describedby');
}

export function closeSourceTooltip() {
  clearTimeout(closeTimer);
  if (!active) return;
  const { anchor, owner, tooltip, observer, intersection } = active;
  active = null;
  observer.disconnect();
  intersection.disconnect();
  describedBy(anchor, false);
  if (owner !== anchor) describedBy(owner, false);
  tooltip.remove();
  window.removeEventListener('scroll', position, true);
  window.removeEventListener('resize', position);
}

function position() {
  if (!active) return;
  const { anchor, tooltip } = active;
  if (!anchor.isConnected) { closeSourceTooltip(); return; }
  const rect = anchor.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) {
    closeSourceTooltip(); return;
  }
  const tip = tooltip.getBoundingClientRect(), gap = 8;
  const left = Math.max(gap, Math.min(rect.left, window.innerWidth - tip.width - gap));
  const below = rect.bottom + gap;
  const top = Math.max(gap, Math.min(below + tip.height <= window.innerHeight - gap ? below : rect.top - tip.height - gap, window.innerHeight - tip.height - gap));
  Object.assign(tooltip.style, { left: `${left}px`, top: `${top}px` });
}

function show(anchor, owner = anchor) {
  if (!anchor?.isConnected) return;
  clearTimeout(closeTimer);
  if (active?.anchor === anchor && active.owner === owner) { position(); return; }
  closeSourceTooltip();
  const tooltip = document.createElement('span');
  tooltip.className = 'source-tooltip';
  tooltip.id = ID;
  tooltip.setAttribute('role', 'tooltip');
  tooltip.textContent = anchor.dataset.sourceTitle;
  const observer = new MutationObserver(() => {
    if (active?.anchor === anchor && (!anchor.isConnected || !owner.isConnected)) closeSourceTooltip();
  });
  const intersection = new IntersectionObserver(([entry]) => {
    if (active?.anchor === anchor && !entry.isIntersecting) closeSourceTooltip();
  });
  active = { anchor, owner, tooltip, observer, intersection };
  document.body.append(tooltip);
  observer.observe(document.body, { childList: true, subtree: true });
  intersection.observe(anchor);
  describedBy(anchor, true);
  if (owner !== anchor) describedBy(owner, true);
  position();
  if (!active) return;
  window.addEventListener('scroll', position, true);
  window.addEventListener('resize', position);
}

function leave() {
  if (active && focusChip(document.activeElement) === active.anchor) return;
  clearTimeout(closeTimer);
  closeTimer = setTimeout(closeSourceTooltip, 150);
}

// Delegação mantém o mesmo comportamento nas interfaces DOM e Svelte,
// inclusive nas linhas criadas e descartadas pela lista virtualizada.
document.addEventListener('pointerover', (event) => {
  if (!(event.target instanceof Element)) return;
  if (active?.tooltip.contains(event.target)) { clearTimeout(closeTimer); return; }
  const chip = event.target.closest(SELECTOR);
  if (chip && !chip.contains(event.relatedTarget)) show(chip);
});
document.addEventListener('pointerout', (event) => {
  if (!active || !(event.target instanceof Element)) return;
  const { anchor, tooltip } = active;
  if ((anchor.contains(event.target) || tooltip.contains(event.target)) &&
      !anchor.contains(event.relatedTarget) && !tooltip.contains(event.relatedTarget)) leave();
});
export function focusSourceChip(element) {
  if (document.activeElement !== element || dismissedFocus === element) return;
  const chip = focusChip(element);
  if (chip) show(chip, element);
  else if (active?.owner === element) closeSourceTooltip();
}
document.addEventListener('focusin', (event) => focusSourceChip(event.target));
document.addEventListener('focusout', (event) => {
  if (dismissedFocus === event.target) dismissedFocus = null;
  if (active && (event.target === active.owner || focusChip(event.target) === active.anchor)) closeSourceTooltip();
});
document.addEventListener('pointerdown', (event) => {
  if (active && !active.anchor.contains(event.target) && !active.tooltip.contains(event.target)) {
    dismissedFocus = document.activeElement;
    closeSourceTooltip();
  }
}, true);
document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest(SELECTOR)) {
    dismissedFocus = document.activeElement;
    closeSourceTooltip();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(event.key)) dismissedFocus = null;
    return;
  }
  if (focusChip(document.activeElement)) dismissedFocus = document.activeElement;
  if (!active) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  closeSourceTooltip();
}, true);

export function createSourceChip(source, registry, { nested = false, detail = false } = {}) {
  const code = registry.canonical(source);
  if (!code || code === 'CUSTOM') return null;
  const publication = registry.lookup(source);
  const label = formatSourceLabel(publication?.source || source);
  const title = 'Fonte: ' + (publication?.name || label);
  const element = document.createElement('span');
  element.className = 'source-chip' + (detail ? ' source-chip-detail' : '');
  element.dataset.sourceChip = code;
  element.dataset.sourceTitle = title;
  element.textContent = label;
  element.setAttribute('aria-label', title);
  Object.assign(element.style, getSourceChipColors(code));
  if (!nested) element.tabIndex = 0;
  return element;
}
