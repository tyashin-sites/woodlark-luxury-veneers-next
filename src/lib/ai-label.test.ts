// Run: npm test  (Node's built-in runner; Node 22.18+/24 strips TS types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiImageProps, aiAltText, isAiImageUrl, markAiImagesInHtml } from './ai-label.ts';

const BASE = 'https://website-api.tyashin.com/api/v1/public/media/ai-images/6a1c9aa66933b758bf066427';
const OLD = `${BASE}/1792976131963-d5be4c72.png`; // labelled by the platform already
const NEW = `${BASE}/1796896945639-c55b74fa-i.webp`; // "-i": platform leaves the tag off
const PRODUCT = 'https://website-api.tyashin.com/api/v1/public/media/ecommerce/6a1c9aa66933b758bf066427/media/1786479525964-76.jpg';

test('old and new AI posters both get the tag; other images do not', () => {
  assert.deepEqual(aiImageProps(OLD, 'Repair'), { alt: 'AI-generated image: Repair', 'data-ty-ai': '1' });
  assert.deepEqual(aiImageProps(NEW, 'Order'), { alt: 'AI-generated image: Order', 'data-ty-ai': '1' });
  assert.deepEqual(aiImageProps(PRODUCT, 'H-76'), { alt: 'H-76' });
  assert.deepEqual(aiImageProps(undefined, 'x'), { alt: 'x' });
  assert.equal(isAiImageUrl(`/_next/image?url=${encodeURIComponent(NEW)}&w=640`), true);
});

test('alt text is not prefixed twice', () => {
  assert.equal(aiAltText('AI-generated image: Repair'), 'AI-generated image: Repair');
  assert.equal(aiAltText(''), 'AI-generated image');
});

test('AI images in the post body are marked, product images left alone', () => {
  const html =
    `<figure class="my-6"><img src="${NEW}" alt="H-76, H-87 — How to Order" loading="lazy" class="w-full rounded-xl" /></figure>` +
    `<figure><a href="/products/h-76"><img src="${PRODUCT}" alt="H-76" loading="lazy" class="w-full rounded-xl" /></a></figure>`;
  const out = markAiImagesInHtml(html);
  assert.equal(
    out,
    `<figure class="my-6"><img src="${NEW}" alt="AI-generated image: H-76, H-87 — How to Order" loading="lazy" class="w-full rounded-xl" data-ty-ai="1" /></figure>` +
      `<figure><a href="/products/h-76"><img src="${PRODUCT}" alt="H-76" loading="lazy" class="w-full rounded-xl" /></a></figure>`
  );
  assert.equal(markAiImagesInHtml(out), out, 'idempotent');
});

test('body edge cases: no alt, quotes in alt, $ in alt, aria-hidden, no AI image', () => {
  assert.equal(markAiImagesInHtml(`<img src="${NEW}">`), `<img src="${NEW}" alt="AI-generated image" data-ty-ai="1">`);
  assert.equal(
    markAiImagesInHtml(`<img src='${OLD}' alt='Say "hi" $1'>`),
    `<img src='${OLD}' alt="AI-generated image: Say &quot;hi&quot; $1" data-ty-ai="1">`
  );
  assert.equal(
    markAiImagesInHtml(`<img src="${NEW}" alt="" aria-hidden="true">`),
    `<img src="${NEW}" alt="" aria-hidden="true" data-ty-ai="1">`
  );
  const plain = `<p>No AI here</p><img src="${PRODUCT}" alt="H-76">`;
  assert.equal(markAiImagesInHtml(plain), plain);
});

test('client-confirmed AI upload (natural variation infographic) gets the tag; other uploads do not', () => {
  const NV = 'https://woodlarkveneer.com/images/blog/natural-variation-in-hybrid-veneer.jpg';
  assert.deepEqual(aiImageProps(NV, 'Natural Variation'), { alt: 'AI-generated image: Natural Variation', 'data-ty-ai': '1' });
  assert.equal(isAiImageUrl('https://www.woodlarkveneer.com/images/blog/natural-variation-in-hybrid-veneer.jpg'), true);
  assert.equal(isAiImageUrl('/images/blog/natural-variation-in-hybrid-veneer.jpg'), true);
  assert.equal(isAiImageUrl(`/_next/image?url=${encodeURIComponent(NV)}&w=640`), true);
  assert.equal(isAiImageUrl('/_next/image?url=%2Fimages%2Fblog%2Fnatural-variation-in-hybrid-veneer.jpg&w=640'), true);
  assert.equal(isAiImageUrl('https://woodlarkveneer.com/images/blog/other-infographic.jpg'), false);
  assert.equal(isAiImageUrl('https://woodlarkveneer.com/images/blog/natural-variation-in-hybrid-veneer.jpg.bak'), false);
  assert.equal(isAiImageUrl('https://evil.example/images/blog/natural-variation-in-hybrid-veneer.jpg'), false);
  assert.equal(isAiImageUrl('/images/woodlark-logo.jpg'), false);

  const body =
    `<img src="${NV}" alt="Woodlark infographic: natural variation" loading="lazy" class="w-full rounded-xl" />` +
    `<img src="/images/woodlark-logo.jpg" alt="Woodlark">`;
  assert.equal(
    markAiImagesInHtml(body),
    `<img src="${NV}" alt="AI-generated image: Woodlark infographic: natural variation" loading="lazy" class="w-full rounded-xl" data-ty-ai="1" />` +
      `<img src="/images/woodlark-logo.jpg" alt="Woodlark">`
  );
});
