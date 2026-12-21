'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookEngine,
  SINGLE_FACES,
  SPREAD_FACES,
  type EngineFace,
  type Layout,
  type Reserved,
} from './engine';
import { hapticTurn, playTurn, unlock } from '@/lib/sound';
import { sampleRequestUrl } from '@/lib/site';
import { SHEETS } from '@/lib/sheets';
import { DEFAULT_ROOM, applyRoomCss, room as findRoom } from '@/lib/rooms';
import { SAMPLING_ENABLED } from '@/lib/features';
import { withBase } from '@/lib/base';
import styles from './Book.module.css';

const MARKS_KEY = 'woodlark.marks';

const INTRO_MS = 2600;

type Resting = { left: EngineFace | null; right: EngineFace | null };

export default function Book({ onLeave }: { onLeave: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BookEngine | null>(null);

  const [layout, setLayout] = useState<Layout>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1100 ? 'spread' : 'single',
  );
  const [reduced, setReduced] = useState(false);
  const [marks, setMarks] = useState<string[]>([]);
  const [resting, setResting] = useState<Resting>({ left: null, right: null });
  const [turning, setTurning] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [showTake, setShowTake] = useState(false);
  const [reserved, setReserved] = useState<Reserved>({ top: 52, bottom: 0, right: 0 });
  // The room is fixed now that the review UI is gone — it only supplies the CSS
  // surround colour (lighting is flat). Gallery is the colour-true default.
  const roomId = DEFAULT_ROOM;
  const introDoneRef = useRef(false);
  // Discrete paging: the book advances exactly one leaf per gesture (one wheel
  // flick, one swipe, one arrow), no matter how far the gesture travels.
  const targetRef = useRef(0);
  const gotoRef = useRef<(n: number) => void>(() => {});
  // Reserved for a future modal overlay; nothing opens one now, so the gesture
  // guards that read it simply always pass.
  const overlayOpenRef = useRef(false);

  const faces = layout === 'spread' ? SPREAD_FACES : SINGLE_FACES;
  const turns = layout === 'spread' ? faces.length / 2 : faces.length - 1;

  /* ── Marks, remembered for the session ─────────────────────────────────── */
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(MARKS_KEY);
      if (raw) setMarks(JSON.parse(raw) as string[]);
    } catch {
      /* private mode */
    }
  }, []);

  /* ── Layout + reduced motion ───────────────────────────────────────────── */
  useEffect(() => {
    const mqLayout = window.matchMedia('(min-width: 1100px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setLayout(mqLayout.matches ? 'spread' : 'single');
      setReduced(mqMotion.matches);
    };
    sync();
    mqLayout.addEventListener('change', sync);
    mqMotion.addEventListener('change', sync);
    return () => {
      mqLayout.removeEventListener('change', sync);
      mqMotion.removeEventListener('change', sync);
    };
  }, []);

  /* ── The room (fixed: CSS surround only) ───────────────────────────────── */
  useEffect(() => {
    const r = findRoom(roomId);
    applyRoomCss(r);
    engineRef.current?.setRoom(r);
    // Re-applied after a layout rebuild, since that makes a fresh engine.
  }, [roomId, layout, reduced]);

  /* ── The engine, the scroll, the light ─────────────────────────────────── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: BookEngine;
    try {
      engine = new BookEngine({
        canvas,
        layout,
        reducedMotion: reduced,
        room: findRoom(roomId),
        onNeedsRender: () => {
          dirty = true;
        },
      });
    } catch {
      onLeave(); // no context — fall back to the plain catalogue
      return;
    }
    engineRef.current = engine;

    let dirty = true;
    let raf = 0;
    let shown = 0;
    let lastHalf = -1;
    let lastRest = -1;
    let lastFade = -1;
    let disposed = false;
    const started = performance.now();

    /* ── Discrete paging ─────────────────────────────────────────────────
     * One gesture turns exactly one leaf. `goto` sets the destination; the
     * frame loop eases toward it. A gesture that keeps firing events (trackpad
     * momentum, a long swipe, a fast wheel spin) steps only once, because the
     * first event of a gesture does the step and the rest just hold the
     * "gesture in progress" flag open until the events stop.
     */
    const goto = (n: number) => {
      targetRef.current = Math.max(0, Math.min(turns, n));
      dirty = true;
      void unlock();
    };
    gotoRef.current = goto;

    // Deep link: #H-42 opens on that sheet, and skips the cover sequence.
    let deepLinked = false;
    const hash = decodeURIComponent(window.location.hash.replace('#', '')).toUpperCase();
    if (hash) {
      const idx = faces.findIndex((f) => f.kind === 'sheet' && f.sheet.code === hash);
      if (idx >= 0) {
        const p = layout === 'spread' ? Math.ceil(idx / 2) : idx;
        targetRef.current = shown = p;
        deepLinked = true;
      }
    }
    if (deepLinked || reduced) {
      introDoneRef.current = true;
      setIntroDone(true);
    }

    const resize = () => {
      setReserved(
        engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1),
      );
      dirty = true;
    };
    resize();

    // ── Gestures ────────────────────────────────────────────────────────
    const QUIET_MS = 200; // no wheel/scroll events for this long = gesture over
    let gestureLive = false;
    let quietTimer = 0;
    const endGestureSoon = () => {
      clearTimeout(quietTimer);
      quietTimer = window.setTimeout(() => {
        gestureLive = false;
      }, QUIET_MS);
    };

    const onWheel = (e: WheelEvent) => {
      if (overlayOpenRef.current) return;
      e.preventDefault(); // no native scroll — the book is a pager, not a page
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(d) < 2) return;
      if (!gestureLive) {
        gestureLive = true;
        goto(Math.round(targetRef.current) + (d > 0 ? 1 : -1));
      }
      endGestureSoon();
    };

    let touchX = 0;
    let touchY = 0;
    let touchTracking = false;
    const onTouchStart = (e: TouchEvent) => {
      if (overlayOpenRef.current || e.touches.length !== 1) return;
      touchTracking = true;
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchTracking && !overlayOpenRef.current) e.preventDefault();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touchTracking) return;
      touchTracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchX;
      const dy = t.clientY - touchY;
      const move = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
      if (Math.abs(move) > 36) goto(Math.round(targetRef.current) + (move < 0 ? 1 : -1));
    };

    const frame = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(frame);

      const intro = deepLinked || reduced ? 1 : Math.min(1, (now - started) / INTRO_MS);
      if (intro >= 1 && !introDoneRef.current) {
        introDoneRef.current = true;
        setIntroDone(true);
      }

      const prev = shown;
      const target = targetRef.current;
      // Weight: the book settles into the next leaf rather than snapping to it.
      // Reduced motion gets the position directly.
      shown = reduced ? target : shown + (target - shown) * 0.17;
      if (Math.abs(target - shown) < 0.0006) shown = target;

      // HOLD: lighting is flat now, so a still page is a finished frame — the
      // loop can idle whenever nothing is turning and nothing is dirty, which
      // keeps the phone cool and the fans quiet on a page held open.
      const moving = Math.abs(shown - prev) > 0.00025;
      const idle = !moving && !dirty && intro >= 1;
      if (idle) return;
      dirty = false;

      // The cue fires as the leaf passes vertical — the moment the turn reads
      // as done. Also visible on screen, never sound alone.
      const half = Math.floor(shown - 0.5);
      if (half !== lastHalf) {
        if (lastHalf !== -1 && intro >= 1) {
          playTurn(Math.min(1, Math.abs(shown - prev) * 55));
          hapticTurn();
        }
        lastHalf = half;
      }

      engine.setProgress(shown);
      engine.render(now, intro);

      // What the margins should say. Settles to whole spreads.
      // The overlay is React; the book is not. Only push state across that
      // boundary when something a reader could notice has actually changed —
      // otherwise a 60 fps render loop becomes a 60 fps React tree.
      const rest = Math.round(shown);
      const frac = Math.abs(shown - rest);

      const fadeStep = frac > 0.12 ? 0 : 1;
      if (fadeStep !== lastFade) {
        lastFade = fadeStep;
        setTurning(frac > 0.12 ? 1 : 0);
      }

      if (frac < 0.5 && rest !== lastRest) {
        lastRest = rest;
        setResting(
          layout === 'spread'
            ? { left: faces[rest * 2 - 1] ?? null, right: faces[rest * 2] ?? null }
            : { left: null, right: faces[rest] ?? null },
        );
        setShowTake(rest >= turns - 1);
        document.documentElement.dataset.pastCover = rest > 0 ? 'true' : 'false';

        // Every sheet has a URL. This is how a specifier actually shares one.
        const face = layout === 'spread' ? faces[rest * 2] : faces[rest];
        const code = face?.kind === 'sheet' ? face.sheet.code : '';
        if (window.location.hash !== (code ? `#${code}` : '')) {
          window.history.replaceState(null, '', code ? `#${code}` : window.location.pathname);
        }
      }
    };
    raf = requestAnimationFrame(frame);

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('resize', resize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(quietTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', resize);
      engine.dispose();
      engineRef.current = null;
    };
    // Rebuilding on layout change is intentional: the book's geometry changes,
    // it does not merely shrink.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, reduced]);

  /* ── Keyboard ──────────────────────────────────────────────────────────── */
  // One leaf per press, relative to the current destination.
  const step = useCallback((dir: number) => {
    gotoRef.current(Math.round(targetRef.current) + dir);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (overlayOpenRef.current) return; // the zoom viewer owns the keys while open
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          step(1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault();
          step(-1);
          break;
        case 'Home':
          e.preventDefault();
          gotoRef.current(0);
          break;
        case 'End':
          e.preventDefault();
          gotoRef.current(Number.MAX_SAFE_INTEGER);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  /* ── Sound ─────────────────────────────────────────────────────────────── */
  // No visible sound control any more: the cue is soft and only fires on a page
  // turn, and the context is unlocked by the reader's first gesture below.
  useEffect(() => {
    const onFirst = () => void unlock();
    window.addEventListener('pointerdown', onFirst, { once: true });
    return () => window.removeEventListener('pointerdown', onFirst);
  }, []);

  const restingSheets = [resting.left, resting.right].filter(
    (f): f is Extract<EngineFace, { kind: 'sheet' }> => f?.kind === 'sheet',
  );
  const margins = turning ? 0 : 1;
  // Portrait phone runs full-bleed (the engine reserves no bottom band and no
  // side column): the sheet fills the viewport and the controls overlay it.
  const mobileFull = layout === 'single' && reserved.bottom === 0 && reserved.right === 0;

  return (
    <div className={styles.root} data-mobilefull={mobileFull ? 'on' : undefined}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      {/* OPEN — nothing on screen but the book. The title belongs to the cover
          itself and sets there once the light has crossed it; repeating it in
          HTML would only put type on top of type. */}
      <div className={styles.titleWrap} data-done={introDone} aria-hidden="true">
        <p className={styles.titleHint}>Scroll to open</p>
      </div>

      {/* HOLD — three lines in the margin, one page per margin. */}
      <div
        className={styles.margins}
        style={
          {
            opacity: margins,
            '--reserved-bottom': `${reserved.bottom}px`,
            '--reserved-right': `${reserved.right}px`,
          } as React.CSSProperties
        }
      >
        {(['left', 'right'] as const).map((side) => {
          const face = resting[side];
          if (!face || face.kind !== 'sheet') return <div key={side} />;
          const { sheet } = face;
          return (
            <div key={side} className={styles.margin} data-side={side}>
              <p className={styles.code}>{sheet.code}</p>
              {/* Three lines only where Woodlark has written them; the rest are
                  image-only (see sheets.ts). */}
              {sheet.lines && (
                <ul className={styles.lines}>
                  {sheet.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* A polite, non-visual account of where we are — sound is never the only cue. */}
      <p className="sr-only" role="status" aria-live="polite">
        {restingSheets.length
          ? `Showing ${restingSheets.map((f) => f.sheet.code).join(' and ')}`
          : resting.right?.kind === 'colophon'
            ? 'Colophon'
            : 'Cover'}
      </p>

      {/* No visible page chrome: the book is turned by scroll, swipe, arrow keys
          or space, and a sheet is opened closer by tapping it. */}

      {/* TAKE — the marked codes leave as a written WhatsApp request.
          TODO(woodlark): hidden 2026-08-13 with the rest of the sampling flow —
          see lib/features.ts. Restore by setting SAMPLING_ENABLED. */}
      {SAMPLING_ENABLED && (marks.length > 0 || showTake) && (
        <div className={styles.take} data-open={showTake || marks.length > 0}>
          <p className={styles.takeCount}>
            {marks.length === 0
              ? 'Nothing marked — samples can still be requested'
              : `${marks.length} marked — ${marks.join(', ')}`}
          </p>
          {/* Never a dead control: with nothing marked this still opens a
              general enquiry, which is how Woodlark already sells. */}
          <a
            className={styles.takeAction}
            href={sampleRequestUrl(marks)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {marks.length === 0 ? 'Ask about the range' : 'Request these samples'}
          </a>
        </div>
      )}

      {/* Real anchors for every sheet, so a deep link resolves before the book
          has decided anything. Invisible, but present and focusable by name. */}
      <div className="sr-only">
        {SHEETS.map((s) => (
          <a key={s.code} href={withBase(`/sheets/${s.code.toLowerCase()}`)}>
            {s.code}
            {s.lines ? ` — ${s.lines[0]}` : ''}
          </a>
        ))}
      </div>
    </div>
  );
}
