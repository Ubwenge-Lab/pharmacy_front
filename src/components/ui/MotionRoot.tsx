'use client';

import { useEffect } from 'react';
import { prefersReducedMotion } from '@/hooks/useReveal';

/**
 * Pointer effects that CSS cannot do alone, mounted once in the root layout:
 *  - card spotlight: sets --mx/--my on the hovered `.ev-card` (fine pointers only)
 *  - magnetic pull: `[data-magnet]` buttons lean up to 3 px toward the cursor
 * Both are skipped for touch and for prefers-reduced-motion. One delegated listener,
 * rAF-throttled, passive: it never blocks input.
 */
export default function MotionRoot() {
  useEffect(() => {
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (!fine || prefersReducedMotion()) return;
    let frame = 0;
    let lastMagnet: HTMLElement | null = null;

    const onMove = (event: PointerEvent) => {
      if (frame) return;
      const { clientX, clientY, target } = event;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!(target instanceof Element)) return;
        const card = target.closest<HTMLElement>('.ev-card');
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${clientX - r.left}px`);
          card.style.setProperty('--my', `${clientY - r.top}px`);
        }
        const magnet = target.closest<HTMLElement>('[data-magnet]');
        if (lastMagnet && lastMagnet !== magnet) {
          lastMagnet.style.removeProperty('--tx');
          lastMagnet.style.removeProperty('--ty');
        }
        if (magnet) {
          const r = magnet.getBoundingClientRect();
          const dx = (clientX - (r.left + r.width / 2)) / r.width;
          const dy = (clientY - (r.top + r.height / 2)) / r.height;
          magnet.style.setProperty('--tx', `${(dx * 6).toFixed(1)}px`);
          magnet.style.setProperty('--ty', `${(dy * 6).toFixed(1)}px`);
        }
        lastMagnet = magnet;
      });
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return null;
}
