import {
  buildStockUpdatePayload,
  daysUntilExpiry,
  drugDetail,
  drugLabel,
  expiryNote,
  filterStock,
  formatStockDay,
  isExpiringSoon,
  stockState,
  stockUpdateError,
  summarize,
  type HospitalStockItem,
} from '@/lib/hospitalInventory';

const now = new Date('2026-12-18T10:00:00.000Z');

function item(over: Partial<HospitalStockItem> = {}): HospitalStockItem {
  return {
    hospitalId: 'h1',
    drugId: 'd1',
    quantity: 40,
    unitPrice: '1200.00',
    expiryDate: '2027-06-01T00:00:00.000Z',
    reorderLevel: 10,
    lastUpdated: '2026-12-10T09:00:00.000Z',
    drug: { brandName: 'Amoxyl', genericName: 'Amoxicillin', dosageStrength: '500mg', dosageForm: 'Capsule' },
    ...over,
  };
}

describe('hospitalInventory', () => {
  it('classifies stock as out, low or ok', () => {
    expect(stockState(item({ quantity: 0, reorderLevel: 10 }))).toBe('out');
    expect(stockState(item({ quantity: 10, reorderLevel: 10 }))).toBe('low');
    expect(stockState(item({ quantity: 11, reorderLevel: 10 }))).toBe('ok');
  });

  it('counts expiry days and flags the 30-day window, expired included', () => {
    expect(daysUntilExpiry('2026-12-28T10:00:00.000Z', now)).toBe(10);
    expect(daysUntilExpiry('not-a-date', now)).toBeNull();
    expect(isExpiringSoon(item({ expiryDate: '2026-12-28T10:00:00.000Z' }), now)).toBe(true);
    expect(isExpiringSoon(item({ expiryDate: '2026-12-01T00:00:00.000Z' }), now)).toBe(true);
    expect(isExpiringSoon(item({ expiryDate: '2027-06-01T00:00:00.000Z' }), now)).toBe(false);
  });

  it('writes human expiry notes only inside the window', () => {
    expect(expiryNote('2026-12-18T12:00:00.000Z', now)).toBe('Expires today');
    expect(expiryNote('2026-12-19T10:00:00.000Z', now)).toBe('Expires tomorrow');
    expect(expiryNote('2026-12-28T10:00:00.000Z', now)).toBe('Expires in 10 days');
    expect(expiryNote('2026-12-01T00:00:00.000Z', now)).toBe('Expired 17 days ago');
    expect(expiryNote('2026-12-17T00:00:00.000Z', now)).toBe('Expired yesterday');
    expect(expiryNote('2027-06-01T00:00:00.000Z', now)).toBe('');
  });

  it('formats days in UTC and labels drugs', () => {
    expect(formatStockDay('2027-06-01T00:00:00.000Z')).toBe('1 Jun 2027');
    expect(formatStockDay('nope')).toBe('Not recorded');
    expect(drugLabel(item())).toBe('Amoxyl');
    expect(drugDetail(item())).toBe('Amoxicillin \u00b7 500mg \u00b7 Capsule');
    expect(drugLabel(item({ drug: { brandName: '', genericName: 'Paracetamol' } }))).toBe('Paracetamol');
  });

  it('filters by state, expiry and search', () => {
    const list = [
      item({ drugId: 'a', quantity: 40 }),
      item({ drugId: 'b', quantity: 5 }),
      item({ drugId: 'c', quantity: 0 }),
      item({ drugId: 'd', quantity: 30, expiryDate: '2026-12-25T00:00:00.000Z', drug: { brandName: 'Zithro', genericName: 'Azithromycin' } }),
    ];
    expect(filterStock(list, 'all', '', now).map((i) => i.drugId)).toEqual(['a', 'b', 'c', 'd']);
    expect(filterStock(list, 'low', '', now).map((i) => i.drugId)).toEqual(['b']);
    expect(filterStock(list, 'out', '', now).map((i) => i.drugId)).toEqual(['c']);
    expect(filterStock(list, 'expiring', '', now).map((i) => i.drugId)).toEqual(['d']);
    expect(filterStock(list, 'all', 'azithro', now).map((i) => i.drugId)).toEqual(['d']);
    expect(filterStock(list, 'all', 'amoxicillin', now)).toHaveLength(3);
  });

  it('summarises counts and units', () => {
    const list = [
      item({ drugId: 'a', quantity: 40 }),
      item({ drugId: 'b', quantity: 5 }),
      item({ drugId: 'c', quantity: 0 }),
      item({ drugId: 'd', quantity: 30, expiryDate: '2026-12-25T00:00:00.000Z' }),
    ];
    expect(summarize(list, now)).toEqual({ total: 4, units: 75, low: 1, out: 1, expiring: 1 });
  });

  it('validates and builds the update payload', () => {
    expect(stockUpdateError('', '10')).toBe('Quantity on hand is required.');
    expect(stockUpdateError('5', '')).toBe('Reorder level is required.');
    expect(stockUpdateError('-1', '10')).toContain('whole number');
    expect(stockUpdateError('1.5', '10')).toContain('whole number');
    expect(stockUpdateError(' 12 ', ' 5 ')).toBeNull();
    expect(buildStockUpdatePayload(' 12 ', ' 5 ')).toEqual({ qtyOnHand: 12, reorderLevel: 5 });
  });
});
