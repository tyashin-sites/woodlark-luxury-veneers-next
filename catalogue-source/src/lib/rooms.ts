/**
 * Three rooms to hold the book in.
 *
 * These are offered as design options, but they are not three skins on the same
 * idea — they are three lighting conditions, which for this product is a real
 * distinction rather than a cosmetic one. The catalogue's own copy already
 * promises it ("The red deepens under warm light and greys off under daylight;
 * view it in both"), and a specifier choosing a veneer for a north-facing
 * boardroom is asking exactly that question.
 *
 * So whichever one Woodlark picks as the default, there is a case for keeping
 * the other two as a permanent control rather than deleting them.
 *
 * ── Colour fidelity ─────────────────────────────────────────────────────────
 * `Daylight` is the neutral reference: its light is white and its surround is
 * pale, so a sheet renders within a few percent of the photograph. `Gallery` is
 * also neutral in hue but sits on a dark surround, which changes how the eye
 * reads the tone even though the pixels are close to true. `Evening` is warm on
 * purpose and is *not* colour-true — it is there to answer "what happens to this
 * under a 2700K downlight", which is a question worth being able to ask.
 */

export type RoomId = 'gallery' | 'daylight' | 'evening';

export type Room = {
  id: RoomId;
  name: string;
  /** One line for whoever is choosing. */
  note: string;
  /** Whether a sheet renders true to the photograph in this room. */
  colourTrue: boolean;

  /* ── The room around the book ── */
  page: string; // html background
  body: string; // body background
  ink: string; // primary overlay text
  inkSoft: string; // secondary overlay text
  accent: string; // code, marks, CTAs
  /** rgb triple used for the local scrim behind the margin copy. */
  scrim: string;

  /* ── The light in it ── */
  ambient: number;
  spec: number;
  relief: number;
  exposure: number;
  lightColour: [number, number, number];
  /** Centre of the light's slow drift, in world units. */
  lightBase: [number, number, number];
  /** How far it wanders. 0 holds it still. */
  drift: number;
  gutter: number;
};

export const ROOMS: Room[] = [
  {
    id: 'gallery',
    name: 'Gallery',
    note: 'Near-darkness, one raking light. The most dramatic; the sheet is the only thing lit.',
    colourTrue: false,
    page: '#060504',
    body: 'radial-gradient(115% 85% at 50% 44%, #241a10 0%, #120d08 58%, #060504 100%)',
    ink: '#f8f3eb',
    inkSoft: 'rgba(248, 243, 235, 0.72)',
    accent: '#c29a5f',
    scrim: '5, 4, 3',
    ambient: 0.66,
    spec: 0.17,
    relief: 1.15,
    exposure: 1,
    lightColour: [1, 1, 1],
    lightBase: [0, 0.45, 1.5],
    drift: 1,
    gutter: 0.055,
  },
  {
    id: 'daylight',
    name: 'Daylight',
    note: 'A pale, even studio. Neutral surround and white light — the truest reading of colour.',
    colourTrue: true,
    page: '#efece6',
    body: 'radial-gradient(120% 90% at 50% 38%, #ffffff 0%, #f4f1ea 55%, #e4dfd4 100%)',
    ink: '#1a120c',
    inkSoft: 'rgba(26, 18, 12, 0.68)',
    accent: '#8a6a34',
    scrim: '244, 241, 234',
    // A bright room fills the shadows, so the light does less of the work and
    // the photograph does more. Less specular, because diffuse light has no
    // single source to catch.
    ambient: 0.86,
    spec: 0.08,
    relief: 0.8,
    exposure: 1.02,
    lightColour: [0.99, 0.995, 1],
    lightBase: [0, 0.7, 1.9],
    drift: 0.45,
    gutter: 0.03,
  },
  {
    id: 'evening',
    name: 'Evening',
    note: 'A warm lamp in a mid-tone room. Deliberately not colour-true — this is the 2700K question.',
    colourTrue: false,
    page: '#1b1611',
    body: 'radial-gradient(120% 88% at 50% 46%, #4a3a29 0%, #2b211a 55%, #16110d 100%)',
    ink: '#f6ece0',
    inkSoft: 'rgba(246, 236, 224, 0.7)',
    accent: '#d8a765',
    scrim: '22, 17, 13',
    ambient: 0.6,
    spec: 0.24,
    relief: 1.3,
    exposure: 1.02,
    lightColour: [1, 0.9, 0.76],
    lightBase: [0, 0.35, 1.35],
    drift: 1.25,
    gutter: 0.07,
  },
];

export const DEFAULT_ROOM: RoomId = 'gallery';

export function room(id: string | null | undefined): Room {
  return ROOMS.find((r) => r.id === id) ?? ROOMS[0];
}

/** Paints the room onto the document, for everything outside the canvas. */
export function applyRoomCss(r: Room): void {
  const s = document.documentElement.style;
  s.setProperty('--room-page', r.page);
  s.setProperty('--room-body', r.body);
  s.setProperty('--ink', r.ink);
  s.setProperty('--ink-soft', r.inkSoft);
  s.setProperty('--accent', r.accent);
  s.setProperty('--scrim-rgb', r.scrim);
  document.documentElement.dataset.room = r.id;
}
