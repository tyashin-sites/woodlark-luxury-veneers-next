import type { NextConfig } from 'next';
import path from 'node:path';

/**
 * Two build shapes from one codebase.
 *
 * · `npm run dev` / `npm run build` — the normal standalone app, served at the
 *   root, for local work and for the eventual dedicated deploy.
 *
 * · `npm run build:embed` — a self-contained *static export* rooted at a
 *   sub-path, to be dropped into another site's `public/` folder and served as
 *   its own full-screen document. This is how the pilot lives at
 *   woodlarkveneer.com/experience-catalog without sharing that site's layout,
 *   dependencies, or risk surface: it is just files under a folder.
 *
 * The sub-path is passed in as NEXT_PUBLIC_BASE_PATH; when it is set we switch
 * to `output: 'export'` and hang everything off that base. The same variable is
 * read at runtime (see lib/base.ts) so the handful of hand-written absolute
 * paths — the audio seam, the "read it as a book" link — resolve under the
 * sub-path too.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.replace(/\/$/, '') || '';

/**
 * This project lives in the Woodlark site repo (catalogue-source/), which has
 * its own lockfile, Tailwind and PostCSS config. Pin the root here so the build
 * never picks up the site's config from the parent folder.
 */
const root = { turbopack: { root: path.resolve(__dirname) } };

const nextConfig: NextConfig = basePath
  ? {
      ...root,
      output: 'export',
      basePath,
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : root;

export default nextConfig;
