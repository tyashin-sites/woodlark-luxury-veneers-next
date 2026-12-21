'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';

const Book = dynamic(() => import('./book/Book'), { ssr: false });

/**
 * The gate between the two layers.
 *
 * The plain catalogue underneath is the real page: server-rendered, indexable,
 * and complete on its own. Nothing here runs until the browser has proved it
 * can run it, and any failure — no WebGL, a lost context, an exception during
 * setup — leaves the reader on the plain catalogue rather than on a black
 * screen. Woodlark has been invisible to Google once already; the book is not
 * allowed to be the reason it happens again.
 */
export default function BookMount() {
  const [state, setState] = useState<'idle' | 'on' | 'off'>('idle');

  useEffect(() => {
    if (!canRunBook()) {
      setState('off');
      return;
    }
    // A reader who asked for the plain catalogue keeps it for the session.
    try {
      if (sessionStorage.getItem('woodlark.plain') === '1') {
        setState('off');
        return;
      }
    } catch {
      /* private mode */
    }

    if (window.location.hash === '#plain-catalogue') {
      setState('off');
      return;
    }

    // On a slow connection the plain catalogue is readable seconds before the
    // book's code arrives. If the reader starts reading it in the meantime, they
    // keep it — replacing the page under someone mid-scroll is worse than not
    // showing them the book at all. "Read it as a book" in the colophon is the
    // way back.
    //
    // The test is how far they scroll *while waiting*, not where the page
    // happens to sit: browsers restore scroll position on reload, and an
    // absolute threshold would drop a returning reader out of the book every
    // time they refreshed.
    const baseline = window.scrollY;
    let abandoned = false;
    const onScroll = () => {
      if (window.scrollY > baseline + 400) {
        abandoned = true;
        setState('off');
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    // Resolve the chunk first, so the swap from plain to book is instant rather
    // than a blank frame in the middle of the download.
    import('./book/Book')
      .then(() => {
        window.removeEventListener('scroll', onScroll);
        if (!abandoned) setState('on');
      })
      .catch(() => {
        window.removeEventListener('scroll', onScroll);
        setState('off');
      });

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (state === 'on') root.dataset.book = 'on';
    else delete root.dataset.book;
    return () => {
      delete root.dataset.book;
    };
  }, [state]);

  const leave = useCallback(() => {
    try {
      sessionStorage.setItem('woodlark.plain', '1');
    } catch {
      /* private mode */
    }
    setState('off');
    window.scrollTo({ top: 0 });
  }, []);

  if (state !== 'on') return null;
  return <Book onLeave={leave} />;
}

/**
 * WebGL, and enough of it to be worth doing. A context that reports a tiny
 * texture limit is an old device that will thrash; it gets the plain catalogue,
 * which is the better experience there anyway.
 */
function canRunBook(): boolean {
  if (typeof window === 'undefined') return false;
  // Deliberately no viewport-size gate: window.innerWidth can legitimately
  // report 0 this early in a page's life, and a small screen is a reason to
  // change the book's geometry, not to refuse it.
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ??
      canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const loseContext = gl.getExtension('WEBGL_lose_context');
    loseContext?.loseContext();
    return maxTex >= 2048;
  } catch {
    return false;
  }
}
