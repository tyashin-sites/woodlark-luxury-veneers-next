import BookMount from '@/components/BookMount';
import { PlainCatalogue } from '@/components/PlainCatalogue';
import { SHEETS } from '@/lib/sheets';
import { withBase } from '@/lib/base';

/**
 * Two layers, in this order on purpose.
 *
 * The plain catalogue is rendered on the server and is the whole page as far as
 * a crawler, a text browser, or a device without WebGL is concerned. BookMount
 * decides at runtime whether the reader can have the book, and only then does
 * the plain layer step aside.
 */
export default function Page() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Woodlark Hybrid Series — The Light Room',
    numberOfItems: SHEETS.length,
    // URL-only ListItems (the "summary page" pattern): the per-sheet page holds
    // the full markup. Inlining `Product` nodes here put 80 offer-less Products
    // on one URL, and every one was flagged invalid by Search Console's
    // Product-snippets report — a Product without offers/review/aggregateRating
    // never validates, and these sheets are price-on-request.
    itemListElement: SHEETS.map((sheet, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `https://woodlarkveneer.com${withBase(`/sheets/${sheet.code.toLowerCase()}`)}`,
    })),
  };

  return (
    <>
      <main className="plain-layer">
        <PlainCatalogue offerBook />
      </main>
      <BookMount />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </>
  );
}
