import React from 'react';
import fs from 'fs';
import path from 'path';
import { render } from '@testing-library/react';
import { BrandMark, BRAND_LEAF_PATH } from '@/components/brand/BrandMark';

const root = process.cwd();

describe('stand-in brand mark', () => {
  test('plate variant uses brand green on cream; bare variant follows currentColor', () => {
    const { container, rerender } = render(<BrandMark plate />);
    expect(container.querySelector('rect')).toHaveAttribute('fill', '#FBF8F3');
    expect(container.querySelector('path')).toHaveAttribute('fill', '#1F5D4C');
    rerender(<BrandMark />);
    expect(container.querySelector('rect')).toBeNull();
    expect(container.querySelector('path')).toHaveAttribute('fill', 'currentColor');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  test('the shipped SVG files use the same geometry and are marked as stand-ins', () => {
    const flat = (s: string) => s.replace(/\s+/g, ' ');
    for (const f of ['public/brand/logo-mark.svg', 'src/app/icon.svg', 'public/brand/wordmark.svg']) {
      const svg = flat(fs.readFileSync(path.join(root, f), 'utf8'));
      expect(svg).toContain(flat(BRAND_LEAF_PATH));
      expect(svg).toMatch(/STAND-IN/);
    }
    for (const f of ['src/app/favicon.ico', 'src/app/apple-icon.png', 'public/icons/icon-192.png', 'public/icons/icon-512.png']) {
      expect(fs.existsSync(path.join(root, f))).toBe(true);
    }
  });
});
