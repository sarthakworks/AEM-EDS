/*
 * Adventures: cards for WKND adventures, read from AEM Content Fragments through a GraphQL
 * persisted query on AEM Publish (same domain, route "aem-platform" in the route contract).
 *
 * | Adventures        |
 * | Activity | Surfing |   optional, otherwise all adventures
 * | Limit    | 6       |   optional, 1-24
 *
 * The data is the same for every visitor: it is requested without cookies so Dispatcher and the
 * CDN can serve it from cache. Cards link to the adventure pages owned by AEM (/adventures/*).
 */
import { readBlockConfig } from '../../scripts/aem.js';
import { parseConfig, queryUrl, toCards } from './adventures-data.js';

function placeholder() {
  const li = document.createElement('li');
  li.className = 'adventures-card adventures-placeholder';
  li.setAttribute('aria-hidden', 'true');
  return li;
}

function renderCard(card) {
  const li = document.createElement('li');
  li.className = 'adventures-card';
  const link = document.createElement('a');
  link.href = card.href;

  const media = document.createElement('div');
  media.className = 'adventures-card-image';
  if (card.image) {
    const img = document.createElement('img');
    img.src = card.image;
    img.alt = '';
    img.loading = 'lazy';
    img.width = 750;
    img.height = 500;
    media.append(img);
  }

  const body = document.createElement('div');
  body.className = 'adventures-card-body';
  if (card.meta) {
    const meta = document.createElement('p');
    meta.className = 'adventures-card-meta';
    meta.textContent = card.meta;
    body.append(meta);
  }
  const title = document.createElement('h3');
  title.textContent = card.title;
  body.append(title);
  if (card.price) {
    const priceEl = document.createElement('p');
    priceEl.className = 'adventures-card-price';
    priceEl.textContent = `From ${card.price}`;
    body.append(priceEl);
  }

  link.append(media, body);
  li.append(link);
  return li;
}

function renderFallback(list) {
  const li = document.createElement('li');
  li.className = 'adventures-fallback';
  const link = document.createElement('a');
  link.href = '/adventures.html';
  link.textContent = 'Browse all adventures';
  li.append(link);
  list.replaceChildren(li);
}

async function load(list, options) {
  try {
    const resp = await fetch(queryUrl(options), { credentials: 'omit' });
    if (!resp.ok) throw new Error(`${resp.status}`);
    const cards = toCards(await resp.json(), options.limit);
    if (!cards.length) throw new Error('no adventures');
    list.replaceChildren(...cards.map(renderCard));
  } catch (e) {
    renderFallback(list);
  }
}

export default function decorate(block) {
  const options = parseConfig(readBlockConfig(block));

  // the authored configuration rows stay in place (editable in layout view) but are not shown
  [...block.children].forEach((row) => row.classList.add('adventures-config'));
  block.querySelector(':scope > ul.adventures-list')?.remove();

  const list = document.createElement('ul');
  list.className = 'adventures-list';
  list.setAttribute('aria-live', 'polite');
  list.append(...Array.from({ length: Math.min(options.limit, 3) }, placeholder));
  block.append(list);

  // fetch when the block approaches the viewport, never while the section is loading
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    if (block.isConnected) load(list, options);
  }, { rootMargin: '300px' });
  observer.observe(block);
}
