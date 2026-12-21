/**
 * Feature flags for parts of the experience that are built and working, but
 * intentionally switched off for now. Flip one to `true` to bring it back.
 */

/**
 * TODO(woodlark): Sampling flow — "Mark for sample" and "Request these samples".
 *
 * Hidden at the client's request (2026-08-13). The whole shortlist-to-WhatsApp
 * path is still here, wired and tested, behind this single flag:
 *
 *   · the "Mark for sample" buttons in the book margins and in the zoom viewer,
 *   · the marks state (remembered per session),
 *   · the "Take" bar with "Request these samples",
 *   · the per-sheet "Request a sample of H-xx" link in the plain catalogue.
 *
 * Set this to `true` (or `NEXT_PUBLIC_WOODLARK_SAMPLING=true`) to restore all of
 * it at once. Nothing was deleted, so there is no rebuild involved.
 *
 * Left untouched by this flag: the colophon's general "Enquire on WhatsApp"
 * contact, since Woodlark closes on WhatsApp regardless of whether a shortlist
 * is involved.
 */
export const SAMPLING_ENABLED = process.env.NEXT_PUBLIC_WOODLARK_SAMPLING === 'true';
