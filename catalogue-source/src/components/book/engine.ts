import * as THREE from 'three';
import { PAGE_FRAG, PAGE_VERT } from './shaders';
import { SHEETS, sheetSrc, type Sheet } from '@/lib/sheets';
import { site } from '@/lib/site';
import { DEFAULT_ROOM, room as findRoom, type Room } from '@/lib/rooms';
import { withBase } from '@/lib/base';

/* ── Faces ───────────────────────────────────────────────────────────────────
 * A real book is made of leaves, and each leaf has two faces. Getting this
 * right rather than faking it is what gives the desktop spread a real spine:
 * when a leaf turns, its own back becomes the left-hand page.
 *
 * 14 faces = 7 leaves. The endpapers exist for the same reason they do in a
 * printed book — the cover needs somewhere to land.
 */
export type EngineFace =
  | { kind: 'cover' }
  | { kind: 'endpaper' }
  | { kind: 'backcover' }
  | { kind: 'colophon' }
  | { kind: 'sheet'; sheet: Sheet };

export const SPREAD_FACES: EngineFace[] = [
  { kind: 'cover' },
  { kind: 'endpaper' },
  ...SHEETS.map((sheet) => ({ kind: 'sheet' as const, sheet })),
  { kind: 'colophon' },
  { kind: 'backcover' },
];

/** Mobile drops the endpapers and the back cover — they are cost without payoff
 *  on a single-page view, and this audience is on mobile data. */
export const SINGLE_FACES: EngineFace[] = [
  { kind: 'cover' },
  ...SHEETS.map((sheet) => ({ kind: 'sheet' as const, sheet })),
  { kind: 'colophon' },
];

export type Layout = 'spread' | 'single';

/** The space the book deliberately leaves empty, in CSS pixels, so the overlay
 *  knows where the writing may go. */
export type Reserved = { top: number; bottom: number; right: number };

const PAGE_ASPECT = 2.0; // height / width — the tallest sheet in the pilot
const PAGE_H = 1.0;
const PAGE_W = PAGE_H / PAGE_ASPECT;

/** Portrait phone: sheet fills the viewport, all controls overlay it. Prototype
 *  toggle — flip to false to restore the copy-below-the-sheet layout. */
const MOBILE_FULL_BLEED = true;

const WALNUT_DEEP = '#1a120c';
const CREAM = '#f8f3eb';
const BRASS = '#c29a5f';

/* ── Texture streaming ───────────────────────────────────────────────────────
 * Two tiers per sheet: 320px so a page is never blank, then the full width.
 * Only the faces on or adjacent to the current spread are ever resident;
 * everything else is disposed. Before either tier lands, the page renders in
 * that sheet's own sampled average tone, which is why the book can open before
 * any texture has finished.
 */
const LOW_W = 320;

/**
 * The eager-preload tier. Every sheet is loaded once at this width the moment
 * the book mounts and is NEVER evicted — so once the opening sweep finishes,
 * turning to any page (even a jump to the end) shows that sheet instantly,
 * softly, with no wait, and the rolling full-width tier sharpens it as the
 * reader arrives. Small on purpose: 80 sheets resident at this width is a few
 * tens of MB of texture, which every target device can hold; the detail the
 * eye wants comes from the full tier layered on top.
 */
const PRELOAD_W = 256;
/** How many image requests may be in flight at once during the eager sweep. */
const PRELOAD_CONCURRENCY = 6;

/** Widths the optimiser is asked for. Shared with the plain catalogue so the two
 *  layers hit the same cache entries. */
const LADDER = [320, 480, 640, 720, 900, 1200] as const;

/**
 * The texture width a page actually needs, derived from how large that page is
 * on this screen rather than guessed from the device pixel ratio. A spread page
 * is only about 350 CSS px wide even on a large monitor, so asking for 1200 px
 * of sheet was buying nothing and costing a great deal on Indian mobile data.
 */
function fullWidth(pageWidthPx: number): number {
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string; saveData?: boolean };
  };
  const c = nav.connection;

  let cap = 1200;
  if (c?.saveData) cap = 480;
  else if (c?.effectiveType && /(^|-)2g$/.test(c.effectiveType)) cap = 480;
  else if (c?.effectiveType === '3g') cap = 640;

  const want = Math.ceil(pageWidthPx * Math.min(devicePixelRatio || 1, 2));
  return LADDER.find((w) => w >= want && w <= cap) ?? Math.min(cap, LADDER[LADDER.length - 1]);
}

type Slot = { tex: THREE.Texture; width: number };

class TextureStore {
  private slots = new Map<number, Slot>();
  private inflight = new Set<string>();
  private generated = new Map<number, THREE.Texture>();
  private loader = new THREE.TextureLoader();

  // The eager-preload tier: every sheet at PRELOAD_W, loaded once and kept for
  // the life of the book so no page ever waits on the network to first appear.
  private thumbs = new Map<number, THREE.Texture>();
  private thumbInflight = new Set<number>();
  // HTTP-cache warming for the full tier: an <img> per URL so the bytes are
  // already local when the rolling window asks for the GPU texture on approach.
  private warmed = new Set<string>();
  private warmImgs = new Set<HTMLImageElement>();
  // A tiny concurrency gate so the opening sweep doesn't fire ~160 requests at
  // once; it drip-feeds them in reading order behind the visible pages.
  private queue: Array<() => void> = [];
  private active = 0;

  constructor(
    private faces: EngineFace[],
    private renderer: THREE.WebGLRenderer,
    private onArrive: () => void,
  ) {
    this.loader.setCrossOrigin('anonymous');
  }

  /** Best texture currently held for a face: the full tier if it has landed,
   *  else the always-resident preload thumbnail, else nothing. */
  get(index: number): THREE.Texture | null {
    const face = this.faces[index];
    if (!face) return null;
    if (face.kind !== 'sheet') return this.generatedFor(index, face);
    return this.slots.get(index)?.tex ?? this.thumbs.get(index) ?? null;
  }

  widthOf(index: number): number {
    return this.slots.get(index)?.width ?? 1024;
  }

  /** Ask for a face at a given tier. Cheap to call every frame. */
  request(index: number, width: number): void {
    const face = this.faces[index];
    if (!face || face.kind !== 'sheet') return;
    const have = this.slots.get(index);
    if (have && have.width >= width) return;

    const key = `${index}:${width}`;
    if (this.inflight.has(key)) return;
    this.inflight.add(key);

    this.loader.load(
      sheetSrc(face.sheet, width),
      (tex) => {
        this.inflight.delete(key);
        const current = this.slots.get(index);
        if (current && current.width >= width) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        current?.tex.dispose();
        this.slots.set(index, { tex, width });
        this.onArrive();
      },
      undefined,
      () => {
        this.inflight.delete(key);
        // A failed sheet keeps its sampled tone. The plain catalogue below still
        // has the photograph, so nothing is lost outright.
      },
    );
  }

  /** Drop full-tier textures outside the window. The preload thumbnails
   *  (`thumbs`) are deliberately untouched — they are the no-wait floor. */
  keepOnly(indices: Set<number>): void {
    for (const [index, slot] of this.slots) {
      if (!indices.has(index)) {
        slot.tex.dispose();
        this.slots.delete(index);
      }
    }
  }

  /**
   * Eagerly bring the whole catalogue in ahead of the reader, so no page is
   * ever caught loading. Two passes, both drip-fed through the concurrency gate
   * in reading order:
   *   1. every sheet at PRELOAD_W → a resident GPU thumbnail (instant first
   *      appearance on any page, kept for the life of the book);
   *   2. every sheet at the full width → HTTP-cache warmed (an <img>), so when
   *      the rolling window asks for the full texture on approach the bytes are
   *      already local and it uploads within a frame instead of fetching.
   * Idempotent: a second call (e.g. after a layout rebuild) re-warms from cache
   * and skips thumbnails already held, so it is cheap to call again.
   */
  preloadAll(fullW: number): void {
    for (let i = 0; i < this.faces.length; i++) {
      if (this.faces[i].kind === 'sheet') this.enqueue((done) => this.loadThumb(i, done));
    }
    for (let i = 0; i < this.faces.length; i++) {
      const face = this.faces[i];
      if (face.kind === 'sheet') {
        this.enqueue((done) => this.warm(sheetSrc(face.sheet, fullW), done));
      }
    }
  }

  /** Load a face at PRELOAD_W into the always-resident thumbnail tier. */
  private loadThumb(index: number, done?: () => void): void {
    const face = this.faces[index];
    if (!face || face.kind !== 'sheet' || this.thumbs.has(index) || this.thumbInflight.has(index)) {
      done?.();
      return;
    }
    this.thumbInflight.add(index);
    this.loader.load(
      sheetSrc(face.sheet, PRELOAD_W),
      (tex) => {
        this.thumbInflight.delete(index);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        this.thumbs.set(index, tex);
        this.onArrive();
        done?.();
      },
      undefined,
      () => {
        this.thumbInflight.delete(index);
        done?.(); // a missing thumbnail just means that page waits for its full tier
      },
    );
  }

  /** Prime the browser's HTTP cache for a URL without touching the GPU. */
  private warm(url: string, done?: () => void): void {
    if (this.warmed.has(url)) {
      done?.();
      return;
    }
    this.warmed.add(url);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    this.warmImgs.add(img);
    const finish = () => {
      this.warmImgs.delete(img);
      done?.();
    };
    img.onload = finish;
    img.onerror = finish;
    img.src = url;
  }

  /** Concurrency gate: at most PRELOAD_CONCURRENCY tasks in flight. Each task
   *  receives a `done` callback it must call when its request settles. */
  private enqueue(task: (done: () => void) => void): void {
    this.queue.push(() => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this.active--;
        this.pump();
      };
      task(done);
    });
    this.pump();
  }

  private pump(): void {
    while (this.active < PRELOAD_CONCURRENCY && this.queue.length > 0) {
      const run = this.queue.shift()!;
      this.active++;
      run();
    }
  }

  private logo: HTMLImageElement | null = null;

  /** The brand logo arrives async. When it lands, the cover and colophon are
   *  regenerated with it in place of the placeholder emblem. */
  setLogo(img: HTMLImageElement): void {
    this.logo = img;
    for (const tex of this.generated.values()) tex.dispose();
    this.generated.clear();
    this.onArrive();
  }

  private generatedFor(index: number, face: EngineFace): THREE.Texture {
    const cached = this.generated.get(index);
    if (cached) return cached;
    const tex = new THREE.CanvasTexture(drawFace(face, this.logo));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.generated.set(index, tex);
    return tex;
  }

  dispose(): void {
    this.queue.length = 0;
    for (const img of this.warmImgs) {
      img.onload = null;
      img.onerror = null;
      img.src = '';
    }
    this.warmImgs.clear();
    for (const slot of this.slots.values()) slot.tex.dispose();
    for (const tex of this.thumbs.values()) tex.dispose();
    for (const tex of this.generated.values()) tex.dispose();
    this.slots.clear();
    this.thumbs.clear();
    this.generated.clear();
  }
}

/* ── Cover, endpapers and colophon ───────────────────────────────────────────
 * Drawn to a canvas rather than shipped as images: they are type on a flat
 * ground and must stay crisp at any size. The real Woodlark logo
 * (public/images/woodlark-logo.jpg — the same lockup the site uses) is drawn in
 * once it has loaded; a stroked-W emblem stands in until then / if it fails.
 */
function drawFace(face: EngineFace, logo?: HTMLImageElement | null): HTMLCanvasElement {
  const w = 900;
  const h = Math.round(w * PAGE_ASPECT);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  const cream = face.kind === 'colophon';
  g.fillStyle = cream ? CREAM : WALNUT_DEEP;
  g.fillRect(0, 0, w, h);

  // A whisper of vertical grain, so the cover has something for the light to
  // find. Layered sine bands rather than per-pixel noise: noise sharpens into
  // stripes once the relief term in the shader picks it up.
  g.save();
  const bands = [
    { period: 47, amp: cream ? 0.012 : 0.03, phase: 0.0 },
    { period: 113, amp: cream ? 0.008 : 0.022, phase: 1.7 },
    { period: 269, amp: cream ? 0.006 : 0.018, phase: 3.1 },
  ];
  for (let x = 0; x < w; x++) {
    let v = 0;
    for (const b of bands) v += Math.sin((x / b.period) * Math.PI * 2 + b.phase) * b.amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(x, 0, 1, h);
  }
  g.restore();

  const emblem = (cx: number, cy: number, size: number, colour: string) => {
    g.save();
    g.strokeStyle = colour;
    g.lineWidth = size * 0.055;
    g.strokeRect(cx - size / 2, cy - size / 2, size, size);
    g.fillStyle = colour;
    g.font = `400 ${size * 0.6}px "Cormorant Garamond", Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('W', cx, cy + size * 0.04);
    g.restore();
  };

  /**
   * The real logo, contained in a box centred at (cx, cy). On the dark cover it
   * sits on a cream card, like a printed bookplate, since the artwork has a
   * white ground; on the cream colophon it is drawn straight. Falls back to the
   * stroked-W emblem until the image has loaded.
   */
  const drawLogo = (cx: number, cy: number, boxW: number, onCard: boolean) => {
    const ready = logo && logo.complete && logo.naturalWidth > 0;
    if (!ready) {
      emblem(cx, cy, boxW * 0.34, onCard ? '#8a6a34' : BRASS);
      return;
    }
    const la = logo!.naturalWidth / logo!.naturalHeight;
    const lw = boxW;
    const lh = lw / la;
    if (onCard) {
      const pad = boxW * 0.1;
      const cw = lw + pad * 2;
      const ch = lh + pad * 2;
      const r = boxW * 0.035;
      g.save();
      g.fillStyle = '#f6f1e8';
      g.shadowColor = 'rgba(0,0,0,0.45)';
      g.shadowBlur = boxW * 0.06;
      g.shadowOffsetY = boxW * 0.02;
      roundRect(g, cx - cw / 2, cy - ch / 2, cw, ch, r);
      g.fill();
      g.restore();
      g.save();
      g.strokeStyle = 'rgba(194,154,95,0.4)';
      g.lineWidth = 2;
      roundRect(g, cx - cw / 2, cy - ch / 2, cw, ch, r);
      g.stroke();
      g.restore();
    }
    g.drawImage(logo!, cx - lw / 2, cy - lh / 2, lw, lh);
  };

  const centred = (text: string, y: number, font: string, colour: string, track = 0) => {
    g.save();
    g.fillStyle = colour;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (track) {
      const chars = [...text];
      const widths = chars.map((ch) => g.measureText(ch).width + track);
      const total = widths.reduce((a, b) => a + b, 0) - track;
      let x = w / 2 - total / 2;
      chars.forEach((ch, i) => {
        g.textAlign = 'left';
        g.fillText(ch, x, y);
        x += widths[i];
      });
    } else {
      g.fillText(text, w / 2, y);
    }
    g.restore();
  };

  if (face.kind === 'cover') {
    drawLogo(w / 2, h * 0.3, w * 0.46, true);
    g.strokeStyle = 'rgba(194,154,95,0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(w * 0.32, h * 0.475);
    g.lineTo(w * 0.68, h * 0.475);
    g.stroke();
    centred('HYBRID SERIES', h * 0.515, `400 ${w * 0.028}px "Inter", system-ui, sans-serif`, BRASS, w * 0.008);
    centred('An Italian collection', h * 0.57, `italic 400 ${w * 0.045}px "Cormorant Garamond", Georgia, serif`, 'rgba(248,243,235,0.78)');
    centred('of fine hybrid veneers', h * 0.607, `italic 400 ${w * 0.045}px "Cormorant Garamond", Georgia, serif`, 'rgba(248,243,235,0.78)');
    centred(site.sizes, h * 0.92, `400 ${w * 0.019}px "Inter", system-ui, sans-serif`, 'rgba(248,243,235,0.35)', w * 0.005);
  } else if (face.kind === 'colophon') {
    const ink = '#3a2c1e';
    drawLogo(w / 2, h * 0.23, w * 0.4, false);
    centred('Hybrid veneer', h * 0.37, `400 ${w * 0.02}px "Inter", system-ui, sans-serif`, 'rgba(58,44,30,0.7)');
    g.strokeStyle = 'rgba(58,44,30,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(w * 0.25, h * 0.42);
    g.lineTo(w * 0.75, h * 0.42);
    g.stroke();
    centred('The swatch you specify', h * 0.47, `italic 400 ${w * 0.042}px "Cormorant Garamond", Georgia, serif`, ink);
    centred('is the wall you receive.', h * 0.51, `italic 400 ${w * 0.042}px "Cormorant Garamond", Georgia, serif`, ink);
    centred(site.sizes, h * 0.61, `400 ${w * 0.021}px "Inter", system-ui, sans-serif`, 'rgba(58,44,30,0.65)');
    centred('Samples and enquiries', h * 0.69, `400 ${w * 0.018}px "Inter", system-ui, sans-serif`, 'rgba(58,44,30,0.5)', w * 0.004);
    centred(site.whatsappDisplay, h * 0.725, `400 ${w * 0.032}px "Cormorant Garamond", Georgia, serif`, ink);
    centred('woodlarkveneer.com', h * 0.88, `400 ${w * 0.019}px "Inter", system-ui, sans-serif`, 'rgba(58,44,30,0.4)');
  } else if (face.kind === 'endpaper') {
    g.fillStyle = 'rgba(248,243,235,0.05)';
    g.fillRect(0, 0, w, h);
    centred('THE HYBRID SERIES', h * 0.52, `400 ${w * 0.022}px "Inter", system-ui, sans-serif`, 'rgba(248,243,235,0.22)', w * 0.01);
  } else {
    emblem(w / 2, h * 0.5, w * 0.08, 'rgba(194,154,95,0.3)');
  }

  return c;
}

/** ctx.roundRect isn't in every target yet; this keeps it simple and portable. */
function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  ww: number,
  hh: number,
  r: number,
): void {
  const rr = Math.min(r, ww / 2, hh / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + ww, y, x + ww, y + hh, rr);
  g.arcTo(x + ww, y + hh, x, y + hh, rr);
  g.arcTo(x, y + hh, x, y, rr);
  g.arcTo(x, y, x + ww, y, rr);
  g.closePath();
}

/* ── Page mesh ───────────────────────────────────────────────────────────── */

function makePageMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PAGE_VERT,
    fragmentShader: PAGE_FRAG,
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uTurn: { value: 0 },
      uW: { value: PAGE_W },
      uH: { value: PAGE_H },
      uCurl: { value: 1.5 },
      uBow: { value: 0.035 },
      uSide: { value: 1 },

      uMapF: { value: null },
      uMapB: { value: null },
      uAspectF: { value: PAGE_ASPECT },
      uAspectB: { value: PAGE_ASPECT },
      uToneF: { value: new THREE.Color('#2a2118') },
      uToneB: { value: new THREE.Color('#2a2118') },
      uHasF: { value: 0 },
      uHasB: { value: 0 },
      uPageAspect: { value: PAGE_ASPECT },

      uLight: { value: new THREE.Vector3(0.9, 0.8, 1.7) },
      uLightColour: { value: new THREE.Vector3(1, 1, 1) },
      uCam: { value: new THREE.Vector3(0, 0, 3) },
      // FLAT: light and shadow are off by request. Ambient 1 + no specular + no
      // relief means each sheet renders as its true, unshaded photograph. See
      // FLAT_RENDER below.
      uAmbient: { value: 1 },
      uSpecStr: { value: 0 },
      uAlong: { value: 0.42 },
      uAcross: { value: 0.085 },
      uRelief: { value: 0 },
      uExposure: { value: 1 },

      uShadow: { value: new THREE.Vector2(0, 0) },
      uShadowDir: { value: 1 },
      uGutter: { value: 0 },
      uTexel: { value: 1 / 900 },
      uFade: { value: 1 },
    },
  });
}

function applyFace(
  mat: THREE.ShaderMaterial,
  store: TextureStore,
  faces: EngineFace[],
  index: number,
  side: 'F' | 'B',
): void {
  const face = faces[index];
  const u = mat.uniforms;
  if (!face) {
    u[`uHas${side}`].value = 0;
    u[`uMap${side}`].value = null;
    (u[`uTone${side}`].value as THREE.Color).set('#12100c');
    return;
  }
  const tone =
    face.kind === 'sheet'
      ? face.sheet.tone
      : face.kind === 'colophon'
        ? CREAM
        : WALNUT_DEEP;
  (u[`uTone${side}`].value as THREE.Color).set(tone);
  u[`uAspect${side}`].value = face.kind === 'sheet' ? face.sheet.aspect : PAGE_ASPECT;

  const tex = store.get(index);
  u[`uMap${side}`].value = tex;
  u[`uHas${side}`].value = tex ? 1 : 0;
  if (tex && side === 'F') u.uTexel.value = 1 / Math.max(256, store.widthOf(index));
}

/* ── The engine ──────────────────────────────────────────────────────────── */

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  layout: Layout;
  reducedMotion: boolean;
  room?: Room;
  onNeedsRender: () => void;
};

export class BookEngine {
  readonly faces: EngineFace[];
  readonly turns: number;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  private group = new THREE.Group();
  private store: TextureStore;

  private left: THREE.Mesh;
  private right: THREE.Mesh;
  private turning: THREE.Mesh;

  private progress = 0;
  private layout: Layout;
  private reduced: boolean;
  private room: Room = findRoom(DEFAULT_ROOM);
  private light = new THREE.Vector3(0.9, 0.8, 1.7);
  /** How wide one page actually is on screen, in CSS px. Drives texture choice. */
  private pageWidthPx = 360;
  /** The eager whole-catalogue preload is kicked off once, on first resize. */
  private preloadStarted = false;

  constructor(opts: EngineOptions) {
    this.layout = opts.layout;
    this.reduced = opts.reducedMotion;
    this.faces = opts.layout === 'spread' ? SPREAD_FACES : SINGLE_FACES;
    this.turns = opts.layout === 'spread' ? this.faces.length / 2 : this.faces.length - 1;

    this.renderer = new THREE.WebGLRenderer({
      canvas: opts.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.store = new TextureStore(this.faces, this.renderer, opts.onNeedsRender);

    // The real Woodlark logo for the cover and colophon. Same-origin (served
    // from the app's own /images), so it never taints the canvas. On load the
    // store regenerates those two faces with it.
    const logo = new Image();
    logo.onload = () => this.store.setLogo(logo);
    logo.src = withBase('/images/woodlark-logo.jpg');

    // x from 0 (spine) to PAGE_W. Enough segments across for a smooth arc; the
    // vertical only needs a few, since the sag is a gentle quadratic.
    const geo = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 56, 10);
    geo.translate(PAGE_W / 2, 0, 0);

    this.left = new THREE.Mesh(geo, makePageMaterial());
    this.right = new THREE.Mesh(geo, makePageMaterial());
    this.turning = new THREE.Mesh(geo, makePageMaterial());

    (this.left.material as THREE.ShaderMaterial).uniforms.uSide.value = -1;
    this.left.position.z = 0;
    this.right.position.z = 0;
    this.turning.position.z = 0.0015; // the turning leaf sits on top of the stack
    this.turning.renderOrder = 2;

    this.group.add(this.left, this.right, this.turning);
    this.scene.add(this.group);
    this.camera.position.set(0, 0, 3);
    if (opts.room) this.setRoom(opts.room);
  }

  /**
   * Swap the lighting condition. Every value that differs between rooms lives
   * here, so a new room is a data change rather than a code change.
   */
  setRoom(next: Room): void {
    // FLAT render: the sheets are shown unshaded, so a room now only supplies the
    // surround colour (applied in CSS), not any lighting. Uniforms are held flat.
    this.room = next;
    for (const mesh of [this.left, this.right, this.turning]) {
      const u = (mesh.material as THREE.ShaderMaterial).uniforms;
      u.uAmbient.value = 1;
      u.uSpecStr.value = 0;
      u.uRelief.value = 0;
      (u.uLightColour.value as THREE.Vector3).set(1, 1, 1);
    }
  }

  setProgress(p: number): void {
    this.progress = Math.max(0, Math.min(this.turns, p));
  }

  /**
   * Frames the book so the writing always has somewhere to live.
   *
   * On a spread the three lines sit in the side margins, so the book is fitted
   * to leave a real gutter either side. On a single page they sit underneath,
   * so a band of the viewport is reserved at the bottom and the book is fitted
   * above it. Either way the copy never has to be laid over a sheet, which is
   * what was dimming the photographs.
   *
   * @returns the reserved bottom band, in CSS pixels, for the overlay to use.
   */
  resize(w: number, h: number, dpr: number): Reserved {
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;

    const spread = this.layout === 'spread';
    // Portrait phone goes full-bleed: the sheet fills the viewport and every
    // control overlays it (see MOBILE_FULL_BLEED). Elsewhere a little air is
    // kept at the edges.
    const portrait = !spread && w / h <= 1.15;
    const fullBleed = portrait && MOBILE_FULL_BLEED;
    const air = fullBleed ? 1.0 : 1.06;
    const contentW = (spread ? PAGE_W * 2 : PAGE_W) * air;
    const contentH = PAGE_H * air;

    // Where the writing goes, and therefore what the book is allowed to fill.
    // A spread keeps a gutter either side; a single page in landscape gives the
    // writing a column beside it; a portrait phone (full-bleed) reserves nothing
    // and floats the copy over the sheet.
    const topBar = fullBleed ? 0 : 52;
    let bottom = 0;
    let right = 0;
    let gutter: number;

    if (spread) {
      gutter = Math.min(320, Math.max(150, w * 0.22));
    } else if (!portrait) {
      right = Math.round(Math.min(Math.max(w * 0.34, 260), 420));
      gutter = w * 0.05;
    } else if (fullBleed) {
      gutter = 0;
    } else {
      bottom = Math.round(Math.min(h * 0.3, 290));
      gutter = w * 0.06;
    }

    const t = Math.tan((this.camera.fov * Math.PI) / 360);
    const usableH = Math.max(1, h - bottom - topBar);
    const usableW = Math.max(1, w - right - 2 * gutter);

    const d = Math.max(
      (contentH / 2 / t) * (h / usableH),
      (contentW / 2 / (t * this.camera.aspect)) * (w / usableW),
    );
    this.camera.position.z = d;

    // Recentre on the usable area, so the book sits in the space left for it
    // rather than in the middle of the whole viewport. Moving the camera one way
    // moves the book the other, hence the signs.
    const worldPerPx = (2 * d * t) / h;
    this.camera.position.y = ((topBar - bottom) / 2) * worldPerPx;
    this.camera.position.x = (right / 2) * worldPerPx;
    this.camera.updateProjectionMatrix();

    // On-screen width of a single page, which is what the textures are sized to.
    this.pageWidthPx = (PAGE_W / (2 * d * t * this.camera.aspect)) * w;

    // Kick off the eager preload once the page size (and therefore the full
    // width) is known, so the whole catalogue is pulled in ahead of the reader
    // rather than page-by-page under them. Once only per engine.
    if (!this.preloadStarted) {
      this.preloadStarted = true;
      this.store.preloadAll(fullWidth(this.pageWidthPx));
    }

    return { bottom, right, top: topBar };
  }

  /**
   * @param time  ms, monotonic
   * @param intro 0..1 — the opening rake across the cover
   */
  render(_time: number, _intro = 1): void {
    // FLAT: time/intro no longer drive anything — light, shadow and the opening
    // rake-in are all off. Kept in the signature so the caller's frame loop is
    // untouched.
    const spread = this.layout === 'spread';
    const li = Math.min(Math.floor(this.progress), this.turns - 1);
    const f = this.progress - li;

    // FLAT: light and shadow are off. The sheets render unshaded, so the light
    // is fixed and does nothing — there is no rake, no drift, no fold highlight.
    this.light.set(0, 0, 3);

    // A closed book sits centred; an open one straddles the spine. Sliding the
    // whole group during the first and last turn is what makes it read as
    // opening out rather than as pages appearing beside a fixed edge.
    const camWorld = this.camera.position;
    this.group.position.x = spread
      ? (-PAGE_W / 2) * (1 - Math.min(1, this.progress)) +
        (PAGE_W / 2) * Math.max(0, Math.min(1, this.progress - (this.turns - 1)))
      : -PAGE_W / 2;

    /* ── Which faces are where ─────────────────────────────────────────── */
    let leftFront: number, rightFront: number, turnFront: number, turnBack: number;
    if (spread) {
      turnFront = li * 2;
      turnBack = li * 2 + 1;
      leftFront = li * 2 - 1; // the previous leaf's back, now lying on the left
      rightFront = li * 2 + 2; // the next leaf's front, revealed underneath
    } else {
      turnFront = li;
      turnBack = li; // a sheet of veneer is the same material on both faces
      leftFront = -1;
      rightFront = li + 1;
    }

    this.left.visible = spread && leftFront >= 0;
    // The right mesh is the page revealed UNDERNEATH the turning leaf, so it is
    // only wanted once a turn is actually under way. Keeping it visible at rest
    // was harmless while every page was the same height, but now that each page
    // takes its sheet's own aspect a shorter turning leaf would let the taller
    // page beneath it peek out around its edges. Show it only while turning.
    this.right.visible = rightFront < this.faces.length && f > 0.01;

    const lm = this.left.material as THREE.ShaderMaterial;
    const rm = this.right.material as THREE.ShaderMaterial;
    const tm = this.turning.material as THREE.ShaderMaterial;

    if (this.left.visible) applyFace(lm, this.store, this.faces, leftFront, 'F');
    if (this.right.visible) applyFace(rm, this.store, this.faces, rightFront, 'F');
    applyFace(tm, this.store, this.faces, turnFront, 'F');
    applyFace(tm, this.store, this.faces, turnBack, 'B');

    // Fit each page's quad to the exact aspect of the sheet on it, so the
    // photograph fills the page edge to edge. The alternative — a fixed page
    // shape with the leftover sliver painted in the sheet's average tone —
    // leaves a visible band on these two-tone sheets (one average tone cannot
    // match both a light top edge and a dark bottom edge), which is the margin
    // the client flagged. This crops nothing (the badge always survives) and
    // stretches nothing (the grain is never distorted): the quad simply takes
    // the picture's proportions. Non-sheet faces (cover, colophon) keep
    // PAGE_ASPECT, which is what their artwork is drawn at.
    const aspectOf = (index: number): number => {
      const face = this.faces[index];
      return face && face.kind === 'sheet' ? face.sheet.aspect : PAGE_ASPECT;
    };
    const fitPage = (mesh: THREE.Mesh, mat: THREE.ShaderMaterial, aspect: number): void => {
      mesh.scale.y = aspect / PAGE_ASPECT; // quad height so quad aspect === image aspect
      mat.uniforms.uPageAspect.value = aspect; // shader then fills 1:1, no letterbox
    };
    fitPage(this.left, lm, aspectOf(leftFront));
    fitPage(this.right, rm, aspectOf(rightFront));
    // The turning leaf shows its front until it passes vertical, then its back;
    // switch the fit at the midpoint, where the leaf is edge-on and the change
    // cannot be seen.
    fitPage(this.turning, tm, aspectOf(f < 0.5 ? turnFront : turnBack));

    /* ── The turn ──────────────────────────────────────────────────────── */
    tm.uniforms.uTurn.value = f;
    tm.uniforms.uCurl.value = this.reduced ? 0.2 : 1.55;
    tm.uniforms.uBow.value = this.reduced ? 0 : 0.04;
    lm.uniforms.uTurn.value = 0;
    rm.uniforms.uTurn.value = 0;

    /* ── Single page: the leaf lifts, sweeps off, and is gone ────────────
     * A phone has room for one sheet, not a spread. Hinged at its spine the
     * turning leaf would swing out and sit as a second page filling the left
     * half of the screen — a cramped two-page book. Instead, on a single-page
     * layout the leaf is carried off the left edge and its tail is faded out as
     * it passes vertical, so it reads as a sheet lifted off the stack and taken
     * away (which is also the sound). The next page is already centred
     * underneath, so nothing shifts to fill the gap.
     *
     * Both values are 0 / 1 at f=0, so the resting page — which IS the turning
     * leaf at rest — is untouched, full and centred. Desktop (spread) is reset
     * every frame and never slides or fades.
     */
    if (spread) {
      this.turning.position.x = 0;
      tm.uniforms.uFade.value = 1;
    } else {
      this.turning.position.x = -smooth(f, 0.12, 1) * PAGE_W * 1.5;
      tm.uniforms.uFade.value = 1 - smooth(f, 0.5, 0.92);
    }

    // FLAT: no cast shadow, no spine gutter shadow — those are lighting effects.
    for (const m of [lm, rm, tm]) {
      (m.uniforms.uShadow.value as THREE.Vector2).set(0, 0);
      m.uniforms.uGutter.value = 0;
    }

    /* ── Common uniforms ───────────────────────────────────────────────── */
    // Exposure is a flat 1 — no rake-in from darkness, since the opening light
    // effect is off too.
    for (const m of [lm, rm, tm]) {
      (m.uniforms.uLight.value as THREE.Vector3).copy(this.light);
      (m.uniforms.uCam.value as THREE.Vector3).copy(camWorld);
      m.uniforms.uExposure.value = 1;
    }

    this.streamTextures(li, spread);
    this.renderer.render(this.scene, this.camera);
  }

  /** Residency: the visible faces at full width, their neighbours at 320. */
  private streamTextures(li: number, spread: boolean): void {
    const full = fullWidth(this.pageWidthPx);
    const visible = spread
      ? [li * 2 - 1, li * 2, li * 2 + 1, li * 2 + 2]
      : [li, li + 1];
    const near = spread
      ? [li * 2 - 3, li * 2 - 2, li * 2 + 3, li * 2 + 4]
      : [li - 1, li + 2];

    const keep = new Set<number>();
    for (const i of visible) {
      if (i < 0 || i >= this.faces.length) continue;
      keep.add(i);
      this.store.request(i, LOW_W);
      this.store.request(i, full);
    }
    for (const i of near) {
      if (i < 0 || i >= this.faces.length) continue;
      keep.add(i);
      this.store.request(i, LOW_W);
    }
    this.store.keepOnly(keep);
  }

  dispose(): void {
    this.store.dispose();
    for (const mesh of [this.left, this.right, this.turning]) {
      (mesh.material as THREE.ShaderMaterial).dispose();
    }
    this.left.geometry.dispose();
    this.renderer.dispose();
  }
}

function smooth(x: number, a: number, b: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1e-6)));
  return t * t * (3 - 2 * t);
}
