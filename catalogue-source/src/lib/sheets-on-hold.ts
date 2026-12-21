/**
 * Sheets withdrawn from the catalogue for now. NOTHING imports this file, so
 * these entries are not in the built bundle, the plain layer, the sitemap or
 * the ItemList — the measured values are kept here only so a design can come
 * back without re-measuring it.
 *
 * To put a sheet back: move its entry into SHEETS in ./sheets.ts (code order),
 * run `npm run build:catalogue` (flipbook export + PDF), and merge the PR.
 *
 * H-9 — on hold at Woodlark since 12 Dec 2026 (aapastech/tyashin-platform#173).
 */
import type { Sheet } from './sheets';

export const SHEETS_ON_HOLD: Sheet[] = [
  {
    code: 'H-9',
    file: '1786479870690-9.jpg',
    aspect: 2.014,
    tone: '#6b5135',
    toneUpper: '#877658',
    toneLower: '#523318',
    split: 0.495,
    alt: 'Woodlark hybrid veneer sheet H-9, shown whole — a lighter upper portion over a darker lower portion, with the maroon code badge in the top-right corner.',
  },
];
