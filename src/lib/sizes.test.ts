// Run: npm test  (Node's built-in runner; Node 22.18+/24 strips TS types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableSizes, describeSizes, eightByFourOnlyList, normaliseCode, EIGHT_BY_FOUR_ONLY } from './sizes.ts';

const EIGHT_ONLY = ['H-19', 'H-28', 'H-41', 'H-45', 'H-49', 'H-55', 'H-57', 'H-62', 'H-63', 'H-82'];

test('the ten designs on the 01.12.2026 price list are 8x4 only', () => {
  assert.deepEqual([...EIGHT_BY_FOUR_ONLY], EIGHT_ONLY);
  for (const c of EIGHT_ONLY) assert.deepEqual(availableSizes(c), ['8x4'], c);
});

test('every other design on the site gets both sizes', () => {
  const site = [1, 2, 3, 4, 5, 6, 7, 9, ...Array.from({ length: 75 }, (_, i) => i + 13)].map((n) => `H-${n}`);
  const both = site.filter((c) => !EIGHT_ONLY.includes(c));
  assert.equal(both.length, 73);
  for (const c of both) assert.deepEqual(availableSizes(c), ['8x4', '10x4'], c);
});

test('code formats from the price list and the site all match', () => {
  for (const c of ['H 19', 'h-19', 'H-019', 'H19', ' H – 19 ']) assert.deepEqual(availableSizes(c), ['8x4'], c);
  assert.equal(normaliseCode('H-35a'), 'H-35A');
  assert.equal(normaliseCode('Walnut'), null);
  assert.deepEqual(availableSizes(undefined), ['8x4', '10x4']);
  assert.deepEqual(availableSizes('Walnut'), ['8x4', '10x4']);
});

test('prose helpers', () => {
  assert.equal(describeSizes(['8x4']), '8x4 ft only');
  assert.equal(describeSizes(['8x4', '10x4']), '8x4 ft and 10x4 ft');
  assert.equal(eightByFourOnlyList(), 'H-19, H-28, H-41, H-45, H-49, H-55, H-57, H-62, H-63 and H-82');
});
