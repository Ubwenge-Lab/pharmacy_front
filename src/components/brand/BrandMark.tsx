/**
 * E·Vuze brand mark.
 *
 * A filled chevron: the V of Vuze, drawn as a solid band rather than a stroke so
 * it stays a shape - not a squiggle - at 16px, in a favicon, or on a badge.
 * Single colour, inherits currentColor, no shadow, no plate.
 *
 * The vector lives in public/brand/e-vuze-mark.svg; swap both and every surface
 * that shows the mark follows.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M3.1 4.2L12 20.4L20.9 4.2H15.7L12 11.6L8.3 4.2H3.1Z" fill="currentColor" />
    </svg>
  );
}

export default BrandMark;
