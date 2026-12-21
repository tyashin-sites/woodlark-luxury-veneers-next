import { OpenBookLink } from './OpenBookLink';
import { SHEETS, sheetSrc, sheetSrcSet, type Sheet } from '@/lib/sheets';
import { sampleRequestUrl, site } from '@/lib/site';
import { SAMPLING_ENABLED } from '@/lib/features';
import styles from './PlainCatalogue.module.css';

/**
 * The base layer.
 *
 * This is a complete catalogue on its own: server-rendered, no JavaScript, real
 * <img> elements with real alt text, the writing in the markup rather than in a
 * texture. It is what a crawler indexes, what an old Android renders, and what
 * a reader who turns the book off gets. The WebGL book is an enhancement laid
 * over the top of this — never a replacement for it.
 */
export function PlainCatalogue({
  heading = true,
  offerBook = false,
}: {
  heading?: boolean;
  /** Show the way back into the WebGL book. Only meaningful on the route that
   *  has one -- /sheets is deliberately and permanently plain. */
  offerBook?: boolean;
}) {
  return (
    <div className={styles.root} id="plain-catalogue">
      {heading && (
        <header className={styles.masthead}>
          <Emblem />
          <h1 className={styles.title}>
            <span className={styles.house}>Woodlark</span>
            <span className={styles.book}>The Light Room</span>
          </h1>
          <p className={styles.standfirst}>
            The Woodlark Hybrid Series, shown whole. Each design is supplied in{' '}
            {site.sizes}, and each carries its code in the corner of the photograph.
          </p>
          <p className={styles.repeat}>The swatch you specify is the wall you receive.</p>
        </header>
      )}

      <ol className={styles.sheets}>
        {SHEETS.map((sheet, i) => (
          <li key={sheet.code} className={styles.item} id={sheet.code}>
            <SheetPlate sheet={sheet} priority={i === 0} />
          </li>
        ))}
      </ol>

      <footer className={styles.colophon}>
        {/* Colophon masthead removed 2026-08-24 (client): it carried a Delhi
            brand line and a stale pilot count ("Codes H-1 to H-179 … Ten shown
            here"). The enquiry CTA and the way back into the book stay. */}
        {/* General enquiry contact — left in place: Woodlark closes on WhatsApp
            whether or not a shortlist is involved. The sampling-specific CTAs are
            hidden via SAMPLING_ENABLED (see lib/features.ts); this is not one of
            them, so it stays worded as an enquiry rather than a sample request. */}
        <a className={styles.cta} href={sampleRequestUrl([])}>
          Enquire on WhatsApp — {site.whatsappDisplay}
        </a>
        {offerBook && <OpenBookLink />}
      </footer>
    </div>
  );
}

export function SheetPlate({ sheet, priority = false }: { sheet: Sheet; priority?: boolean }) {
  return (
    <article className={styles.plate}>
      <figure className={styles.figure}>
        <img
          className={styles.photo}
          src={sheetSrc(sheet, 640)}
          srcSet={sheetSrcSet(sheet)}
          sizes="(max-width: 760px) 88vw, 420px"
          alt={sheet.alt}
          width={1000}
          height={Math.round(1000 * sheet.aspect)}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          /* Every sheet is photographed as a two-tone split, lighter over
             darker. Standing in the sampled tones at the measured split gives a
             placeholder with the photograph's actual structure, not just its
             average — so on a slow connection a sheet arrives already the right
             colour and roughly the right shape, and never flashes white. */
          style={{
            backgroundImage: `linear-gradient(to bottom, ${sheet.toneUpper} 0 ${
              sheet.split * 100
            }%, ${sheet.toneLower} ${sheet.split * 100}% 100%)`,
          }}
        />
      </figure>

      <div className={styles.copy}>
        <h2 className={styles.code}>{sheet.code}</h2>
        {/* Three lines only where Woodlark has written them (pilot sheets); the
            rest show the code and sizes only — no invented copy. */}
        {sheet.lines && (
          <ul className={styles.lines}>
            {sheet.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <p className={styles.sizes}>{site.sizes}</p>
        {/* TODO(woodlark): per-sheet sample request hidden 2026-08-13 — see
            lib/features.ts. Restore by setting SAMPLING_ENABLED. */}
        {SAMPLING_ENABLED && (
          <a className={styles.request} href={sampleRequestUrl([sheet.code])}>
            Request a sample of {sheet.code}
          </a>
        )}
      </div>
    </article>
  );
}

function Emblem() {
  return (
    <svg className={styles.emblem} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect x="3" y="3" width="42" height="42" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <text
        x="24"
        y="25"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-display)"
        fontSize="24"
        fill="currentColor"
      >
        W
      </text>
    </svg>
  );
}
