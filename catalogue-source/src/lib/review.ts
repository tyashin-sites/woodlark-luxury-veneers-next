/**
 * Review mode.
 *
 * The sound selector and the room selector exist so Woodlark can choose. They
 * are not part of the finished catalogue, and they are deliberately behind one
 * flag in one file so that taking them out later is a decision rather than an
 * archaeology exercise.
 *
 * ── To remove after sign-off ────────────────────────────────────────────────
 *  1. Set NEXT_PUBLIC_WOODLARK_REVIEW=false (turns the panel off immediately), or
 *  2. Delete `components/ReviewPanel.tsx` + `.module.css`, delete this file,
 *     and remove the single <ReviewPanel /> line from `book/Book.tsx`.
 *  3. In `lib/cue-presets.ts` keep the chosen preset and delete the rest; set
 *     DEFAULT_CUE to it.
 *  4. In `lib/rooms.ts` set DEFAULT_ROOM to the chosen room. Whether to keep the
 *     other rooms as a permanent control is a design decision, not a cleanup one
 *     — see the note at the top of that file.
 *
 * Nothing else in the codebase reads these selections except through
 * `sound.getCue()` and the room state in `Book.tsx`, both of which fall back to
 * their defaults when the panel is gone.
 */
export const REVIEW_MODE = process.env.NEXT_PUBLIC_WOODLARK_REVIEW !== 'false';
