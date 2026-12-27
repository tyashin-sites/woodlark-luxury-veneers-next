/**
 * This site's Tyashin brand kit, read at RUNTIME (server only): a logo or colour
 * changed in the Tyashin admin reaches every page within about 5 minutes, with
 * no rebuild. Brand kit first, the site's own design as fallback
 * (tyashin-platform CLAUDE.md §15h). Never throws.
 */
import { cache } from 'react';
import { parseBrandKit, type BrandKit, type SitePalette } from './brand-kit-css';

/** This site's Tyashin project (a public id). */
const TYASHIN_PROJECT_ID = '6a1c9aa66933b758bf066427';
const EMPTY: BrandKit = { logo: {}, colors: {} };

export const getBrandKit = cache(async (): Promise<BrandKit> => {
  const origin = (process.env.TYASHIN_API_URL || 'https://website-api.tyashin.com').replace(/\/+$/, '');
  try {
    const res = await fetch(`${origin}/api/v1/public/brand-kit.json?projectId=${TYASHIN_PROJECT_ID}`, {
      next: { revalidate: 300 },
      // A cold API answers in about 5 s. This runs at build or in background
      // revalidation, so wait: a short timeout bakes the fallback into the page.
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? parseBrandKit(await res.json()) : EMPTY;
  } catch {
    return EMPTY;
  }
});

/** Which of this site's tokens each brand-kit colour drives. */
export const SITE_PALETTE: SitePalette = {
  designed: {
    primary: 'oklch(0.42 0.13 22)',
    primaryContrast: 'oklch(0.965 0.012 80)',
    accent: 'oklch(0.68 0.115 75)',
    background: 'oklch(0.965 0.012 80)',
    surface: 'oklch(0.98 0.008 80)',
    text: 'oklch(0.18 0.03 40)',
    textMuted: 'oklch(0.45 0.025 50)',
    border: 'oklch(0.86 0.018 70)',
  },
  tokens: {
    primary: ['--maroon|oklch'],
    primaryContrast: ['--primary-foreground|oklch'],
    accent: ['--brass|oklch'],
    background: ['--background|oklch'],
    surface: ['--card|oklch'],
    text: ['--foreground|oklch', '--card-foreground|oklch', '--popover-foreground|oklch'],
    textMuted: ['--muted-foreground|oklch'],
    border: ['--border|oklch', '--input|oklch'],
  },
  primaryDeep: ['--maroon-deep|oklch'],
};
