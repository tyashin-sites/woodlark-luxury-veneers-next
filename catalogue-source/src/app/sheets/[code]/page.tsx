import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SHEETS, findSheet, sheetSrc } from '@/lib/sheets';
import { SheetPlate } from '@/components/PlainCatalogue';
import { site } from '@/lib/site';

/**
 * One URL per sheet.
 *
 * This is how a specifier actually works — they send a client a link to H-42,
 * not a ninety-page catalogue — and it is the only way the catalogue earns
 * search traffic of its own. Statically generated, no client JavaScript.
 */
export function generateStaticParams() {
  return SHEETS.map((sheet) => ({ code: sheet.code.toLowerCase() }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const sheet = findSheet(code);
  if (!sheet) return { title: 'Sheet not found' };
  return {
    title: `${sheet.code} — hybrid veneer`,
    description: (sheet.lines ?? [sheet.alt]).join(' '),
    alternates: { canonical: `/sheets/${sheet.code.toLowerCase()}` },
    openGraph: {
      title: `Woodlark ${sheet.code}`,
      description: (sheet.lines ?? [sheet.alt]).join(' '),
      images: [{ url: sheetSrc(sheet, 1200), alt: sheet.alt }],
    },
  };
}

export default async function SheetPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const sheet = findSheet(code);
  if (!sheet) notFound();

  const index = SHEETS.indexOf(sheet);
  const prev = SHEETS[index - 1];
  const next = SHEETS[index + 1];

  // ImageObject, not Product, on purpose: a `Product` node without offers,
  // review, or aggregateRating is invalid in Search Console's Product-snippets
  // report (all 80 sheet pages were flagged, first detected 2026-08-26), and
  // these sheets are price-on-request — there is nothing truthful to put in
  // `offers`. The plate IS a photograph, so describe that; the e-commerce PDP
  // at woodlarkveneer.com/products/<code> carries the valid Product+Offer node
  // for the same sheet.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ImageObject',
    name: `Woodlark ${sheet.code}`,
    contentUrl: sheetSrc(sheet, 1200),
    description: (sheet.lines ?? [sheet.alt]).join(' '),
    creator: { '@type': 'Organization', name: 'Woodlark' },
    representativeOfPage: true,
  };

  return (
    <main style={{ maxWidth: '62rem', margin: '0 auto', padding: '0 1.25rem' }}>
      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '1rem',
          padding: '1.5rem 0',
          fontSize: '0.78rem',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        <Link href="/sheets">← All sheets</Link>
        <Link href={`/#${sheet.code}`}>Open in the book →</Link>
      </nav>

      <SheetPlate sheet={sheet} priority />

      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '1rem',
          padding: '2.5rem 0 4rem',
          borderTop: '1px solid rgba(26,18,12,0.12)',
          fontSize: '0.85rem',
        }}
      >
        <span>{prev && <Link href={`/sheets/${prev.code.toLowerCase()}`}>← {prev.code}</Link>}</span>
        <a href={`https://wa.me/${site.whatsapp}`}>Samples on WhatsApp</a>
        <span>{next && <Link href={`/sheets/${next.code.toLowerCase()}`}>{next.code} →</Link>}</span>
      </nav>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </main>
  );
}
