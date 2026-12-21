/**
 * The sub-path this build is served under, or '' at the root.
 *
 * next/link and next/font already apply `basePath` on their own; this constant
 * exists only for the few hand-written absolute paths that Next does not rewrite
 * — a manual `fetch()`, a raw `<a href>`, a `window.location` assignment. Prefix
 * those with `withBase(...)` so they resolve under the sub-path in the embedded
 * build and at the root everywhere else.
 */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');

export function withBase(path: string): string {
  if (!path.startsWith('/')) return path;
  return `${BASE_PATH}${path}`;
}
