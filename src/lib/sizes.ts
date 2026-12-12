/**
 * SHEET-SIZE AVAILABILITY — the single source for which sheet sizes each
 * veneer design comes in. Product pages, the FAQ answer and the home-page
 * promise all read from here, so a change in availability is a one-line data
 * edit below, never a copy hunt.
 *
 * Source: Woodlark price list w.e.f. 01.12.2026 (sizes only — prices from that
 * list must never appear on the site). Both sizes are standard; the designs in
 * EIGHT_BY_FOUR_ONLY are made in 8x4 only.
 *
 * Designs on the site but NOT on that price list (H-9 as of 12 Dec 2026) keep
 * the default of both sizes until Woodlark confirms otherwise.
 */

export type SheetSize = '8x4' | '10x4';

/** Both sizes, in display order. The default for every design. */
export const STANDARD_SIZES: readonly SheetSize[] = ['8x4', '10x4'];

/** Designs made in 8x4 only (price list w.e.f. 01.12.2026). */
export const EIGHT_BY_FOUR_ONLY: readonly string[] = [
  'H-19', 'H-28', 'H-41', 'H-45', 'H-49', 'H-55', 'H-57', 'H-62', 'H-63', 'H-82',
];

/** Long-form labels for product pages and structured data. */
export const SIZE_LABEL: Record<SheetSize, string> = {
  '8x4': '8x4 ft',
  '10x4': '10x4 ft',
};

/**
 * Normalise a design code to the site's `H-<n><suffix>` form, so "H 19",
 * "h-019" and "H-19" all match. Returns null for anything that isn't an H-code.
 */
export function normaliseCode(code: string | undefined | null): string | null {
  const m = (code ?? '').trim().match(/^H\s*[-–_ ]?\s*0*(\d+)([A-Za-z]*)$/i);
  return m ? `H-${Number(m[1])}${m[2].toUpperCase()}` : null;
}

const EIGHT_ONLY = new Set(EIGHT_BY_FOUR_ONLY.map((c) => normaliseCode(c)));

/** Sheet sizes a design is available in. Unknown codes get both sizes. */
export function availableSizes(code: string | undefined | null): SheetSize[] {
  const c = normaliseCode(code);
  return c && EIGHT_ONLY.has(c) ? ['8x4'] : [...STANDARD_SIZES];
}

/** "8x4 ft and 10x4 ft" / "8x4 ft only" — for product pages. */
export function describeSizes(sizes: readonly SheetSize[]): string {
  const labels = sizes.map((s) => SIZE_LABEL[s]);
  return labels.length === 1 ? `${labels[0]} only` : labels.join(' and ');
}

/** "H-19, H-28, … and H-82" — the 8x4-only list as prose. */
export function eightByFourOnlyList(): string {
  const codes = [...EIGHT_BY_FOUR_ONLY];
  return codes.length > 1 ? `${codes.slice(0, -1).join(', ')} and ${codes[codes.length - 1]}` : codes.join('');
}
