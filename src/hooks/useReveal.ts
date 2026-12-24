'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** True when the user asked the OS/browser for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Scroll reveal for below-the-fold blocks.
 *
 * Attach the returned ref to a container: every direct child (or the container itself when
 * `self` is true) fades up once, in order, when it first enters the viewport. Content is
 * only hidden after this hook runs in the browser, so SSR, no-JS and reduced-motion users
 * always see everything. Elements already on screen at mount are shown immediately
 * (no flash, no waiting), which keeps dense screens snappy.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>({ self = false }: { self?: boolean } = {}) {
  const ref = useRef<T | null>(null);

  useIsoLayoutEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    const targets = self ? [root] : (Array.from(root.children) as HTMLElement[]);
    const vh = window.innerHeight;
    const below = targets.filter((el) => el.getBoundingClientRect().top > vh * 0.92);
    if (below.length === 0) return;

    below.forEach((el, i) => {
      el.style.setProperty('--i', String(Math.min(i, 6)));
      el.classList.add('ev-pending');
    });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).classList.add('is-in');
          io.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    below.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      below.forEach((el) => el.classList.remove('ev-pending', 'is-in'));
    };
  }, [self]);

  return ref;
}

/** Ref callback flavour for lists rendered conditionally. */
export function useRevealRef<T extends HTMLElement = HTMLDivElement>() {
  const ref = useReveal<T>();
  return useCallback((node: T | null) => { ref.current = node; }, [ref]);
}
