# Brand assets (STAND-IN)

`logo-mark.svg` and `wordmark.svg` are the same STAND-IN mark as the Android app
(leaf with a cross cut out, green #1F5D4C on cream #FBF8F3), copied from
`Ubwenge-Lab/evuze_mobile` (`apps/evuze_app/assets/brand/`). It is a placeholder,
not a registered mark, and no trademark clearance has been claimed or searched.

To swap in the final logo, replace in one pass:
- `src/components/brand/BrandMark.tsx` (the inline drawing used by the UI)
- `public/brand/logo-mark.svg`, `public/brand/wordmark.svg`
- `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`, `public/icons/*.png`
  (regenerate the rasters with `node scripts/gen-brand-icons.mjs`)
- `src/app/opengraph-image.tsx` (placeholder social card)
