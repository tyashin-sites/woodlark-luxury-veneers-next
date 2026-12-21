import type { MetadataRoute } from 'next';
import { SHEETS } from '@/lib/sheets';
import { withBase } from '@/lib/base';

// Static export (embedded build) requires this on metadata route handlers.
// At a sub-path a sitemap/robots file is inert anyway; the real noindex comes
// from the robots <meta> in layout.tsx.
export const dynamic = 'force-static';

const BASE = process.env.WOODLARK_BASE_URL ?? 'https://woodlarkveneer.com';

export default function sitemap(): MetadataRoute.Sitemap {
  // withBase: in the embedded build the pages live under /catalogue, and a
  // sitemap listing the un-prefixed root URLs points crawlers at 404s.
  return [
    { url: `${BASE}${withBase('/')}`, priority: 1 },
    { url: `${BASE}${withBase('/sheets')}`, priority: 0.9 },
    ...SHEETS.map((sheet) => ({
      url: `${BASE}${withBase(`/sheets/${sheet.code.toLowerCase()}`)}`,
      priority: 0.8,
    })),
  ];
}
