import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductCard } from '@/components/ProductCard';
import { WhatsAppButton } from '@/components/WhatsAppButton';
import { HybridVeneerIntro } from '@/components/HybridVeneerIntro';
import { getProductBySlug, listProducts, listCategories, toView } from '@/lib/api';
import { optimizedSrc, imgSrcSet, shareImage, HERO_WIDTHS, PRODUCT_HERO_SIZES } from '@/lib/img';
import { siteConfig, siteUrl, pageMetadata } from '@/lib/site';
import { availableSizes, describeSizes } from '@/lib/sizes';

export const revalidate = 60;
export const dynamicParams = true;

// Pre-render every product at build so PDPs open instantly from cache instead
// of a cold on-demand SSR round-trip. ISR keeps them fresh; dynamicParams lets
// new products render on first hit then cache.
export async function generateStaticParams() {
  try {
    const products = await listProducts({ limit: 200 });
    return products.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return {};
  const img = p.images.find((i) => i.isPrimary)?.url ?? p.images[0]?.url;
  // Every product is NAMED for its code, so `name (sku)` rendered as the absurd
  // "H-29 (H-29)" on all 74 pages — a wasted title on the site's most numerous
  // indexed URLs. Show the code once, and spend the rest of the title on the term
  // Woodlark wants to rank for.
  const code = p.sku && p.sku !== p.name ? `${p.name} (${p.sku})` : p.name;
  // No brand suffix: the root layout's title template adds ' · Woodlark'.
  const title = `${code} Hybrid Veneer Sheet`;
  const description =
    p.shortDescription ??
    `${p.name} hybrid veneer from Woodlark — available in ${describeSizes(availableSizes(p.sku || p.name))} sheets with consistent tone and grain at project scale.`;
  // Adds Twitter Card alongside canonical + OG. The page JSON-LD is emitted by
  // the page body below.
  // `shareImage` bounds the width — the stored URL is a full-resolution camera
  // original, which scrapers won't fetch.
  return pageMetadata({ title, description, path: `/products/${p.slug}`, image: shareImage(img) });
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const [product, categories, all] = await Promise.all([
    getProductBySlug(slug),
    listCategories(),
    listProducts({ limit: 24 }),
  ]);
  if (!product) notFound();

  const view = toView(product, categories);
  const related = all
    .filter((p) => p.slug !== product.slug)
    .slice(0, 3)
    .map((p) => toView(p, categories));

  const enquiryMsg = `Hello Woodlark, I'd like more information about ${view.name}${view.sku ? ` (${view.sku})` : ''}.`;

  const pageUrl = siteUrl(`/products/${view.slug}`);
  const image = shareImage(view.image);
  // ItemPage, not Product: the site shows no prices anywhere (customer
  // directive, 2026-12-12), and Search Console rejects a Product that has no
  // offers, review or aggregateRating. Keep this node: on a page that declares
  // neither type, the Tyashin edge adds its own Product with an Offer.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: `${view.name} Hybrid Veneer Sheet`,
    description: product.description,
    primaryImageOfPage: image
      ? { '@type': 'ImageObject', contentUrl: image, name: `Woodlark ${view.name}`, caption: view.imageAlt }
      : undefined,
    publisher: { '@type': 'Organization', name: 'Woodlark' },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <div className="container-x pt-8 text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
        <Link href="/" className="hover:text-walnut-deep">Home</Link>
        <span className="mx-2">·</span>
        <Link href="/collection" className="hover:text-walnut-deep">Collection</Link>
        <span className="mx-2">·</span>
        <span className="text-walnut-deep">{view.name}</span>
      </div>

      <section className="container-x py-12 md:py-16 grid lg:grid-cols-12 gap-12 lg:gap-20">
        <div className="lg:col-span-7">
          {/* No fixed aspect here: the hero takes the photo's OWN ratio, so the
              sheet is shown exactly as shot — full frame, code sticker included,
              not even a letterbox bar. (The card grid uses a fixed 1:2 box to keep
              rows even; the PDP has no row to line up with.) */}
          <div
            className="relative bg-muted overflow-hidden"
            data-tyashin-slot="product-gallery"
            data-thridify-page-product-id={view.sku || product.name || undefined}
          >
            <img
              src={optimizedSrc(view.image, 1200)}
              srcSet={imgSrcSet(view.image, HERO_WIDTHS) || undefined}
              sizes={PRODUCT_HERO_SIZES}
              alt={view.imageAlt}
              width={1200}
              height={2340}
              className="w-full h-auto"
            />
            {view.sku && (
              <div className="absolute top-4 left-4 bg-cream text-walnut-deep text-[10px] uppercase tracking-[0.25em] px-3 py-1.5">
                Code · {view.sku}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-28 lg:self-start">
          {view.category && (
            <div className="text-[10px] uppercase tracking-[0.3em] text-brass mb-3">{view.category}</div>
          )}
          <h1 className="font-display text-5xl md:text-6xl text-walnut-deep leading-[0.95]">{view.name}</h1>
          {view.shortDescription && (
            <p className="mt-6 text-lg text-walnut-deep/80 italic font-display">{view.shortDescription}</p>
          )}
          <p className="mt-6 text-sm text-muted-foreground leading-relaxed whitespace-pre-line" data-tyashin-slot="product-description">{product.description}</p>

          <div className="mt-10 p-6 border border-walnut-deep/15 bg-card" data-tyashin-slot="product-cta">
            <div className="text-[10px] uppercase tracking-[0.3em] text-brass mb-2">Interested in this design?</div>
            <p className="text-sm text-muted-foreground mb-5">
              Request samples, technical specifications and project pricing directly on WhatsApp.
            </p>
            <WhatsAppButton
              size="lg"
              label={view.sku ? `Enquire about ${view.sku}` : 'Enquire on WhatsApp'}
              message={enquiryMsg}
              variant="primary"
            />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 text-xs">
            {view.sku && (
              <div>
                <div className="text-[10px] uppercase tracking-[0.25em] text-brass mb-1">Product Code</div>
                <div className="font-mono text-walnut-deep">{view.sku}</div>
              </div>
            )}
            {view.category && (
              <div>
                <div className="text-[10px] uppercase tracking-[0.25em] text-brass mb-1">Tone</div>
                <div className="text-walnut-deep">{view.category}</div>
              </div>
            )}
            <div className="col-span-2" data-sheet-sizes={view.availableSizes.join(' ')}>
              <div className="text-[10px] uppercase tracking-[0.25em] text-brass mb-1">Sheet sizes</div>
              <div className="text-walnut-deep">{describeSizes(view.availableSizes)}</div>
            </div>
          </div>
        </div>
      </section>

      {/* What hybrid veneer is — repeated on every product page so the material
          is defined wherever a visitor lands from search or a shared link. */}
      <HybridVeneerIntro compact />

      {related.length > 0 && (
        <section className="container-x py-20 border-t border-border">
          <div className="flex items-end justify-between mb-12 flex-wrap gap-4">
            <h2 className="font-display text-3xl md:text-4xl text-walnut-deep">You may also like</h2>
            <Link
              href="/collection"
              className="text-xs uppercase tracking-[0.25em] border-b border-walnut-deep pb-1 hover:text-brass hover:border-brass"
            >
              See all →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-10">
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}

      <noscript />
      {/* siteConfig referenced to keep `siteConfig` import meaningful even if unused in display */}
      <span hidden>{siteConfig.name}</span>
    </>
  );
}
