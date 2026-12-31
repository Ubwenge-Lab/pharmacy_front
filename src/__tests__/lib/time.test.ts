import { appointmentInstant, formatKigaliDate, formatKigaliDateTime, formatKigaliTime, kigaliDayKey, kigaliWallToInstant, toInstant, KIGALI_LABEL } from '@/lib/time';

// These run in whatever zone the machine has; the TZ-independence is the point.
describe('Kigali time formatting', () => {
  it('a real instant is shown at UTC+2', () => {
    expect(formatKigaliTime('2026-12-28T07:00:00.000Z')).toBe('09:00');
    expect(formatKigaliTime('2026-12-28T22:30:00.000Z')).toBe('00:30');
    expect(kigaliDayKey('2026-12-28T22:30:00.000Z')).toBe('2026-12-29');
    expect(kigaliDayKey('2026-12-28T21:59:00.000Z')).toBe('2026-12-28');
  });
  it('date, date and time, label, per language', () => {
    expect(formatKigaliDate('2026-12-28T07:00:00.000Z', 'en')).toBe('28 Dec 2026');
    expect(formatKigaliDate('2026-12-28T07:00:00.000Z', 'en', { weekday: 'short', year: false })).toBe('Mon 28 Dec');
    expect(formatKigaliDateTime('2026-12-28T07:00:00.000Z', 'en')).toBe('Mon 28 Dec, 09:00');
    expect(formatKigaliDateTime('2026-12-28T07:00:00.000Z', 'en', { label: true })).toBe('Mon 28 Dec, 09:00 (Kigali time)');
    expect(formatKigaliDateTime('2026-12-28T07:00:00.000Z', 'fr', { label: true })).toMatch(/09:00 \(heure de Kigali\)$/);
    expect(formatKigaliDateTime('2026-12-28T07:00:00.000Z', 'fr')).toMatch(/déc/);
    expect(formatKigaliDateTime('2026-12-28T07:00:00.000Z', 'rw', { label: true })).toMatch(/09:00 \(isaha ya Kigali\)$/);
    expect(KIGALI_LABEL.rw).toBe('isaha ya Kigali');
  });
  it('bad input gives an empty string, never "Invalid Date"', () => {
    expect(formatKigaliDateTime('nope')).toBe('');
    expect(formatKigaliTime(null)).toBe('');
    expect(toInstant(undefined)).toBeNull();
  });
});

describe('appointment instants', () => {
  it('prefers startsAt (the real instant)', () => {
    expect(appointmentInstant({ date: '2026-12-28T09:00:00.000Z', startsAt: '2026-12-28T07:00:00.000Z' })!.toISOString()).toBe('2026-12-28T07:00:00.000Z');
  });
  it('without startsAt, date is the Kigali wall clock labelled UTC: the real instant is 2 h earlier and it still reads 09:00', () => {
    const i = appointmentInstant({ date: '2026-12-28T09:00:00.000Z' })!;
    expect(i.toISOString()).toBe('2026-12-28T07:00:00.000Z');
    expect(formatKigaliTime(i)).toBe('09:00');
  });
  it('reads scheduledAt of receptionist rows the same way; nothing gives null', () => {
    expect(formatKigaliTime(appointmentInstant({ scheduledAt: '2026-12-28T14:30:00.000Z' }))).toBe('14:30');
    expect(appointmentInstant({})).toBeNull();
    expect(appointmentInstant(null)).toBeNull();
  });
  it('a Kigali slot becomes its real instant', () => {
    expect(kigaliWallToInstant('2026-12-28', '09:00')!.toISOString()).toBe('2026-12-28T07:00:00.000Z');
  });
});

describe('Kinyarwanda names when the browser has no Kinyarwanda date data', () => {
  test('own weekday and month names are used', () => {
    const spy = jest.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([]);
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const t = require('@/lib/time') as typeof import('@/lib/time');
      const d = '2026-12-31T08:00:00Z'; // Thursday in Kigali
      expect(t.formatKigaliPart(d, 'rw', 'weekday-long')).toBe('Kuwa kane');
      expect(t.formatKigaliPart(d, 'rw', 'weekday-short')).toBe('Kan');
      expect(t.formatKigaliDate(d, 'rw', { weekday: 'short' })).toBe('Kan 31 Uku 2026');
      expect(t.formatKigaliDate(d, 'rw', { year: false })).toBe('31 Uku');
    });
    spy.mockRestore();
  });
});

describe('appointment instants after the switch to TRUE_UTC (startsAt wins, midnight stays on the right day)', () => {
  it('a 00:30 Kigali visit stored as 22:30Z the day before reads 00:30 on the next Kigali day', () => {
    const row = { date: '2026-12-26T22:30:00.000Z', scheduledAt: '2026-12-26T22:30:00.000Z', startsAt: '2026-12-26T22:30:00.000Z' };
    const i = appointmentInstant(row)!;
    expect(formatKigaliTime(i)).toBe('00:30');
    expect(kigaliDayKey(i)).toBe('2026-12-27');
  });
  it('the Kigali day boundary is exactly 22:00Z', () => {
    expect(kigaliDayKey('2026-12-26T21:59:59.000Z')).toBe('2026-12-26');
    expect(kigaliDayKey('2026-12-26T22:00:00.000Z')).toBe('2026-12-27');
  });
  it('localDate + localTime also give the right instant when startsAt is missing', () => {
    expect(appointmentInstant({ date: '2026-12-26T22:30:00.000Z', localDate: '2026-12-27', localTime: '00:30' })!.toISOString()).toBe('2026-12-26T22:30:00.000Z');
  });
});
