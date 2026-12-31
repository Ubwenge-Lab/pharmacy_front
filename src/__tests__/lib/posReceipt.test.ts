import { receiptLines } from '@/lib/posReceipt';

describe('receiptLines', () => {
  it('reads the sale-time snapshot the API returns', () => {
    const lines = receiptLines([
      { id: 'a', name: 'MEFSAL-7.5', quantity: 2, unitPrice: '900.00', total: '1800.00' },
      { id: 'b', name: 'KETESSE', quantity: 1, unitPrice: '2100.00', total: '2100.00' },
    ]);
    expect(lines).toEqual([
      { key: 'a', name: 'MEFSAL-7.5', quantity: 2, unitPrice: 900, lineTotal: 1800 },
      { key: 'b', name: 'KETESSE', quantity: 1, unitPrice: 2100, lineTotal: 2100 },
    ]);
  });

  it('falls back to the older medication/price shape and computes the line total', () => {
    const [line] = receiptLines([{ medication: { name: 'Amoxicillin 500mg' }, quantity: 3, price: 1900 }]);
    expect(line).toMatchObject({ name: 'Amoxicillin 500mg', quantity: 3, unitPrice: 1900, lineTotal: 5700 });
  });

  it('never prints NaN or an empty name', () => {
    const [line] = receiptLines([{ quantity: 'x' as unknown as number }]);
    expect(line).toMatchObject({ name: 'Unnamed item', quantity: 0, unitPrice: 0, lineTotal: 0 });
    expect(receiptLines(undefined)).toEqual([]);
  });
});
