// Stacking sweep: every portal page with a Leaflet map. An overlay (the Help sheet, the "?" button in every top bar)
// is opened over the map and the page asserts that, at a grid of points across the viewport, the topmost element is
// never part of the map. Fails with "map paints over overlay" if a map pane or control escapes its stacking context.
import * as M from '../tutorial/mocks.mjs';

const u = (id, role, extra = {}) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id }, ...extra });
const pharmacies = [
  { id: 'p1', name: 'Sample Pharmacy A', latitude: -1.9441, longitude: 30.0619, status: 'APPROVED', branches: [] },
  { id: 'p2', name: 'Sample Pharmacy B', latitude: -1.9506, longitude: 30.0588, status: 'APPROVED', branches: [] },
];
const tri = { managerBranch: { id: 'b1', name: 'Kimihurura', latitude: -1.9441, longitude: 30.0619, address: 'KG 7 Ave' }, sisterBranches: [{ id: 'b2', name: 'Remera', latitude: -1.9506, longitude: 30.0988, distance: 3.2 }] };
const api = [[/triangulation\/manager/, tri], [/triangulation\/competitors/, []], [/notifications/, []], [/staff\/profile\/me/, M.staffProfile], [/pharmacies|branches|map|search|find/, pharmacies]];

async function assertOverlayHidesMap(page, open) {
  if (process.env.MAP_NEGATIVE) await page.addStyleTag({ content: '.leaflet-container,.map-shell{isolation:auto!important;z-index:auto!important}' });
  await page.waitForSelector('.leaflet-container', { timeout: 20000 });
  await page.waitForTimeout(800);
  await open(page);
  await page.waitForSelector('[role="dialog"][aria-modal="true"]', { timeout: 5000 });
  await page.waitForTimeout(300);
  const leaks = await page.evaluate(() => {
    const out = []; const w = innerWidth, h = innerHeight;
    for (let x = 4; x < w; x += Math.round(w / 12)) for (let y = 4; y < h; y += Math.round(h / 12)) {
      const el = document.elementFromPoint(x, y);
      if (el && el.closest('.leaflet-container')) out.push(`${x},${y} ${el.className && el.className.toString().slice(0, 40)}`);
    }
    const mapCount = document.querySelectorAll('.leaflet-container').length;
    return { out, mapCount };
  });
  if (!leaks.mapCount) throw new Error('no map on the page');
  if (leaks.out.length) throw new Error('map paints over overlay at ' + leaks.out.slice(0, 3).join(' | '));
}
const openHelp = (page) => page.getByRole('button', { name: /help and guides|help/i }).first().click();

const pages = [
  ['patient-search', 'PATIENT', M.PATIENT_USER, '/patient/search?q=amoxicillin'],
  ['patient-dashboard', 'PATIENT', M.PATIENT_USER, '/patient/dashboard'],
  ['pharmacy-map', 'PHARMACY', u('u-ow', 'PHARMACY', { pharmacyStatus: 'APPROVED', pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A' }), '/pharmacy/map'],
  ['branch-map', 'BRANCH_MANAGER', u('u-bm', 'BRANCH_MANAGER', { branchId: 'b1', pharmacyId: 'p1', status: 'APPROVED' }), '/branch/map'],
  ['superadmin-map', 'SUPER_ADMIN', u('u-sa', 'SUPER_ADMIN'), '/super-admin/map'],
];
export const CASES = pages.map(([name, role, user, path]) => ({
  name: `mapoverlay-${name}`, role, user, path, api,
  prepare: (page) => assertOverlayHidesMap(page, openHelp),
}));
