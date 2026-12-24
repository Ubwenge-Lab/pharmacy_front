import fs from 'fs';
import path from 'path';
import {
  addToCart,
  cartTotal,
  cashResult,
  changeQuantity,
  createScanDetector,
  parseTendered,
  quickTenders,
  resolveScan,
  type CounterMedication,
} from '@/lib/counterPos';
import { canUseCounter, counterGate } from '@/lib/cashierAccess';
import { safeNextPath } from '@/lib/safeNext';

const med = (over: Partial<CounterMedication> = {}): CounterMedication => ({ id: 'm1', name: 'Paracetamol', price: 500, quantity: 3, ...over });

describe('cash and change', () => {
  test('exact, over and short', () => {
    expect(cashResult(1500, 1500)).toEqual({ change: 0, short: 0, canPay: true });
    expect(cashResult(1500, 2000)).toEqual({ change: 500, short: 0, canPay: true });
    expect(cashResult(1500, 1000)).toEqual({ change: 0, short: 500, canPay: false });
  });
  test('an empty cart cannot be paid', () => {
    expect(cashResult(0, 1000, false).canPay).toBe(false);
  });
  test('parses what a cashier types', () => {
    expect(parseTendered('12 500')).toBe(12500);
    expect(parseTendered('12,500')).toBe(12500);
    expect(parseTendered('')).toBe(0);
  });
  test('quick tender buttons start at the exact amount and never fall below the total', () => {
    const t = quickTenders(1350);
    expect(t[0]).toBe(1350);
    expect(t.every((v) => v >= 1350)).toBe(true);
    expect(t.length).toBeLessThanOrEqual(4);
    expect(quickTenders(0)).toEqual([]);
  });
});

describe('cart', () => {
  test('adds, caps at stock, removes at zero', () => {
    let c = addToCart([], med({ quantity: 2 }));
    c = addToCart(c, med({ quantity: 2 }));
    c = addToCart(c, med({ quantity: 2 }));
    expect(c[0].quantity).toBe(2);
    expect(cartTotal(c)).toBe(1000);
    c = changeQuantity(c, 'm1', -2);
    expect(c).toEqual([]);
  });
  test('out of stock items are not added', () => {
    expect(addToCart([], med({ quantity: 0 }))).toEqual([]);
  });
});

describe('scanner detector', () => {
  test('fast keystrokes then Enter are a scan', () => {
    const d = createScanDetector();
    '6001234'.split('').forEach((ch, i) => d.push(ch, 1000 + i * 12));
    expect(d.finish(1000 + 7 * 12)).toBe('6001234');
  });
  test('a person typing slowly then Enter is not a scan', () => {
    const d = createScanDetector();
    '6001234'.split('').forEach((ch, i) => d.push(ch, 1000 + i * 250));
    expect(d.finish(1000 + 7 * 250)).toBeNull();
  });
  test('too short a burst is not a scan', () => {
    const d = createScanDetector();
    ['a', 'b'].forEach((ch, i) => d.push(ch, i * 10));
    expect(d.finish(25)).toBeNull();
  });
  test('Enter long after the last key is not a scan', () => {
    const d = createScanDetector();
    '12345678'.split('').forEach((ch, i) => d.push(ch, i * 10));
    expect(d.finish(2000)).toBeNull();
  });
  test('slow typing before a fast scan keeps only the scan', () => {
    const d = createScanDetector();
    d.push('x', 0);
    d.push('y', 500);
    '9988776'.split('').forEach((ch, i) => d.push(ch, 2000 + i * 10));
    expect(d.finish(2000 + 7 * 10)).toBe('9988776');
  });
  test('the buffer resets after each scan', () => {
    const d = createScanDetector();
    '1234'.split('').forEach((ch, i) => d.push(ch, i * 10));
    d.finish(45);
    expect(d.length).toBe(0);
    expect(d.finish(60)).toBeNull();
  });
});

describe('resolveScan', () => {
  const list = [med({ id: 'a1', barcode: '6001234567890' }), med({ id: 'b2', name: 'Amoxicillin', sku: 'AMX-500' })];
  test('matches id, barcode, sku and exact name, case-insensitively', () => {
    expect(resolveScan('6001234567890', list)?.id).toBe('a1');
    expect(resolveScan('amx-500', list)?.id).toBe('b2');
    expect(resolveScan('B2', list)?.id).toBe('b2');
    expect(resolveScan('amoxicillin', list)?.id).toBe('b2');
  });
  test('unknown or empty codes match nothing', () => {
    expect(resolveScan('0000', list)).toBeNull();
    expect(resolveScan('  ', list)).toBeNull();
  });
});

describe('role gating', () => {
  test.each(['CASHIER', 'PHARMACIST', 'BRANCH_MANAGER'])('%s may use the counter', (role) => {
    expect(canUseCounter({ role })).toBe(true);
    expect(counterGate({ role })).toEqual({ kind: 'allow' });
  });
  test('a pharmacy nurse may, a hospital nurse may not', () => {
    expect(canUseCounter({ role: 'NURSE' })).toBe(true);
    expect(canUseCounter({ role: 'NURSE', hospitalId: 'h1' })).toBe(false);
    expect(counterGate({ role: 'NURSE', hospitalId: 'h1' })).toEqual({ kind: 'redirect', to: '/hospital/nurse/dashboard' });
  });
  test.each([
    ['PATIENT', '/patient/dashboard'],
    ['PHARMACY', '/pharmacy/dashboard'],
    ['SUPER_ADMIN', '/super-admin/dashboard'],
    ['DOCTOR', '/hospital/doctor/dashboard'],
    ['HOSPITAL_ADMIN', '/hospital/admin/dashboard'],
  ])('%s is sent home to %s', (role, to) => {
    expect(counterGate({ role })).toEqual({ kind: 'redirect', to });
  });
  test('signed out goes to login with next=/cashier', () => {
    expect(counterGate(null)).toEqual({ kind: 'redirect', to: '/login?next=%2Fcashier' });
    expect(safeNextPath('/cashier')).toBe('/cashier');
  });
  test('a temporary password is changed first', () => {
    expect(counterGate({ role: 'CASHIER', requiresPasswordChange: true })).toEqual({ kind: 'redirect', to: '/staff/change-password' });
    expect(counterGate({ role: 'BRANCH_MANAGER', requiresPasswordChange: true })).toEqual({ kind: 'redirect', to: '/branch/change-password' });
  });
});

describe('installability files', () => {
  const root = path.join(__dirname, '../../..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/cashier.webmanifest'), 'utf8'));

  test('manifest is valid and installable', () => {
    expect(manifest.name).toBe('E-Vuze Counter');
    expect(manifest.short_name).toBe('Counter');
    expect(manifest.start_url).toBe('/cashier');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#FBF8F3');
    expect(manifest.theme_color).toBe('#1F5D4C');
    const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((i: { purpose: string }) => i.purpose === 'maskable')).toBe(true);
  });
  test('every icon is a local file', () => {
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('/')).toBe(true);
      expect(fs.existsSync(path.join(root, 'public', icon.src))).toBe(true);
    }
  });
  test('start_url is inside scope and nothing is remote', () => {
    expect(manifest.start_url.startsWith(manifest.scope === '/' ? '/' : manifest.scope)).toBe(true);
    expect(JSON.stringify(manifest)).not.toMatch(/https?:/);
  });
  test('print stylesheet targets 58 and 80 mm thermal paper without page margins', () => {
    const css = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8');
    expect(css).toMatch(/@page\s*{\s*margin:\s*0/);
    expect(css).toMatch(/@media print/);
    expect(css).toMatch(/#receipt-print\s*{[^}]*width:\s*80mm/);
    expect(css).toMatch(/body\.paper-58 #receipt-print\s*{[^}]*width:\s*58mm/);
    expect(css).toMatch(/monospace/);
    expect(css).toMatch(/\.no-print\s*{\s*display:\s*none/);
  });
});
