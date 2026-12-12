// Run: npm test  (Node's built-in runner; Node 22.18+/24 strips TS types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSearchItem, searchItems } from './search-item.ts';

// Shape of a ProductView as the pages build it, with the fields that must
// never reach the browser (tyashin-platform#171).
const view = {
  slug: 'h-50',
  sku: 'H-50',
  name: 'H-50',
  image: 'https://cdn.example/h-50.jpg',
  imageAlt: 'H-50 veneer',
  shortDescription: 'Hybrid veneer H-50 · 8x4 and 10x4 ft',
  description: 'Woodlark hybrid veneer H-50 — 8x4 and 10x4 ft sheets.',
  tags: ['hybrid-veneer', '8x4'],
  features: ['Hybrid veneer H-50', '8x4 and 10x4 ft'],
  availableSizes: ['8x4', '10x4'],
  price: { amount: 3800, currency: 'INR' },
};

test('search items carry only slug, sku, name and image', () => {
  const item = toSearchItem(view);
  assert.deepEqual(Object.keys(item).sort(), ['image', 'name', 'sku', 'slug']);
  const json = JSON.stringify(item);
  for (const leak of ['price', 'amount', '3800', 'INR', 'shortDescription', 'features', 'tags', '8x4']) {
    assert.ok(!json.includes(leak), `search item leaks ${leak}: ${json}`);
  }
});

test('search matches code or name, case-insensitive, capped', () => {
  const items = ['H-1', 'H-10', 'H-11', 'H-12', 'H-13', 'H-14', 'H-50'].map((c) =>
    toSearchItem({ slug: c.toLowerCase(), sku: c, name: c, image: '' }),
  );
  assert.deepEqual(searchItems(items, 'h-5').map((i) => i.sku), ['H-50']);
  assert.equal(searchItems(items, 'h-1').length, 5);
  assert.deepEqual(searchItems(items, '   '), []);
});
