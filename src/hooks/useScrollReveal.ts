'use client';

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/hooks/useReveal';

/** True when the browser can drive animations from scroll position in CSS (Chrome, Edge, Safari 26+). */
export function supportsScrollTimeline(): boolean {
  return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: view()');
}

/**
 * Landing reveal fallback. Where CSS scroll timelines exist, `.lv-r` elements animate in pure CSS and this hook
 * does nothing. Elsewhere it marks below-the-fold `.lv-r` elements pending (a small translate, never opacity, so
 * text contrast is unaffected) and releases them with one IntersectionObserver. Reduced motion: untouched.
 */
export function useScrollReveal<T extends HTMLElement = HTMLElement>() {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion() || supportsScrollTimeline() || typeof IntersectionObserver === 'undefined') return;
    const vh = window.innerHeight;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('.lv-r')).filter((el) => el.getBoundingClientRect().top > vh * 0.92);
    targets.forEach((el) => el.classList.add('lv-pending'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    targets.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      targets.forEach((el) => el.classList.remove('lv-pending', 'is-in'));
    };
  }, []);
  return ref;
}
