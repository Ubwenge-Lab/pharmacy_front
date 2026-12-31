'use client';

import { useEffect } from 'react';
import { prefersReducedMotion } from '@/hooks/useReveal';

const HEADER_OFFSET = 84;

/**
 * Lenis smooth scroll for the landing page only: desktop (>= 1024 px), fine pointer, motion allowed.
 * The library is lazy-loaded after first paint and destroyed on unmount, so no other route pays for it.
 * Touch and reduced-motion visitors get native scrolling. In-page anchors keep the header offset and move focus.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const eligible = window.matchMedia?.('(min-width: 1024px) and (hover: hover) and (pointer: fine)').matches;
    if (!eligible || prefersReducedMotion()) return;
    let cancelled = false;
    let raf = 0;
    let destroy: (() => void) | null = null;

    import('lenis').then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ autoRaf: false, smoothWheel: true, syncTouch: false, lerp: 0.09, anchors: false });
      const tick = (t: number) => {
        lenis.raf(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      const onClick = (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = (e.target as Element | null)?.closest?.('a[href*="#"]') as HTMLAnchorElement | null;
        if (!a || a.target || a.origin !== location.origin || a.pathname !== location.pathname) return;
        const id = decodeURIComponent(a.hash.slice(1));
        const target = id ? document.getElementById(id) : null;
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -HEADER_OFFSET, duration: 1.1 });
        history.replaceState(null, '', a.hash);
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      };
      document.addEventListener('click', onClick);
      destroy = () => {
        document.removeEventListener('click', onClick);
        lenis.destroy();
      };
    });

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      destroy?.();
    };
  }, []);
  return null;
}
