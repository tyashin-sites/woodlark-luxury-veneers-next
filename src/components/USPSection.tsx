// 2026-07-03: product attributes per the customer — "True-To-Nature Appearance",
// "Consistent Grain", "All designs available in 8x4 and 10x4".
// 2026-12-12: price list w.e.f. 01.12.2026 makes a few designs 8x4 only
// (src/lib/sizes.ts) — the promise now says "with a few exceptions" and links
// to the FAQ answer that names them.
import Link from 'next/link';

const usps: { n: string; title: string; body: string; link?: { href: string; label: string } }[] = [
  { n: '01', title: 'True-to-nature appearance',   body: 'Grain, depth and tone that read like natural timber — the look of fine wood, without the batch-to-batch lottery.' },
  { n: '02', title: 'Consistent grain',            body: 'The swatch you specify is the wall you receive — sheet after sheet, project after project.' },
  { n: '03', title: 'Built for project scale',     body: 'Hotels, residences, retail roll-outs — the same veneer, available again next month and the month after.' },
  { n: '04', title: 'Available in 8x4 and 10x4',   body: 'Every design is available in 8x4 and 10x4, with a few exceptions, so a single specification covers the whole project.', link: { href: '/faq#sheet-sizes', label: 'See which designs are 8x4 only →' } },
];

export function USPSection() {
  return (
    <section className="container-x py-24 md:py-32">
      <div className="grid md:grid-cols-12 gap-12">
        <div className="md:col-span-4">
          <div className="text-[10px] uppercase tracking-[0.3em] text-brass mb-4">The Woodlark Promise</div>
          <h2 className="font-display text-4xl md:text-5xl text-walnut-deep leading-[1.05] text-balance">
            Italian excellence, engineered for the realities of large projects.
          </h2>
        </div>
        <div className="md:col-span-8 grid sm:grid-cols-2 gap-x-10 gap-y-12">
          {usps.map((u) => (
            <div key={u.n}>
              <div className="text-[11px] tracking-[0.25em] text-brass mb-3">{u.n}</div>
              <h3 className="font-display text-2xl text-walnut-deep mb-2">{u.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{u.body}</p>
              {u.link && (
                <Link
                  href={u.link.href}
                  className="mt-3 inline-block text-[11px] uppercase tracking-[0.2em] text-walnut-deep border-b border-walnut-deep/40 pb-0.5 hover:text-brass hover:border-brass transition-colors"
                >
                  {u.link.label}
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
