/**
 * E-Vuze brand mark: STAND-IN (leaf with a cross cut out), the same placeholder
 * the Android app uses. Not a registered mark; no trademark clearance claimed.
 *
 * Single place to swap the final logo: replace this drawing, then the files
 * listed in public/brand/README.md. Every surface (landing, auth, sidebars,
 * guest pages, loading) renders through this component.
 *
 * `plate` draws the cream rounded square behind the leaf (as in the SVG file);
 * without it the leaf takes the current text colour.
 */
export const BRAND_LEAF_PATH =
  'M20 76C20 40 44 20 76 20C76 52 56 76 20 76Z M44 32H52V44H64V52H52V64H44V52H32V44H44Z';

export function BrandMark({ className, plate = false }: { className?: string; plate?: boolean }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" className={className}>
      {plate && <rect width="96" height="96" rx="22" fill="#FBF8F3" />}
      <path d={BRAND_LEAF_PATH} fill={plate ? '#1F5D4C' : 'currentColor'} fillRule="evenodd" />
    </svg>
  );
}

export default BrandMark;
