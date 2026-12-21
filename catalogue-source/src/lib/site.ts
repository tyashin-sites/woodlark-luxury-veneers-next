export const site = {
  name: 'Woodlark',
  title: 'The Light Room',
  subtitle: 'Hybrid Series — ten sheets',
  /** Enquiries close on WhatsApp. Digits only, country code first. */
  whatsapp: '918287903410',
  whatsappDisplay: '+91 82879 03410',
  origin: 'https://woodlarkveneer.com',
  /** Where this pilot will eventually live. */
  path: '/catalogue',
  sizes: '8 × 4 ft and 10 × 4 ft sheets',
};

/**
 * How wide the photographed sheet is, in millimetres. The zoom viewer's scale
 * bar is derived from this, and without it magnification tells a specifier
 * nothing.
 *
 * ── UNCONFIRMED — Woodlark to verify ────────────────────────────────────────
 * Every sheet in the pilot is photographed at very close to 1:2 (measured
 * 1.952–2.000), which is a 4 × 8 ft sheet shot whole, so the width is taken as
 * 4 ft = 1219 mm. If these are in fact 10 × 4 sheets, or cropped, or shot at a
 * different size, this one number is all that needs changing. Until it is
 * confirmed the scale bar is labelled with a "≈".
 */
export const sheetPhotoWidthMm = 1219;

/**
 * The sample request that leaves on WhatsApp. Pre-written, with the marked
 * codes in it, so the specifier only has to press send.
 */
export function sampleRequestUrl(codes: string[]): string {
  const body = codes.length
    ? [
        'Hello Woodlark,',
        '',
        `I have shortlisted these from the Hybrid Series catalogue: ${codes.join(', ')}.`,
        '',
        'Could you send physical samples, and confirm availability in 8x4 and 10x4?',
      ]
    : [
        'Hello Woodlark,',
        '',
        'I have been looking at the Hybrid Series catalogue and would like to know',
        'more about the range and how to get samples.',
      ];
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(body.join('\n'))}`;
}
