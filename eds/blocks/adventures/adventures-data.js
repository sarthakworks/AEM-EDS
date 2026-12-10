/*
 * Pure helpers of the adventures block (no DOM), unit-tested in test/adventures.test.js.
 */

export const QUERY_ROOT = '/graphql/execute.json/wknd-shared';
export const DEFAULT_LIMIT = 6;
export const MAX_LIMIT = 24;

/**
 * Normalises the authored block configuration.
 * @param {Object} config result of readBlockConfig(), keys lower-cased
 * @returns {{activity: string, limit: number}}
 */
export function parseConfig(config = {}) {
  const activity = String(config.activity || '').trim();
  const limit = Number.parseInt(config.limit, 10);
  return {
    activity,
    limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, MAX_LIMIT) : DEFAULT_LIMIT,
  };
}

/**
 * Builds the persisted query URL. Parameters are part of the path, so every distinct
 * configuration is its own cache entry at Dispatcher and the CDN.
 * @param {{activity: string, limit: number}} options
 * @returns {string}
 */
export function queryUrl({ activity, limit }) {
  if (activity) return `${QUERY_ROOT}/adventures-by-activity;activity=${encodeURIComponent(activity)}`;
  return `${QUERY_ROOT}/adventures-all;limit=${limit}`;
}

const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/**
 * Maps a GraphQL adventure item to what a card shows; drops items without a slug or title.
 * @param {Object} item adventureList item
 * @returns {{title: string, href: string, meta: string, price: string, image: string}|null}
 */
export function toCard(item) {
  if (!item || !item.slug || !item.title) return null;
  // GraphQL system fields of AEM image references
  // eslint-disable-next-line no-underscore-dangle
  const image = item.primaryImage ? item.primaryImage._dynamicUrl || item.primaryImage._path : '';
  return {
    title: item.title,
    href: `/adventures/${encodeURIComponent(item.slug)}.html`,
    meta: [item.activity, item.tripLength].filter(Boolean).join(' · '),
    price: Number.isFinite(item.price) ? price.format(item.price) : '',
    image: image || '',
  };
}

/**
 * @param {Object} json persisted query response
 * @param {number} limit maximum number of cards
 * @returns {Array} cards
 */
export function toCards(json, limit) {
  const list = json && json.data && json.data.adventureList;
  const items = (list && list.items) || [];
  return items.map(toCard).filter(Boolean).slice(0, limit);
}
