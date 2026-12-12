// Woodlark labels EVERY Tyashin AI image on the blog with the "AI-generated"
// tag (owner's request, tyashin-platform#172, 12 Dec 2026).
//
// HOW THE TAG IS DRAWN: the Tyashin platform injects its label runtime
// (`<script data-tyashin-ai-label>`) into every page of this site. It draws the
// dark "AI-generated" chip in the bottom-left corner of any <img> that either
// has `data-ty-ai="1"` or whose URL is an AI image the platform decided needs
// the label. Since 2 Nov 2026 the platform leaves the chip off AI images it
// judged "no real-looking people" (file names ending `-i.webp`), which is why
// the newer posters lost it. Marking our blog images `data-ty-ai="1"` here
// opts them back in, so the chip is the platform's own (same text, size,
// position, colour) on every post, old and new, with nothing burned into the
// image files.
//
// We also set the alt prefix ourselves: the platform's server-side pass skips
// any <img> that already carries `data-ty-ai`, so it would no longer add it.

/** Tyashin's AI media path, raw or URL-encoded (next/image `?url=`). */
const AI_URL_RE = /(?:\/|%2F)public(?:\/|%2F)media(?:\/|%2F)ai-images(?:\/|%2F)/i;

export const AI_ALT_PREFIX = 'AI-generated image';

/**
 * Uploaded images (not from Tyashin's AI generators) that the client has
 * confirmed are AI-made, so they get the same tag. One path per image, as
 * served from this site's public/ folder. Add an image here only on the
 * client's word.
 * - natural-variation-in-hybrid-veneer.jpg: 4 Nov 2026 post's infographic,
 *   confirmed AI-made by the Woodlark marketing owner on 12 Dec 2026
 *   (tyashin-platform#174).
 */
export const CONFIRMED_AI_UPLOADS: readonly string[] = ['/images/blog/natural-variation-in-hybrid-veneer.jpg'];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches a confirmed upload's path, raw or URL-encoded (next/image `?url=`),
 * relative or on this site's host, and only as the whole path (so a file that
 * merely starts with the same name does not match).
 */
const CONFIRMED_RE = CONFIRMED_AI_UPLOADS.length
  ? new RegExp(
      `(?:^|[\\s"'=,]|%3D|https?:\\/\\/(?:www\\.)?woodlarkveneer\\.com|https?%3A%2F%2F(?:www\\.)?woodlarkveneer\\.com)(?:${CONFIRMED_AI_UPLOADS.map(
        (p) => `${escapeRe(p)}|${escapeRe(encodeURIComponent(p))}`
      ).join('|')})(?=$|[?&#\\s"',]|%3F|%26)`,
      'i'
    )
  : null;

/**
 * True for an image Tyashin's AI generators made (served from `ai-images/`),
 * or an uploaded image the client confirmed is AI-made (CONFIRMED_AI_UPLOADS).
 */
export function isAiImageUrl(url: string | null | undefined): boolean {
  return typeof url === 'string' && (AI_URL_RE.test(url) || (CONFIRMED_RE?.test(url) ?? false));
}

/** Alt text that says the image is AI-generated, keeping the author's own text. */
export function aiAltText(alt: string | null | undefined): string {
  const base = (alt || '').trim();
  if (/\bAI[- ]generated\b/i.test(base)) return base;
  return base ? `${AI_ALT_PREFIX}: ${base}` : AI_ALT_PREFIX;
}

/**
 * Props for a blog <img>: for an AI image, the alt says so and `data-ty-ai`
 * asks the platform runtime to draw the tag. Other images pass through.
 */
export function aiImageProps(
  src: string | null | undefined,
  alt: string
): { alt: string; 'data-ty-ai'?: '1' } {
  return isAiImageUrl(src) ? { alt: aiAltText(alt), 'data-ty-ai': '1' } : { alt };
}

const IMG_TAG_RE = /<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;

function attrValue(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
}

/**
 * Mark every AI <img> in a post's HTML body (the auto-authored posts inline
 * their poster there) so it gets the tag too. Images already marked are left
 * alone; non-AI images (product shots, uploaded infographics not on the
 * confirmed list) are untouched.
 */
export function markAiImagesInHtml(html: string): string {
  if (!html || !(AI_URL_RE.test(html) || CONFIRMED_RE?.test(html))) return html;
  return html.replace(IMG_TAG_RE, (tag) => {
    const isAi = ['src', 'srcset', 'data-src', 'data-srcset'].some((n) => isAiImageUrl(attrValue(tag, n)));
    if (!isAi || attrValue(tag, 'data-ty-ai') !== null) return tag;
    const selfClosing = /\/\s*>$/.test(tag);
    let out = tag.replace(/\s*\/?\s*>$/, '');
    if (attrValue(tag, 'aria-hidden') !== 'true') {
      const alt = attrValue(tag, 'alt');
      const next = aiAltText(alt).replace(/"/g, '&quot;');
      out =
        alt === null
          ? `${out} alt="${next}"`
          : out.replace(/(\salt\s*=\s*)(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+)/i, (_m, pre: string) => `${pre}"${next}"`);
    }
    return `${out} data-ty-ai="1"${selfClosing ? ' />' : '>'}`;
  });
}
