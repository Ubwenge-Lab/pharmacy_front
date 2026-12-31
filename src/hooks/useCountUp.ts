'use client';

import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/hooks/useReveal';

/** Eased value for a count-up: pure so it can be tested without timers. */
export function countUpValue(target: number, elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0 || elapsedMs >= durationMs) return target;
  const t = Math.max(0, elapsedMs) / durationMs;
  return Math.round(target * (1 - Math.pow(1 - t, 3)));
}

/**
 * Counts from 0 to `target` the first time the element scrolls into view.
 * Server render, no-JS, reduced motion and missing IntersectionObserver all show the final number,
 * so the figure is never wrong and never hidden.
 */
export function useCountUp<T extends HTMLElement = HTMLSpanElement>(target: number, durationMs = 900) {
  const ref = useRef<T | null>(null);
  const [value, setValue] = useState(target);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    let frame = 0;
    let started = false;
    setValue(0);
    const io = new IntersectionObserver((entries) => {
      if (started || !entries.some((e) => e.isIntersecting)) return;
      started = true;
      io.disconnect();
      const t0 = performance.now();
      const tick = (now: number) => {
        setValue(countUpValue(target, now - t0, durationMs));
        if (now - t0 < durationMs) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      io.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [target, durationMs]);

  return { ref, value };
}
