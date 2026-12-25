import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../../');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

describe('map stacking', () => {
  const css = read('app/globals.css');

  it('gives every Leaflet container its own stacking context so panes (z 400-1000) cannot escape', () => {
    const rule = css.match(/\.leaflet-container,\s*\.map-shell\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/isolation:\s*isolate/);
    expect(rule![1]).toMatch(/z-index:\s*0/);
  });

  it('map wrappers use the map-shell class and no z-index above the overlay layer', () => {
    for (const f of ['components/map/MapView.tsx', 'components/map/BaseMap.tsx']) {
      const src = read(f);
      expect(src).toContain('map-shell');
      expect(src).not.toMatch(/z-1000|z-\[\d{3,}\]/);
    }
  });

  it('every overlay primitive sits at z-40 or above', () => {
    expect(read('components/ui/Drawer.tsx')).toMatch(/fixed inset-0 z-40/);
    expect(read('components/ui/Dialog.tsx')).toMatch(/fixed inset-0 z-50/);
    expect(read('components/overlay/SlideOver.tsx')).toMatch(/z-40/);
  });
});
