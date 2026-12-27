import { getBrandKit, SITE_PALETTE } from '@/lib/brand-kit';
import { brandKitCss } from '@/lib/brand-kit-css';

/** Lays the brand-kit colours over the site palette; renders nothing when they match it. */
export async function BrandKitStyle() {
  const css = brandKitCss(await getBrandKit(), SITE_PALETTE);
  if (!css) return null;
  return <style data-tyashin-brand-kit-override dangerouslySetInnerHTML={{ __html: css }} />;
}
