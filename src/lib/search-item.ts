/**
 * The product data the browser receives for the product-code search.
 *
 * ProductSearch is a client component, so every prop it gets is serialised
 * into the page's RSC payload (self.__next_f) and ships to every visitor of
 * / and /collection. It used to receive the full ProductView for all ~83
 * designs: price (customer directive: no prices anywhere on the site, not even
 * hidden), tagline, features and tags. Search only needs these four fields, so
 * this picks them by name: anything added to ProductView later stays on the
 * server unless it is added here on purpose (tyashin-platform#171).
 */
export interface SearchItem {
  slug: string;
  sku: string;
  name: string;
  image: string;
}

export function toSearchItem(p: SearchItem): SearchItem {
  return { slug: p.slug, sku: p.sku, name: p.name, image: p.image };
}

/** Up to `limit` items whose code or name contains the query (case-insensitive). */
export function searchItems(items: SearchItem[], query: string, limit = 5): SearchItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return items
    .filter((p) => p.sku.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle))
    .slice(0, limit);
}
