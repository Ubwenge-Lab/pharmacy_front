import { bookedWhen, canCancel, formatAppointmentWhen, nextDays, openSlots, splitAppointments } from '@/lib/patientAppointments';
import { joinWindow } from '@/lib/telemedicine';
import { normalizeAppointment } from '@/app/hospital/receptionist/appointment-list/normalizeAppointment';
import { kigaliDayValue } from '@/lib/receptionistDay';

// Stored `date` is the Kigali wall clock labelled UTC; startsAt is the real instant. Nothing here may depend on the machine's zone.
describe('appointment display is Kigali time', () => {
  const stored = { date: '2026-12-28T09:00:00.000Z' }; // 09:00 in Kigali = 07:00Z
  it('shows the stored wall clock as the Kigali time, with or without startsAt', () => {
    expect(formatAppointmentWhen(stored).time).toBe('09:00');
    expect(formatAppointmentWhen({ ...stored, startsAt: '2026-12-28T07:00:00.000Z' }).time).toBe('09:00');
    expect(formatAppointmentWhen({ date: 'x', startsAt: '2026-12-28T07:00:00.000Z' }).day).toBe('28 Dec 2026');
    expect(formatAppointmentWhen(stored, 'fr').weekday).toMatch(/lundi/i);
    expect(formatAppointmentWhen('bad')).toEqual({ day: '', time: '', weekday: '' });
  });
  it('the booked summary keeps the chosen Kigali slot digits', () => {
    expect(bookedWhen('2026-12-28', '09:30')).toBe('Mon 28 Dec, 09:30');
  });
  it('day chips start on the Kigali day (late evening UTC is already tomorrow in Kigali)', () => {
    const days = nextDays(3, new Date('2026-12-28T22:30:00.000Z'));
    expect(days.map((d) => d.value)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31']);
    expect(days[0]).toMatchObject({ weekday: 'Tue', day: '29', month: 'Dec' });
  });
  it('open slots compare real instants: 09:00 Kigali is gone at 07:01Z, 09:30 is not', () => {
    const now = new Date('2026-12-28T07:01:00.000Z');
    expect(openSlots('2026-12-28', ['08:30', '09:00', '09:30'], now)).toEqual(['09:30']);
    expect(openSlots('2026-12-29', ['00:00'], now)).toEqual(['00:00']);
  });
  it('upcoming, earlier and cancel use the real instant', () => {
    const item = { id: 'a', date: '2026-12-28T09:00:00.000Z', status: 'SCHEDULED', type: 'IN_PERSON' };
    // 07:30Z is 09:30 Kigali: the 09:00 visit has started even though the stored digits say 09:00Z is still ahead
    expect(splitAppointments([item], new Date('2026-12-28T07:30:00.000Z')).earlier).toHaveLength(1);
    expect(splitAppointments([item], new Date('2026-12-28T06:30:00.000Z')).upcoming).toHaveLength(1);
    expect(canCancel(item, new Date('2026-12-28T06:59:00.000Z'))).toBe(true);
    expect(canCancel(item, new Date('2026-12-28T07:01:00.000Z'))).toBe(false);
  });
  it('the join window opens 15 minutes before the real start', () => {
    expect(joinWindow(stored)).toEqual({ opensAt: '2026-12-28T06:45:00.000Z', closesAt: '2026-12-28T08:30:00.000Z' });
  });
});

describe('hospital lists', () => {
  it('receptionist rows: scheduledAt is stored wall clock, shown as Kigali time and day', () => {
    const r = normalizeAppointment({ id: 'a', scheduledAt: '2026-12-28T14:30:00.000Z', status: 'SCHEDULED' });
    expect(r.appointmentTime).toBe('14:30');
    expect(r.date).toBe('2026-12-28');
    expect(normalizeAppointment({ id: 'b', scheduledAt: '2026-12-28T23:30:00.000Z' }).date).toBe('2026-12-28');
    expect(normalizeAppointment({ id: 'c', scheduledAt: '2026-12-28T00:15:00.000Z' }).date).toBe('2026-12-28');
  });
  it("the receptionist's today is the Kigali day", () => {
    expect(kigaliDayValue(new Date('2026-12-28T22:10:00.000Z'))).toBe('2026-12-29');
  });
});
