import type { MetadataRoute } from 'next';

// Static export (embedded build) requires this on metadata route handlers.
// At a sub-path a sitemap/robots file is inert anyway; the real noindex comes
// from the robots <meta> in layout.tsx.
export const dynamic = 'force-static';

const BASE = process.env.WOODLARK_BASE_URL ?? 'https://woodlarkveneer.com';

/**
 * The pilot is closed while the design is under review. Set WOODLARK_INDEX=true
 * on the deploy that moves this to woodlarkveneer.com/catalogue — it flips both
 * this file and the robots meta tag in layout.tsx together, so the two can
 * never disagree. Woodlark has been accidentally de-indexed once; the switch is
 * deliberately one variable in one place.
 */
export default function robots(): MetadataRoute.Robots {
  const open = process.env.WOODLARK_INDEX === 'true';
  return {
    rules: open ? { userAgent: '*', allow: '/' } : { userAgent: '*', disallow: '/' },
    sitemap: open ? `${BASE}/sitemap.xml` : undefined,
  };
}
