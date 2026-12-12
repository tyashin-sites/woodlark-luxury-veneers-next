// Run: npm test  (Node's built-in runner; Node 22.18+/24 strips TS types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortNewestFirst, pageOf } from './blog-order.ts';

// The order the platform API returned on 12 Dec 2026 (tyashin-platform#172):
// three Aug/Sep posts came back above the December ones.
const API_ORDER = [
  { slug: 'hybrid-vs-porcelain', publishedAt: '2026-09-18T10:00:00.000Z' },
  { slug: 'innovative-uses', publishedAt: '2026-09-05T01:00:00.000Z' },
  { slug: 'understanding-costs', publishedAt: '2026-08-11T01:00:00.000Z' },
  { slug: 'order-at-project-scale', publishedAt: '2026-12-10T10:00:00.000Z' },
  { slug: 'choose-for-a-project', publishedAt: '2026-12-05T10:00:00.000Z' },
  { slug: 'matte-vs-glossy', publishedAt: '2026-12-01T10:00:00.000Z' },
];

test('posts come out newest publish date first', () => {
  assert.deepEqual(
    sortNewestFirst(API_ORDER).map((p) => p.slug),
    ['order-at-project-scale', 'choose-for-a-project', 'matte-vs-glossy', 'hybrid-vs-porcelain', 'innovative-uses', 'understanding-costs']
  );
});

test('a new post lands on top without any manual step', () => {
  const next = [...API_ORDER, { slug: 'brand-new', publishedAt: '2026-12-12T09:00:00.000Z' }];
  assert.equal(sortNewestFirst(next)[0].slug, 'brand-new');
});

test('the input is not mutated, bad dates go last, ties are stable by slug', () => {
  const input = [
    { slug: 'b', publishedAt: '2026-10-28T05:58:00.000Z' },
    { slug: 'broken', publishedAt: 'not a date' },
    { slug: 'a', publishedAt: '2026-10-28T05:58:00.000Z' },
  ];
  const copy = JSON.stringify(input);
  assert.deepEqual(sortNewestFirst(input).map((p) => p.slug), ['a', 'b', 'broken']);
  assert.equal(JSON.stringify(input), copy);
});

test('paging happens after sorting, across the whole blog', () => {
  const posts = Array.from({ length: 27 }, (_, i) => ({ slug: `p${i}`, publishedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }));
  const sorted = sortNewestFirst(posts);
  const one = pageOf(sorted, 1, 9);
  assert.equal(one.totalPages, 3);
  assert.equal(one.total, 27);
  assert.equal(one.items[0].slug, 'p26');
  assert.equal(pageOf(sorted, 3, 9).items.at(-1)!.slug, 'p0');
  assert.deepEqual(pageOf(sorted, 4, 9).items, []);
  assert.equal(pageOf(sorted, 0, 9).page, 1);
});
