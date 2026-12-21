# Woodlark — The Light Room

The pilot of Woodlark Veneer's digital flipbook catalogue. Ten sheets from the
Hybrid Series, a cover and a colophon. Standalone for now; it folds into
woodlarkveneer.com later, replacing the PDF on `/catalog`.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

---

## The concept

One conceit, carried the whole way: **the book is not a book, it is a room with a
single moving light, and each page is a veneer sheet held up in it.**

Everything in the rendering follows from that, which is what stops it becoming a
pile of effects:

- There is exactly **one light**, and it is a real position in the scene. It
  rakes once across the cover on opening, is pulled toward the fold during a
  turn, and drifts slowly on a held page — which is why a sheet never settles
  into looking like a flat photograph.
- The turning page is **genuinely bent**: an arc of real curvature that preserves
  its own length, with normals derived from that geometry. The fold catches
  light because it is bent, not because a gradient was painted on it.
- The specular lobe is **anisotropic, stretched along the grain**. That is what
  makes veneer read as veneer rather than as paper — the sheen sits as a band
  running across the grain and travels as the light moves.
- A faint relief normal is derived from **each photograph's own luminance**, so
  the figure itself takes the light.

The five beats are Open, Turn, Hold, Enter, Take. Enter is deliberately a stub
(see below).

## Running order

Editorial, not numeric. The run opens on the quietest, palest sheet, warms
through the middle, places the one loud burl as a late crescendo, then closes
down into near-black:

> H-30 · H-1 · H-14 · H-49 · H-13 · H-74 · **H-80** · H-42 · H-59 · H-16

On a desktop spread these pair into leaves, so the pairings are part of the
design — H-74 (silvered, near-figureless) sits opposite H-80 (the burl), which is
the sharpest contrast in the pilot.

---

## The two layers

**This is the part that is not negotiable.** Woodlark was recovered from a
noindex incident; a catalogue that is invisible to Google or blank on an older
Android is a failure regardless of how it looks.

| Layer | What it is | Needs |
|---|---|---|
| Base | `PlainCatalogue` — server-rendered HTML, real `<img>` with real alt text, the writing in the markup | nothing |
| Enhancement | The WebGL book | JS + WebGL + a texture size ≥ 2048 |

The base layer is the whole page as far as a crawler, a text browser or a device
without WebGL is concerned. `BookMount` decides at runtime whether the reader can
have the book, and only then does the plain layer step aside. Any failure — no
WebGL, no context, an exception during setup — leaves the reader on the plain
catalogue rather than on a black screen.

Three routes, so indexing never depends on a crawler correctly interpreting a
progressive enhancement:

- `/` — the book, with the complete plain catalogue server-rendered underneath.
- `/sheets` — the same catalogue, permanently plain, no client JavaScript of its
  own at all.
- `/sheets/<code>` — one statically generated page per sheet, with `Product`
  structured data. This is how a specifier actually works: they send a client a
  link to H-42, not a ninety-page catalogue. It is also the only way the
  catalogue earns search traffic of its own.

The book keeps `#H-42` in the address bar as you read, so any spread can be
shared and re-opened in place.

### Indexing switch

The pilot is **noindex** while the design is under review. One variable flips
both the `robots` meta tag and `/robots.txt` together, so they can never
disagree:

```bash
WOODLARK_INDEX=true    # set this on the deploy that moves to woodlarkveneer.com/catalogue
WOODLARK_BASE_URL=https://woodlarkveneer.com
```

---

## Sound

Ships **muted**. Browsers block autoplay, and an architect opening this in an
open-plan studio must not be ambushed. The control is honest, states which mode
it is in, and the choice is remembered for the session (`sessionStorage`, not
`localStorage` — a new visit starts silent again). Sound never carries
information on its own; every turn it marks is also visible on screen.

Android also gets ~8 ms of haptic on the fold, tied to the same switch, because a
phone buzzing unexpectedly is the same ambush as a phone making a noise. iOS
Safari has no `vibrate()` and it degrades to nothing.

### Swapping in the real recording — the seam

The placeholder is synthesised in [`src/lib/turn-cue.ts`](src/lib/turn-cue.ts),
kept in its own dependency-free module so the exact graph that ships can also be
rendered offline and measured. It is deliberately unmusical, and it is a
placeholder.

It is built to be a rustle rather than an impact, which are objectively
different things: no energy at all below ~1.2 kHz, a spectral centroid around
4 kHz, an attack of tens of milliseconds rather than under five, and a granular
envelope, because a sheet separates in hundreds of small releases rather than
one event. An earlier version layered a low sine under the noise "to give it
weight" — a 126 Hz tone with a 12 ms attack is not a page turn, it is a hammer
hitting a nail, and it sounded like one. There is no low-frequency content in it
now and the high-pass floor is there to keep it that way.

`brightness` (0 warmer and thicker, 1 drier and thinner; default 0.5) is the one
tuning knob worth touching — it moves the high-pass floor and the low-pass
ceiling together, which is the only pair of numbers that meaningfully changes the
character.

**To replace it, drop a file at `public/audio/page-turn.wav`.** Nothing else
changes — `src/lib/sound.ts` probes for that file once and silently keeps the
placeholder if it is not there.

The intent is a **real sheet lifted off a stack, recorded at Woodlark** — not a
stock page-flip; anyone in this trade will know the difference. Target 150–350 ms,
mono, 48 kHz, trimmed hard at both ends, peak around −6 dBFS. Record several
lifts and keep the driest: room reverb fights the ambience the book already has.

---

## Performance

Measured against the production build on emulated **slow 3G (400 kbps, 400 ms
RTT)**, which is roughly what this audience arrives on:

| | |
|---|---|
| Server HTML — the catalogue is readable here | **1.0 s** |
| Book on screen | 11.4 s |
| Sheet bytes to that point | 212 KB |
| Sheet bytes, cover to colophon, whole book | **378 KB** |
| `/sheets`, no JavaScript, phone, everything loaded | 636 KB |
| JS heap after a full read-through | 6 MB |
| First Load JS (base page) | 116 KB — three.js is a separate lazy chunk |

The gap between 1.0 s and 11.4 s is the point, not a defect: the reader has a
complete, readable catalogue for the whole of it. The book is only swapped in
once its chunk has fully resolved — an earlier version handed over as soon as it
*started* loading, which bought a smaller number in this table at the cost of
several seconds of black screen.

How that is achieved:

- **Only neighbouring pages are resident.** The four faces on the current spread
  are held at full width, their neighbours at 320 px, and everything else is
  disposed. A full read-through never holds more than a handful of textures.
- **Texture width is derived from the page's actual on-screen size**, not guessed
  from the device pixel ratio. A spread page is only ~350 CSS px wide even on a
  large monitor, so asking for 1200 px of sheet bought nothing and cost a great
  deal. This alone halved the whole-book payload.
- **The book opens before textures finish.** Every page renders in that sheet's
  own average tone, sampled from the real photograph, so a sheet is never a grey
  box or a white flash — it arrives already the right colour and sharpens.
- **`saveData` and `effectiveType` are respected**, capping requested widths on
  2G/3G.
- On a slow connection the plain catalogue is readable seconds before the book's
  code arrives. **If the reader has already started reading it, they keep it** —
  replacing the page under someone mid-scroll is worse than not showing them the
  book. "Read it as a book" in the colophon is the way back.

Full-resolution originals (3–8 MB each) are never handed to a browser. Everything
goes through the platform optimiser with an explicit width and `f=auto`, which
negotiates AVIF/WebP and falls back to JPEG.

## Colour fidelity

Woodlark's pitch is repeatability, so a sheet that renders half a stop dark is a
commercial problem, not a cosmetic one. The rendered pages are measured against
the source photographs and track them within about ±8% across the full height.

Two things this depends on, both easy to break:

1. Lighting is computed in linear space and the fragment shader **must** end with
   `#include <tonemapping_fragment>` and `#include <colorspace_fragment>`. A raw
   `ShaderMaterial` gets none of three's built-in output chunks; without them
   every sheet ships at roughly half its true luminance with the blues crushed
   hardest.
2. **No scrim is ever laid over a sheet.** The margin copy carries its own local
   backdrop that fades out well inside its own box. An earlier full-width
   gradient across the foot of the viewport was dimming the lower third of every
   page.

If either regresses, `scripts/` is not the place to look — re-measure by sampling
the rendered page against `src/lib/sheets.ts`'s recorded tones.

### Sampled tones

`tone`, `toneUpper`, `toneLower` and `split` in `src/lib/sheets.ts` were measured
from the actual photographs (the badge corner excluded from the average). They
drive the load placeholders and the letterbox fill. If a sheet is re-shot, they
need re-measuring.

---


## Review mode — the choosing tools (removable)

This pilot ships with a **Review** tab (right edge) holding two selectors, so
Woodlark can pick rather than be told. Neither is part of the finished
catalogue. All of it is behind one flag — `NEXT_PUBLIC_WOODLARK_REVIEW` — and
`src/lib/review.ts` documents the exact steps to take it out after sign-off.

**Five page-turn sounds.** `Lift` (the reference), `Crisp`, `Soft`, `Sweep`,
`Hush`. Pressing a name turns sound on and plays it. All five are the same
event — a sheet off a stack — and none has any energy below ~1.2 kHz, so none of
them is the hammer-on-a-nail the first attempt was. They live in
`src/lib/cue-presets.ts`; keep the chosen one and delete the rest.

**Three rooms.** `Gallery` (near-dark, one raking light — the current default and
the most dramatic), `Daylight` (a pale, neutral, colour-true studio) and
`Evening` (a warm 2700K lamp, deliberately *not* colour-true). These are three
lighting conditions rather than three skins, and veneer genuinely reads
differently in each — the catalogue's own copy promises exactly this ("view it
in both"). So there is a real case for keeping the switch as a permanent control
rather than deleting two rooms; that is a design call, noted in `src/lib/rooms.ts`.

## Look closer

Tapping a sheet — or "Look closer" in the margin — opens a full-screen viewer on
the **2000 px camera original** (the most the platform optimiser will serve),
which is real grain the book at ~350 px a page never shows. Pinch, scroll or
double-tap to magnify; drag to move; arrow keys and +/- work too.

It carries a **scale bar** that reports the true size on the sheet ("≈ 50 mm"),
because magnifying without saying by how much tells a specifier nothing. The bar
is derived from `sheetPhotoWidthMm` in `src/lib/site.ts` — currently 1219 mm on
the assumption that each photo shows a whole 4 ft sheet, labelled "≈" until
Woodlark confirms it. That one number is the only thing to change if the
assumption is wrong.

## The CTAs, in Woodlark's voice

Written as Woodlark the manufacturer, not as the technology vendor. The button
that stands a sheet up in a room says **"See it in your space"**, and the panel
talks about walking around the veneer at full size before specifying it —
Thridify is never named, because a customer is buying veneer, not software. The
panel reads **"Coming shortly"** rather than "placeholder / not wired". The
zoom's own action is **"Look closer"**. If any of these should be Woodlark's own
words instead, they are all in `src/components/book/Book.tsx` and `Zoom.tsx`.

## Accessibility

- **Arrow keys** (and PageUp/PageDown/Home/End) turn pages; the on-screen arrows
  do the same thing.
- **Real alt text per sheet**, describing the photograph rather than selling the
  material.
- **`prefers-reduced-motion`** removes the opening rake, fixes the light, drops
  the curl to almost nothing and takes the page position directly from the scroll
  instead of easing into it. The render loop is also allowed to idle, so a static
  frame is the correct output rather than a wasted one.
- **Focus is visible** throughout, in brass against the dark room.
- A polite live region announces which sheets are showing, so **sound is never
  the sole carrier of information**.
- The plain catalogue is one link away at all times, and is itself fully
  keyboard-navigable with no canvas involved.

---

## One image per page

Every page carries exactly one sheet. Desktop shows a two-page spread with a real
spine — the book is modelled as leaves with two faces each, so when a leaf turns
its own back becomes the left-hand page. Mobile shows one full-bleed sheet; the
geometry changes rather than the pages shrinking.

Sheets are fitted **inside** the page (contain, never cover) and the sliver of
letterbox is filled with that sheet's own tone. Woodlark asked for each sheet
shown whole, so the maroon code badge in the top-right corner is never cropped —
which is also why no branding is added to the pages: **each page identifies
itself.** The Woodlark emblem appears on the cover and the colophon only.

The cover, endpapers and colophon are drawn to a canvas rather than shipped as
images, which keeps the pilot at zero binary assets. **The emblem there is a
stand-in** — a brass-stroked square with a serif W — and should be replaced with
Woodlark's real mark before this goes to anyone outside the review.

---

## What is deliberately not done

- **Thridify is not wired.** Tapping a sheet is a real gesture with a real target
  and opens a stub panel that says what will be there. `Book.tsx` → the `enter`
  state is the whole integration point.
- **Only ten sheets.** The other 64 scale up by adding entries to
  `src/lib/sheets.ts`; nothing else is sized to ten. The book's leaf count,
  scroll length and streaming window are all derived.
- **The copy is a draft.** See **`COPY-DRAFT.md`** — it is marked for Woodlark's
  factual review, and no species, provenance or technical claim has been invented.
- **Read-through analytics.** Worth adding through YOM once the design is signed
  off; the events (which sheets are dwelt on, which are marked, which are shared)
  are the ones Woodlark would use to decide what to manufacture.

## Layout

```
src/
  app/
    page.tsx              /            book + server-rendered plain catalogue
    sheets/page.tsx       /sheets      permanently plain, no client JS
    sheets/[code]/        /sheets/h-42 one static page per sheet
    robots.ts sitemap.ts  indexing, behind WOODLARK_INDEX
  components/
    BookMount.tsx         the gate between the two layers
    PlainCatalogue.tsx    the base layer
    book/
      Book.tsx            scroll, keyboard, sound, marks, deep links, overlay
      engine.ts           scene, leaves, texture streaming, framing, the light
      shaders.ts          the curl, the anisotropic sheen, the relief
  lib/
    sheets.ts             the ten sheets: URLs, tones, aspects, alt, copy  ← edit here
    sound.ts              the cue, and the seam for the real recording
    site.ts               WhatsApp number, sizes, the repeatability line
```
