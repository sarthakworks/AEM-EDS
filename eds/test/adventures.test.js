import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LIMIT, MAX_LIMIT, parseConfig, queryUrl, toCards,
} from '../blocks/adventures/adventures-data.js';

test('configuration falls back to all adventures and a bounded limit', () => {
  assert.deepEqual(parseConfig({}), { activity: '', limit: DEFAULT_LIMIT });
  assert.deepEqual(parseConfig({ activity: ' Surfing ', limit: '3' }), { activity: 'Surfing', limit: 3 });
  assert.equal(parseConfig({ limit: '500' }).limit, MAX_LIMIT);
  assert.equal(parseConfig({ limit: 'many' }).limit, DEFAULT_LIMIT);
  assert.equal(parseConfig({ limit: '-2' }).limit, DEFAULT_LIMIT);
});

test('persisted query URLs carry their parameters in the path', () => {
  assert.equal(queryUrl({ activity: '', limit: 6 }), '/graphql/execute.json/wknd-shared/adventures-all;limit=6');
  assert.equal(
    queryUrl({ activity: 'Rock Climbing', limit: 6 }),
    '/graphql/execute.json/wknd-shared/adventures-by-activity;activity=Rock%20Climbing',
  );
});

test('cards link to AEM adventure pages and skip incomplete items', () => {
  const json = {
    data: {
      adventureList: {
        items: [
          {
            slug: 'bali-surf-camp',
            title: 'Bali Surf Camp',
            activity: 'Surfing',
            tripLength: '6 Days',
            price: 5000,
            primaryImage: { _path: '/content/dam/bali.jpeg', _dynamicUrl: null },
          },
          { slug: '', title: 'No slug' },
          { slug: 'yosemite-backpacking', title: 'Yosemite Backpacking', primaryImage: { _dynamicUrl: '/adobe/dynamicmedia/deliver/x.jpg?width=1200' } },
        ],
      },
    },
  };
  assert.deepEqual(toCards(json, 6), [
    {
      title: 'Bali Surf Camp',
      href: '/adventures/bali-surf-camp.html',
      meta: 'Surfing · 6 Days',
      price: '$5,000',
      image: '/content/dam/bali.jpeg',
    },
    {
      title: 'Yosemite Backpacking',
      href: '/adventures/yosemite-backpacking.html',
      meta: '',
      price: '',
      image: '/adobe/dynamicmedia/deliver/x.jpg?width=1200',
    },
  ]);
  assert.equal(toCards(json, 1).length, 1);
  assert.deepEqual(toCards({ errors: [{}] }, 6), []);
});
