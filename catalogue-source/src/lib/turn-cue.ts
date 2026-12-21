/**
 * The synthesised page-turn cue.
 *
 * Kept in its own module, with no dependencies and no reference to the live
 * audio context, so the exact same graph can be rendered offline and inspected.
 * See `sound.ts` for the policy around it (muted by default, session memory) and
 * `public/audio/README.md` for the seam that replaces it with a real recording.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHAT THIS IS TRYING TO BE
 *
 * A veneer sheet lifted off a stack. That sound is:
 *
 *   · dry and bright — the energy lives between about 1.5 and 6 kHz;
 *   · granular — a sheet separates in hundreds of tiny releases, not one event;
 *   · gradual — it is friction and air, so it swells rather than hits;
 *   · bodiless — a 0.6 mm sheet has no mass to thump with.
 *
 * That last point is the one that matters most. An earlier version of this cue
 * layered a low sine under the noise to "give it weight", and with a fast attack
 * at 126 Hz that is not a page turn, it is a hammer hitting a nail. There is no
 * low-frequency content here at all now, and the high-pass at the end of the
 * chain is there to keep it that way.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * The tuning knob. 0 is warmer and closer to thick paper, 1 is drier and closer
 * to a thin sheet snapping clear. It moves the high-pass floor and the low-pass
 * ceiling together, which is the only pair of numbers that meaningfully changes
 * the character.
 *
 * Even at 0 the floor never drops below about 1.2 kHz: under that a page turn
 * starts sounding like something being struck rather than something being lifted.
 */
const DEFAULT_BRIGHTNESS = 0.5;

function tone(brightness: number) {
  const b = Math.min(1, Math.max(0, brightness));
  return {
    floorHz: 1200 + 700 * b,
    ceilingTopHz: 8500 + 2000 * b,
    ceilingEndHz: 3300 + 1300 * b,
  };
}

const NOISE_SECONDS = 0.7;

/** Noise buffers are cached per grain size, since each preset wants its own. */
const noiseCache = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();

/**
 * Noise with paper's irregularity built in.
 *
 * Flat white noise reads as radio hiss. A sheet releases unevenly — clusters of
 * tiny crackles with gaps between them — so the amplitude is modulated by a
 * sparse, smoothed random envelope. That granularity is most of what makes it
 * sound like a material rather than a synthesiser.
 */
export function createCueNoise(ctx: BaseAudioContext, grainMs = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * NOISE_SECONDS);
  const buf = ctx.createBuffer(1, len, rate);
  const data = buf.getChannelData(0);

  // Longer grains read as thicker, slower stock; shorter as thinner and drier.
  const grain = Math.max(1, Math.floor(rate * (grainMs / 1000)));
  let target = 0;
  let level = 0;

  for (let i = 0; i < len; i++) {
    if (i % grain === 0) {
      // Squared so most grains are quiet and a few are sharp, which is how a
      // sheet actually lets go.
      const r = Math.random();
      target = r * r * r;
    }
    level += (target - level) * 0.12;
    data[i] = (Math.random() * 2 - 1) * (0.18 + 1.5 * level);
  }

  // Normalise so the envelope in renderTurnCue is the only thing setting level.
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak > 0) for (let i = 0; i < len; i++) data[i] /= peak;

  return buf;
}

/** Cached per context and per grain size, so switching presets is instant. */
export function cueNoiseFor(ctx: BaseAudioContext, grainMs: number): AudioBuffer {
  let byGrain = noiseCache.get(ctx);
  if (!byGrain) {
    byGrain = new Map();
    noiseCache.set(ctx, byGrain);
  }
  const key = Math.round(grainMs * 10);
  let buf = byGrain.get(key);
  if (!buf) {
    buf = createCueNoise(ctx, grainMs);
    byGrain.set(key, buf);
  }
  return buf;
}

export type TurnCueOptions = {
  /** 0..1 — how hard the turn was. Scales level and brightness. */
  intensity?: number;
  /** Overall gain. */
  level?: number;
  /** Small per-play variation, so no two turns are identical. */
  variation?: number;
  /** 0 = warmer and thicker, 1 = drier and thinner. See DEFAULT_BRIGHTNESS. */
  brightness?: number;
  /** Stretches the attack. Above 1 it swells more; below, it arrives sooner. */
  attackScale?: number;
  /** Stretches the decay. Above 1 it hangs in the room longer. */
  tailScale?: number;
  /** 0..1 - how much of the initial unsticking crackle to include. */
  edge?: number;
  /** Spacing of the crackles in the noise, in ms. Thicker stock, longer grain. */
  grainMs?: number;
};

/**
 * Builds and schedules one cue. Works against a live AudioContext or an
 * OfflineAudioContext, which is what makes it measurable.
 *
 * @returns when the cue has finished, in context time.
 */
export function renderTurnCue(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noise: AudioBuffer,
  when: number,
  {
    intensity = 1,
    level = 0.55,
    variation = Math.random(),
    brightness = DEFAULT_BRIGHTNESS,
    attackScale = 1,
    tailScale = 1,
    edge = 0.5,
  }: TurnCueOptions = {},
): number {
  const hit = Math.min(1, Math.max(0, intensity));
  const gain = level * (0.62 + 0.38 * hit);

  // Friction and air: it swells over a few tens of milliseconds rather than
  // starting at full level, which is the difference between a rustle and a tap.
  const attack = (0.022 + 0.016 * (1 - hit)) * attackScale;
  const body = 0.16 * tailScale;
  const tail = (0.2 + 0.08 * hit) * tailScale;
  const end = when + attack + body + tail;

  // ── The sheet itself ────────────────────────────────────────────────────
  const src = ctx.createBufferSource();
  src.buffer = noise;
  // Start at a different point in the buffer every time, so repeated turns are
  // never the same sound twice.
  const offset = variation * (NOISE_SECONDS - (attack + body + tail) - 0.02);
  src.playbackRate.value = 0.92 + variation * 0.18;

  // A broad plateau rather than a bandpass. A bandpass parks most of the energy
  // at its centre frequency, which reads as honky and synthetic; paper is
  // broadband. A high-pass floor and a sweeping low-pass ceiling leave a wide
  // band open, bright at the moment of release and settling as the sheet swings
  // clear -- without ever letting the bottom back in.
  const { floorHz, ceilingTopHz, ceilingEndHz } = tone(brightness);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = floorHz;
  hp.Q.value = 0.5;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.6;
  lp.frequency.setValueAtTime(ceilingTopHz + 2000 * hit, when);
  lp.frequency.exponentialRampToValueAtTime(ceilingEndHz, when + attack + body + tail);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, when);
  env.gain.exponentialRampToValueAtTime(gain, when + attack);
  env.gain.setValueAtTime(gain, when + attack + body * 0.35);
  // setTargetAtTime, not an exponential ramp to near-zero: ramping to 0.0001
  // collapses almost all of its travel into the first fifth of the time, which
  // clipped the tail to about 120 ms and made the cue snap shut.
  env.gain.setTargetAtTime(0.0001, when + attack + body * 0.35, (body + tail) * 0.42);

  src.connect(hp).connect(lp).connect(env).connect(destination);
  src.start(when, Math.max(0, offset));
  src.stop(end + 0.02);

  // ── The first separation ────────────────────────────────────────────────
  // A short, much brighter crackle right at the top, which is the sheet coming
  // unstuck from the one beneath it. Very quiet; it reads as detail, not as a
  // second sound.
  if (edge <= 0.001) return end;

  const edgeSrc = ctx.createBufferSource();
  edgeSrc.buffer = noise;
  edgeSrc.playbackRate.value = 1.25 + variation * 0.25;

  const edgeHp = ctx.createBiquadFilter();
  edgeHp.type = 'highpass';
  edgeHp.frequency.value = 4200;

  const edgeEnv = ctx.createGain();
  edgeEnv.gain.setValueAtTime(0.0001, when);
  edgeEnv.gain.exponentialRampToValueAtTime(gain * edge, when + 0.012);
  edgeEnv.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);

  edgeSrc.connect(edgeHp).connect(edgeEnv).connect(destination);
  edgeSrc.start(when, Math.max(0, offset * 0.5));
  edgeSrc.stop(when + 0.16);

  return end;
}
