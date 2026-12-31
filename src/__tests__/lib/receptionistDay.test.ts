import { formatDayLabel, kigaliDayValue, shiftDay } from '@/lib/receptionistDay';

describe('receptionistDay', () => {
  it('takes the Kigali calendar day of an instant (UTC+2)', () => {
    expect(kigaliDayValue(new Date('2026-12-18T21:30:00.000Z'))).toBe('2026-12-18');
    expect(kigaliDayValue(new Date('2026-12-18T22:30:00.000Z'))).toBe('2026-12-19');
    expect(kigaliDayValue(new Date('2026-12-18T00:30:00.000Z'))).toBe('2026-12-18');
  });

  it('steps forward and back across month and year boundaries', () => {
    expect(shiftDay('2026-12-18', 1)).toBe('2026-12-19');
    expect(shiftDay('2026-12-18', -1)).toBe('2026-12-17');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftDay('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('formats a day label in UTC so it never slips a day', () => {
    expect(formatDayLabel('2026-12-21')).toBe('Mon, 21 Dec 2026');
    expect(formatDayLabel('not-a-date')).toBe('not-a-date');
  });
});
