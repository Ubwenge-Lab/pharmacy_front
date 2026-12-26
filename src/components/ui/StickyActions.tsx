import type { ReactNode } from 'react';

/** Action bar that stays at the bottom of the viewport while a long form scrolls. */
export default function StickyActions({ children }: { children: ReactNode }) {
  return <div className="ev-sticky-bar">{children}</div>;
}
