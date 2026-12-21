#!/usr/bin/env node
/**
 * Builds the downloadable catalogue PDF (the Download button on /catalogue)
 * from the same sheet list the flipbook uses, so the two can never drift.
 *
 *   pages = front matter (cover + inside cover) · one page per sheet · back page
 *
 * · The front and back pages come from pdf/frame.pdf (pages 1, 2 = front,
 *   last page = back). They are designed artwork, not generated.
 * · Each sheet page is the badged half-dry/half-wet product photo from the
 *   Tyashin media endpoint at 940 px wide, as a JPEG, on a page 468 pt wide
 *   whose height follows the photo (the same layout the hand-made PDF used).
 * · Sheets on hold (sheets-on-hold.ts) are not imported, so they stay out.
 *
 * Usage: node scripts/build-pdf.mjs [out.pdf]
 *   default out: ../public/woodlark-hybrid-veneer-catalogue.pdf
 * Fails if the result reaches Cloudflare's 25 MiB static-asset cap.
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { SHEETS, sheetPdfSrc } from '../src/lib/sheets.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const out = resolve(process.argv[2] ?? join(root, '..', 'public', 'woodlark-hybrid-veneer-catalogue.pdf'));
const cacheDir = join(root, '.pdf-cache');

const PAGE_WIDTH = 468; // pt, same as the front and back pages
const CAP = 25 * 1024 * 1024; // Cloudflare static-asset limit per file
const PARALLEL = 6;

async function photo(sheet) {
  const cached = join(cacheDir, sheet.file.replace(/[^\w.-]/g, '_'));
  if (existsSync(cached)) return readFile(cached);
  const url = sheetPdfSrc(sheet);
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'image/jpeg' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get('content-type') ?? '';
      if (!type.includes('jpeg')) throw new Error(`expected a JPEG, got ${type}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      await writeFile(cached, bytes);
      return bytes;
    } catch (err) {
      if (attempt >= 3) throw new Error(`${sheet.code}: ${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

async function main() {
  await mkdir(cacheDir, { recursive: true });
  const frame = await PDFDocument.load(await readFile(join(root, 'pdf', 'frame.pdf')));
  const n = frame.getPageCount();
  if (n < 3) throw new Error('pdf/frame.pdf needs at least 3 pages (front, front, back)');

  const photos = new Array(SHEETS.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      while (next < SHEETS.length) {
        const i = next++;
        photos[i] = await photo(SHEETS[i]);
      }
    }),
  );

  const doc = await PDFDocument.create();
  doc.setTitle('Woodlark Hybrid Veneer Catalogue');
  doc.setAuthor('Woodlark Veneer');
  doc.setSubject(`Hybrid Series: ${SHEETS.length} designs, ${SHEETS[0].code} to ${SHEETS.at(-1).code}`);

  const frontAndBack = await doc.copyPages(frame, [...Array(n - 1).keys(), n - 1]);
  for (const p of frontAndBack.slice(0, n - 1)) doc.addPage(p);

  for (const bytes of photos) {
    const img = await doc.embedJpg(bytes);
    const height = Math.round(((PAGE_WIDTH * img.height) / img.width) * 10) / 10;
    const page = doc.addPage([PAGE_WIDTH, height]);
    page.drawImage(img, { x: 0, y: 0, width: PAGE_WIDTH, height });
  }

  doc.addPage(frontAndBack[n - 1]);

  const bytes = await doc.save({ useObjectStreams: false });
  if (bytes.length >= CAP) {
    throw new Error(`PDF is ${(bytes.length / 1048576).toFixed(1)} MiB, over the 25 MiB Cloudflare cap`);
  }
  await writeFile(out, bytes);
  const size = (await stat(out)).size;
  console.log(
    `${out}: ${doc.getPageCount()} pages (${n - 1} front, ${SHEETS.length} designs ${SHEETS[0].code}..${SHEETS.at(-1).code}, 1 back), ${(size / 1048576).toFixed(1)} MiB`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
