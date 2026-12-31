import fs from 'node:fs';
import path from 'node:path';

const pub = path.join(process.cwd(), 'public');
const manifest = JSON.parse(fs.readFileSync(path.join(pub, 'admin.webmanifest'), 'utf8'));

describe('admin PWA manifest', () => {
  it('is named E-Vuze Admin and starts at the platform health page', () => {
    expect(manifest.name).toBe('E-Vuze Admin');
    expect(manifest.start_url).toBe('/system-admin/platform');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#1F5D4C');
    expect(manifest.background_color).toBe('#FBF8F3');
  });
  it('uses icons that exist', () => {
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    for (const i of manifest.icons) expect(fs.existsSync(path.join(pub, i.src))).toBe(true);
  });
  it('reuses the existing offline-only service worker: no page or API caching', () => {
    const sw = fs.readFileSync(path.join(pub, 'sw.js'), 'utf8');
    expect(sw).toMatch(/does NOT cache pages or API responses/);
    expect(sw).not.toMatch(/cache\.put|addAll\(.*api/i);
  });
});
