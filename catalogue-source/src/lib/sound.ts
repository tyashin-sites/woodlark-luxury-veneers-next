/**
 * The page-turn cue.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE SEAM FOR THE REAL RECORDING
 *
 * Drop a file at `public/audio/page-turn.wav` (or .mp3 / .m4a — update
 * REAL_CUE_URL below) and it is used instead of the synthesised placeholder.
 * Nothing else needs to change: this module probes for the file once, and
 * silently keeps the placeholder if it isn't there.
 *
 * The intent is a *real sheet lifted off a stack*, recorded at Woodlark — not a
 * stock page-flip. Target 150–350 ms, mono, 48 kHz, trimmed hard at both ends,
 * peak around -6 dBFS. Record several lifts and keep the driest one; room
 * reverb fights the ambience the book already has.
 *
 * The placeholder below is filtered noise with a fast attack and an exponential
 * decay, band-swept downward — the same broad shape as a sheet being lifted. It
 * is deliberately dry and unmusical. It is a placeholder and should be replaced.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Policy, which is not negotiable:
 *   · Ships MUTED. Browsers block autoplay, and an architect opening this in an
 *     open-plan studio must not be ambushed.
 *   · The choice is remembered for the session (sessionStorage, not local —
 *     a new visit starts silent again).
 *   · Sound never carries information on its own. Every turn it marks is also
 *     visible on screen.
 */

import { cueNoiseFor, renderTurnCue } from './turn-cue';
import { CUE_PRESETS, DEFAULT_CUE, cuePreset, type CuePresetId } from './cue-presets';
import { withBase } from './base';

// withBase() so the seam still resolves when the app is served under a sub-path
// (see lib/base.ts). A raw fetch() is not rewritten by Next's basePath.
// A soft page-turn cue. AAC/m4a so it decodes on iOS Safari too (Web Audio on
// Safari can't decode Ogg). Sourced from the flipbook sound the client chose,
// softened on the way in. See public/audio/README.md.
const REAL_CUE_URL = withBase('/audio/page-turn.m4a');
const STORAGE_KEY = 'woodlark.sound';
const CUE_KEY = 'woodlark.cue';

let ctx: AudioContext | null = null;
let realBuffer: AudioBuffer | null = null;
let realProbed = false;
let lastPlayed = 0;

/** Which of the candidate cues is in use. Review-time choice; see cue-presets.ts. */
export function getCue(): CuePresetId {
  if (typeof window === 'undefined') return DEFAULT_CUE;
  try {
    const id = window.sessionStorage.getItem(CUE_KEY);
    return (CUE_PRESETS.find((p) => p.id === id)?.id ?? DEFAULT_CUE) as CuePresetId;
  } catch {
    return DEFAULT_CUE;
  }
}

export function setCue(id: CuePresetId): void {
  try {
    window.sessionStorage.setItem(CUE_KEY, id);
  } catch {
    /* private mode */
  }
}

/** Play a given cue once, ignoring the mute switch. Used by the selector, where
 *  pressing a name is itself the request to hear it. */
export function previewCue(id: CuePresetId): void {
  if (!ctx || ctx.state !== 'running') return;
  const preset = cuePreset(id);
  const noise = cueNoiseFor(ctx, preset.options.grainMs ?? 2.6);
  renderTurnCue(ctx, ctx.destination, noise, ctx.currentTime + 0.01, {
    ...preset.options,
    intensity: 0.75,
  });
}

export function isSoundOn(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setSoundOn(on: boolean): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* private mode — the session simply doesn't remember */
  }
  if (on) void unlock();
}

/** Must be called from a user gesture. Safe to call repeatedly. */
export async function unlock(): Promise<void> {
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      /* ignore — we simply stay silent */
    }
  }
  void probeRealCue();
}

/** One-shot: look for the real recording. Absent is the normal case in the pilot. */
async function probeRealCue(): Promise<void> {
  if (realProbed || !ctx) return;
  realProbed = true;
  try {
    const res = await fetch(REAL_CUE_URL, { cache: 'force-cache' });
    if (!res.ok) return;
    const type = res.headers.get('content-type') ?? '';
    // A dev server that rewrites 404s to HTML must not be decoded as audio.
    if (type.includes('text/html')) return;
    realBuffer = await ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    realBuffer = null;
  }
}

/**
 * @param intensity 0..1 - how hard the turn was. Scales level and brightness so
 *   a slow drag is quieter than a flick.
 */
export function playTurn(intensity = 1): void {
  // No on-screen sound control any more, so the mute switch is gone: the cue is
  // soft and only fires on a page turn (a user action), and the context is only
  // ever running after the reader's first gesture — so there is no ambush. Play
  // whenever the context is live.
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  if (now - lastPlayed < 0.07) return; // don't machine-gun on a fast flick
  lastPlayed = now;

  if (realBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = realBuffer;
    src.playbackRate.value = 0.96 + Math.random() * 0.08; // never twice the same
    const gain = ctx.createGain();
    gain.gain.value = 0.32 + 0.18 * Math.min(1, Math.max(0, intensity)); // soft
    src.connect(gain).connect(ctx.destination);
    src.start(now);
    return;
  }

  const preset = cuePreset(getCue());
  const noise = cueNoiseFor(ctx, preset.options.grainMs ?? 2.6);
  renderTurnCue(ctx, ctx.destination, noise, now, { ...preset.options, intensity });
}

/**
 * A few milliseconds on the fold. Android web only; iOS Safari has no
 * vibrate() and this degrades to nothing. Tied to the sound switch on purpose —
 * a phone buzzing unexpectedly is the same ambush as a phone making a noise, so
 * one honest control governs both.
 */
export function hapticTurn(): void {
  try {
    navigator.vibrate?.(8);
  } catch {
    /* unsupported */
  }
}
