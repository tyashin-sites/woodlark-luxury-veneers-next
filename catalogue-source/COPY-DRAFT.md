# DRAFT FOR WOODLARK REVIEW — the writing

**Nothing in this file has been approved. Woodlark's brochure facts take precedence
over every line below.**

Three lines per sheet: what the grain does, where it belongs, how it behaves in
light. They are written **only from what the photograph shows**.

## What is deliberately absent

No line names a species, a country of origin, a log, a cut, a finish, a fire or
moisture rating, a warranty, a price, or a lead time. None of that has been
verified by anyone, and inventing it for a catalogue that architects will
specify from would be worse than saying nothing. Where a claim would need a fact
Woodlark holds, the line stops short.

Two things are asserted across the catalogue rather than per sheet, both taken
from the existing site: the sheet sizes (8 × 4 ft and 10 × 4 ft) and the
repeatability line ("the swatch you specify is the wall you receive"). If either
is wrong, they are in `src/lib/site.ts`.

## What Woodlark needs to check

1. **Are the descriptions accurate to the material**, not just to the
   photograph? A photograph of H-30 shows almost no figure; if the real sheet
   has more, the line is wrong.
2. **Are the suggested applications sensible?** Every "where it belongs" line is
   an inference from the pattern's scale and activity, not from any knowledge of
   how Woodlark's customers actually use these. Some may be commercially wrong
   (e.g. suggesting a sheet for a use it is not supplied for).
3. **Is the tonal ordering right?** The book runs pale to near-black with H-80
   placed late as a deliberate crescendo, rather than in code order. See
   "Running order" in the README.
4. **Should anything be added?** There is room for one more short line per sheet
   without changing the layout.

## The lines as drafted

Listed in the book's running order, not code order.

| # | Code | What the grain does | Where it belongs | How it takes light |
|---|------|---------------------|------------------|--------------------|
| 1 | H-30 | Almost no figure at all — a fine, even texture that reads as one quiet field. | For long runs where the joinery should recede: full-height wardrobe fronts, corridor panelling. | Holds an even tone as light crosses it; the texture only shows up close. |
| 2 | H-1 | Broad cathedral arches rise through tight straight grain, then settle again. | A face grain for doors and headboards, where one full arch can sit centred. | The arches catch light before the ground does, so the figure lifts as you walk past. |
| 3 | H-14 | The straightest sheet in this run — fine parallel lines, nothing to interrupt them. | Vertical runs where the eye should travel: tall panels, slim door leaves, reveals. | Reads almost as flat colour from across a room; the lines appear as you approach. |
| 4 | H-49 | Fine dark pinstripes run the full length against a warmer ground. | Suits narrow, repeated elements — shutter fronts, slatted screens, cabinet banks. | The stripes sharpen under directional light and soften under diffuse. |
| 5 | H-13 | Open, weathered texture with a grey cast — the pore is visible rather than filled. | Where a surface should look worked rather than polished: island fronts, feature walls. | The pore holds shadow, so raking light gives it depth that flat light removes. |
| 6 | H-74 | Very fine, unbroken vertical lines with a faint silver sheen. | Large uninterrupted planes where a join would show: reception fronts, lift lobbies. | Turns cool and metallic under directional light, warmer and quieter under diffuse. |
| 7 | H-80 | Dense swirling figure, close-packed eyes and rings, active across the full sheet. | One panel is enough — a feature door, a headboard, the back of a bar. | The figure moves as you move; the same sheet reads differently from two paces away. |
| 8 | H-42 | Fine straight grain with a subtle stripe, over a deep red-brown ground. | Warm rooms — libraries, dining panelling, furniture that should read as solid. | The red deepens under warm light and greys off under daylight; view it in both. |
| 9 | H-59 | Restless, wavy figure that swirls and doubles back across the width. | Best in short lengths where the movement can be read whole: drawer fronts, cabinet doors. | Light picks out the crests, so the figure appears to shift as the light moves. |
| 10 | H-16 | Cathedral figure in a cool grey, dropping to near-black below the split. | Dark schemes that still need grain: media walls, bar fronts, deep joinery. | Nearly reads as a solid dark until light rakes it and the grain comes up. |

## Alt text

Every sheet also carries alt text, which is separate from the three lines and
describes the **photograph** rather than selling the material — that is what it
is for. It names the two tones and the figure, e.g.

> Woodlark sheet H-80: dense swirling figure of close-packed eyes and rings
> across the whole sheet, olive-grey above the split and warmer olive-gold below.

These need the same factual check. They live alongside the lines in
`src/lib/sheets.ts`.

## Where to edit

All of it is in one file: **`src/lib/sheets.ts`**. Each sheet is one object with
`lines` (the three) and `alt`. Nothing else needs touching, and both the book and
the plain catalogue read from it, so a correction lands in both at once.
