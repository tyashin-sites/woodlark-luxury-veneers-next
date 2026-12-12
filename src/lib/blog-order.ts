// Blog order: newest publish date first, decided here in code (owner's
// request, tyashin-platform#172). The platform's public list API does not
// return posts in date order (Aug/Sep posts were showing above December
// ones), so the site fetches every post, sorts, and pages locally.

type Dated = { slug: string; publishedAt: string };

function time(iso: string): number {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? -Infinity : t;
}

/** Newest first; a post with no valid date goes last; ties keep a stable slug order. */
export function sortNewestFirst<T extends Dated>(posts: readonly T[]): T[] {
  return [...posts].sort((a, b) => time(b.publishedAt) - time(a.publishedAt) || a.slug.localeCompare(b.slug));
}

/** One page of an already-sorted list. Pages count from 1. */
export function pageOf<T>(
  sorted: readonly T[],
  page: number,
  perPage: number
): { items: T[]; total: number; page: number; totalPages: number } {
  const total = sorted.length;
  const totalPages = Math.ceil(total / perPage);
  const p = Math.max(1, Math.floor(page) || 1);
  return { items: sorted.slice((p - 1) * perPage, p * perPage), total, page: p, totalPages };
}
