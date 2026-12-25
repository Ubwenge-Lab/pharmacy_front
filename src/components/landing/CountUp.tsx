'use client';

import { useCountUp } from '@/hooks/useCountUp';

/** A number that counts up once when scrolled into view. Reserves its final width so nothing shifts. */
export default function CountUp({ to }: { to: number }) {
  const { ref, value } = useCountUp<HTMLSpanElement>(to);
  return (
    <span ref={ref} className="lv-num" style={{ minWidth: `${String(to).length}ch` }}>
      {value}
    </span>
  );
}
