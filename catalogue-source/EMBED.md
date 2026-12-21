# How the catalogue ships on woodlarkveneer.com

This folder is the source of the flipbook at **woodlarkveneer.com/catalogue**
and of the downloadable PDF behind its Download button. Both are built from one
list of designs: `SHEETS` in `src/lib/sheets.ts`.

The site serves `public/catalogue/` (a static export of this app, basePath
`/catalogue`) and `public/woodlark-hybrid-veneer-catalogue.pdf` as plain files.
Never edit those by hand; rebuild them from here.

## Launch a new design (or bring one back)

1. Add the design to `SHEETS` in `src/lib/sheets.ts`, in code order, after the
   last design and before nothing else (the colophon is added by `FACES`).
   `file` is the filename of the badged half-dry/half-wet product photo on the
   Tyashin media endpoint; `aspect` is its height / width; the tone values are
   the average colours of the whole sheet and of its upper and lower parts.
2. From this folder:

   ```bash
   npm ci                    # first time only
   npm run build:catalogue   # export -> ../public/catalogue + build the PDF
   ```

3. Commit the changes under `catalogue-source/` and `public/`, open a PR, merge.
   Merging to `main` deploys the site (GitHub Actions, "Deploy to Cloudflare Workers").

`npm run build:pdf` rebuilds only the PDF.

## Put a design on hold

Move its entry from `SHEETS` into `src/lib/sheets-on-hold.ts` (nothing imports
that file, so it drops out of the flipbook, the /sheets pages, the sitemap, the
ItemList JSON-LD and the PDF), then `npm run build:catalogue`.

## The PDF

`scripts/build-pdf.mjs` makes one page per design, 468 pt wide with the height
of the photo, from the 940 px JPEG of each sheet photo, between the cover pages
and the back page kept in `pdf/frame.pdf` (pages 1-2 = front, last page =
back). To change the cover or back page, replace `pdf/frame.pdf`. The build
stops if the PDF reaches Cloudflare's 25 MiB per-file limit (85 designs come to
about 21 MiB). Downloaded photos are cached in `.pdf-cache/`.

## Notes

- Next 16.4.x can stop the first export with an "upgrade" security notice;
  `build:catalogue` retries the export once, which succeeds.
- `next.config.ts` pins the Turbopack root to this folder so the build never
  reads the site's own Tailwind/PostCSS config from the parent folder. The
  site's `tsconfig.json` excludes `catalogue-source/` for the same reason.
- The catalogue pages are `noindex` only in the standalone app; the embed
  build sets `WOODLARK_INDEX=true` so the live catalogue is indexable.
