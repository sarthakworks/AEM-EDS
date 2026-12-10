/*
 * Source labels: marks every visible UI component with the system that rendered it (EDS, AEM)
 * and where its data or images come from (AEM GraphQL, AEM session, AEM DAM, EDS media, external).
 * A development aid for the hybrid domain, loaded on EDS pages (scripts.js, delayed) and on AEM
 * pages (aem-embed.js).
 *
 * On by default on every host except Experience Workspace hosts (never shown there); hide with
 * ?sources=off, re-enable with ?sources=on (both remembered).
 * Labels are drawn in a separate overlay layer positioned from
 * the components' boxes, so the page layout is untouched and shadow-DOM embeds are covered too.
 */

const STORAGE_KEY = 'wknd-source-labels';
const KIND = {
  eds: { name: 'EDS', color: '#0b7a3e' },
  aem: { name: 'AEM', color: '#d7373f' },
  external: { name: 'External', color: '#6e40c9' },
};
// AEM components that only group others, or are labelled through their embed
const AEM_SKIP = ['container', 'eds-embed', 'separator'];
// AEM components whose panels hold other components, which are labelled individually
const AEM_PANELS = ['tabs', 'accordion', 'carousel'];

let started = false;

/** @returns {boolean} whether labels are shown for this visit */
export function sourceLabelsEnabled() {
  const { hostname, search } = window.location;
  if (hostname.endsWith('.da.live')) return false;
  try {
    const param = new URLSearchParams(search).get('sources');
    if (param === 'on' || param === 'off') localStorage.setItem(STORAGE_KEY, param);
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored === 'on';
  } catch (e) {
    // storage unavailable: fall back to the host default
  }
  return true;
}

function imageOrigin(img) {
  const src = img.currentSrc || img.src;
  if (!src) return null;
  const url = new URL(src, window.location.href);
  if (url.origin !== window.location.origin) return { kind: 'external', text: `image: ${url.hostname}` };
  if (url.pathname.startsWith('/content/dam/') || url.pathname.startsWith('/adobe/dynamicmedia/')) {
    return { kind: 'aem', text: 'image: AEM DAM' };
  }
  if (/\/media_[0-9a-f]+\./.test(url.pathname)) return { kind: 'eds', text: 'image: EDS media' };
  return null;
}

const readable = (name) => name.replace(/-/g, ' ').replace(/fragment$/, ' fragment').trim();

/** Components of an EDS-rendered page. */
function edsTargets() {
  const targets = [];
  const header = document.querySelector('header .header.block');
  if (header) targets.push({ el: header, kind: 'eds', text: 'header · /nav fragment · greeting: AEM session' });
  const footer = document.querySelector('footer .footer.block');
  if (footer) targets.push({ el: footer, kind: 'eds', text: 'footer · /footer fragment' });

  document.querySelectorAll('main > .section').forEach((section) => {
    if (section.dataset.audience) {
      targets.push({ el: section, kind: 'eds', text: `section · audience: ${section.dataset.audience} · AEM session` });
      return;
    }
    section.querySelectorAll(':scope > .default-content-wrapper').forEach((el) => {
      targets.push({ el, kind: 'eds', text: 'default content' });
    });
  });
  document.querySelectorAll('main .block[data-block-name]').forEach((el) => {
    const name = el.dataset.blockName;
    const data = name === 'adventures' ? ' · data: AEM GraphQL (Content Fragments)' : '';
    targets.push({ el, kind: 'eds', text: `${name} block${data}` });
  });
  document.querySelectorAll('main img').forEach((el) => {
    const origin = imageOrigin(el);
    if (origin) targets.push({ el, ...origin, corner: 'bottom' });
  });
  return targets;
}

/** Components of an AEM-rendered page, plus the EDS embeds it hosts. */
function aemTargets() {
  const targets = [];
  document.querySelectorAll('aem-embed').forEach((el) => {
    const type = el.getAttribute('type') || 'content';
    const greeting = type === 'header' ? ' · greeting: AEM session' : '';
    targets.push({ el, kind: 'eds', text: `${type} · ${el.getAttribute('url')} via aem-embed${greeting}` });
  });

  // every Core Component renders a root element with a cmp-<name> block class, in any container
  const roots = new Map();
  document.querySelectorAll('[class*="cmp-"]').forEach((el) => {
    const block = [...el.classList].find((c) => /^cmp-[a-z0-9-]+$/.test(c) && !c.includes('--'));
    const name = block && block.slice(4);
    if (name && !AEM_SKIP.includes(name) && !el.closest('aem-embed')) roots.set(el, name);
  });
  // parts of a composite component (a teaser's image, a list's items) are not labelled again
  const owner = (el) => {
    let parent = el.parentElement;
    while (parent && !roots.has(parent)) parent = parent.parentElement;
    return parent;
  };
  roots.forEach((name, el) => {
    const parent = owner(el);
    if (parent && !AEM_PANELS.includes(roots.get(parent))) return;
    targets.push({ el, kind: 'aem', text: readable(name) });
  });
  return targets;
}

function createLayer() {
  const style = document.createElement('style');
  style.textContent = `
    .wknd-source-layer { position: absolute; inset: 0 auto auto 0; z-index: 2147483000; pointer-events: none; }
    .wknd-source-box { position: absolute; box-sizing: border-box; border: 1px dashed var(--c); }
    .wknd-source-tag {
      position: absolute; padding: 1px 6px; background: var(--c); color: #fff; white-space: nowrap;
      font: 600 11px/16px system-ui, sans-serif; letter-spacing: 0.02em; border-radius: 4px 4px 0 0;
    }
    .wknd-source-legend {
      position: fixed; right: 12px; bottom: 12px; z-index: 2147483001; display: flex; gap: 6px;
      align-items: center; padding: 6px 8px; background: rgb(255 255 255 / 92%); border-radius: 6px;
      box-shadow: 0 2px 8px rgb(0 0 0 / 25%); font: 600 11px/16px system-ui, sans-serif; color: #202020;
    }
    .wknd-source-legend span { padding: 1px 6px; border-radius: 3px; color: #fff; }
    .wknd-source-legend button { all: unset; cursor: pointer; padding: 0 4px; font-size: 14px; }`;
  const layer = document.createElement('div');
  layer.className = 'wknd-source-layer';
  layer.setAttribute('aria-hidden', 'true');
  // outside <body> so the body observer never sees the layer's own updates
  document.documentElement.append(style, layer);
  return layer;
}

function createLegend() {
  const legend = document.createElement('div');
  legend.className = 'wknd-source-legend';
  legend.setAttribute('role', 'note');
  legend.append('Rendered by:');
  Object.values(KIND).forEach(({ name, color }) => {
    const chip = document.createElement('span');
    chip.style.background = color;
    chip.textContent = name;
    legend.append(chip);
  });
  const hide = document.createElement('button');
  hide.type = 'button';
  hide.title = 'Hide source labels (?sources=on shows them again)';
  hide.setAttribute('aria-label', hide.title);
  hide.textContent = '×';
  hide.addEventListener('click', () => {
    try { localStorage.setItem(STORAGE_KEY, 'off'); } catch (e) { /* ignore */ }
    window.location.reload();
  });
  legend.append(hide);
  document.documentElement.append(legend);
}

function render(layer, collect) {
  layer.replaceChildren();
  collect().forEach(({
    el, kind, text, corner,
  }) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 24 || rect.height < 12) return;
    const top = rect.top + window.scrollY;
    const left = rect.left + window.scrollX;
    const { name, color } = KIND[kind];

    const box = document.createElement('div');
    box.className = 'wknd-source-box';
    box.style.cssText = `--c:${color};top:${top}px;left:${left}px;width:${rect.width}px;height:${rect.height}px`;
    const tag = document.createElement('div');
    tag.className = 'wknd-source-tag';
    // above the box so the tag does not cover the component's first line; images get it inside
    let tagTop = top >= 16 ? top - 16 : top;
    if (corner === 'bottom') tagTop = top + rect.height - 16;
    tag.style.cssText = `--c:${color};left:${left}px;top:${tagTop}px`;
    tag.textContent = `${name} · ${text}`;
    layer.append(box, tag);
  });
}

/** Shows the labels when enabled for this visit; safe to call more than once. */
export default function showSourceLabels() {
  if (started || !sourceLabelsEnabled()) return;
  started = true;

  const isAemPage = !!document.querySelector('.aem-GridColumn');
  const collect = isAemPage ? aemTargets : edsTargets;
  const layer = createLayer();
  createLegend();

  let pending;
  const schedule = () => {
    clearTimeout(pending);
    pending = setTimeout(() => window.requestAnimationFrame(() => render(layer, collect)), 150);
  };
  schedule();
  // re-measure when content arrives late (blocks, embeds, images, fonts) or the viewport changes
  new MutationObserver(schedule).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-block-status'],
  });
  new ResizeObserver(schedule).observe(document.body);
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule);
  [1000, 3000].forEach((delay) => setTimeout(schedule, delay));
}
