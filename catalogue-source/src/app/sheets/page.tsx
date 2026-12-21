import type { Metadata } from 'next';
import Link from 'next/link';
import { PlainCatalogue } from '@/components/PlainCatalogue';

export const metadata: Metadata = {
  title: 'The catalogue, plainly',
  description:
    'Every sheet in the Woodlark Hybrid Series pilot as plain photographs and text — no book, no JavaScript required.',
};

/**
 * The same catalogue, permanently plain.
 *
 * The book on `/` already ships a server-rendered fallback, but this route
 * exists so that indexing never depends on a crawler correctly interpreting a
 * progressive enhancement. It has no client JavaScript of its own at all.
 */
export default function SheetsPage() {
  return (
    <main>
      <PlainCatalogue />
      <p style={{ textAlign: 'center', padding: '0 1.5rem 4rem', fontSize: '0.85rem' }}>
        <Link href="/">Open the same catalogue as a book →</Link>
      </p>
    </main>
  );
}
