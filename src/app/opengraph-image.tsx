import { ImageResponse } from 'next/og';
import { BRAND_LEAF_PATH } from '@/components/brand/BrandMark';

// PLACEHOLDER social card using the STAND-IN brand mark. Replace with final art.
export const alt = 'E-Vuze: find medicine at pharmacies in Kigali';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40, background: '#FBF8F3', color: '#1B211C' }}>
        <svg width="220" height="220" viewBox="0 0 96 96">
          <path d={BRAND_LEAF_PATH} fill="#1F5D4C" fillRule="evenodd" />
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 120, fontWeight: 600, letterSpacing: -2 }}>E-Vuze</div>
          <div style={{ fontSize: 40, color: '#5B6670' }}>Find medicine at pharmacies in Kigali</div>
        </div>
      </div>
    ),
    size,
  );
}
