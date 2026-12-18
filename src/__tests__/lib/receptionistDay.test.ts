import { formatDayLabel, shiftDay, utcDayValue } from '@/lib/receptionistDay';

describe('receptionistDay', () => {
  it('takes the UTC calendar day of an instant', () => {
    expect(utcDayValue(new Date('2026-12-18T23:30:00.000Z'))).toBe('2026-12-18');
    expect(utcDayValue(new Date('2026-12-18T00:30:00.000Z'))).toBe('2026-12-18');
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
