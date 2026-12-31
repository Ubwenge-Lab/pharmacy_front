import { appointmentInstant, bookingDate, slotsUtcOffset } from '@/lib/time';
import { buildBookingPayload, futureSlots } from '@/lib/hospitalPortal';
import { normalizeAppointment } from '@/app/hospital/receptionist/appointment-list/normalizeAppointment';

// Run under TZ=America/Los_Angeles and TZ=Pacific/Auckland: nothing may depend on the machine's zone.
describe('booking date (Kigali wall clock with offset)', () => {
  it('sends the slot with the offset of the slots reply', () => {
    expect(bookingDate('2026-12-21', '09:00', '+02:00')).toBe('2026-12-21T09:00:00+02:00');
    expect(bookingDate('2026-12-21', '16:30', slotsUtcOffset({ slots: [], utcOffset: '+02:00' }))).toBe('2026-12-21T16:30:00+02:00');
  });
  it('falls back to the legacy Z form only when the reply has no utcOffset', () => {
    expect(slotsUtcOffset({ slots: ['09:00'] })).toBeUndefined();
    expect(slotsUtcOffset({ utcOffset: 'junk' })).toBeUndefined();
    expect(slotsUtcOffset(undefined)).toBeUndefined();
    expect(bookingDate('2026-12-21', '09:00', undefined)).toBe('2026-12-21T09:00:00.000Z');
  });
  it('receptionist payload does not use the browser zone', () => {
    const p = buildBookingPayload({ patientId: 'p', doctorId: 'd', date: '2026-12-21', slot: '09:00', reason: ' r ', utcOffset: '+02:00' });
    expect(p).toEqual({ patientId: 'p', doctorId: 'd', date: '2026-12-21T09:00:00+02:00', reason: 'r', type: 'IN_PERSON' });
    expect(buildBookingPayload({ patientId: 'p', doctorId: 'd', date: '2026-12-21', slot: '09:00', reason: 'r' }).date).toBe('2026-12-21T09:00:00.000Z');
  });
  it('futureSlots compares Kigali instants', () => {
    const now = new Date('2026-12-21T07:30:00.000Z'); // 09:30 Kigali
    expect(futureSlots('2026-12-21', ['09:00', '09:30', '10:00'], now)).toEqual(['10:00']);
  });
});

describe('reading an appointment time', () => {
  // 09:00 Kigali on 2026-12-21 = 07:00Z real instant.
  const wallAsUtc = { date: '2026-12-21T09:00:00.000Z', startsAt: '2026-12-21T07:00:00.000Z', localDate: '2026-12-21', localTime: '09:00' };
  const trueUtc = { date: '2026-12-21T07:00:00.000Z', startsAt: '2026-12-21T07:00:00.000Z', localDate: '2026-12-21', localTime: '09:00' };
  const real = '2026-12-21T07:00:00.000Z';

  it('prefers startsAt in both storage modes', () => {
    expect(appointmentInstant(wallAsUtc)?.toISOString()).toBe(real);
    expect(appointmentInstant(trueUtc)?.toISOString()).toBe(real);
  });
  it('uses localDate + localTime when startsAt is missing, in both modes', () => {
    expect(appointmentInstant({ date: wallAsUtc.date, localDate: '2026-12-21', localTime: '09:00' })?.toISOString()).toBe(real);
    expect(appointmentInstant({ date: trueUtc.date, localDate: '2026-12-21', localTime: '09:00' })?.toISOString()).toBe(real);
  });
  it('keeps the WALL_AS_UTC reading of a stored date with nothing else (older server, receptionist list today)', () => {
    expect(appointmentInstant({ scheduledAt: '2026-12-21T09:00:00.000Z' })?.toISOString()).toBe(real);
  });
  it('receptionist rows show 09:00 / 2026-12-21 in both data shapes', () => {
    for (const raw of [
      { id: 'a', scheduledAt: '2026-12-21T09:00:00.000Z' }, // WALL_AS_UTC, no startsAt (today)
      { id: 'a', scheduledAt: '2026-12-21T09:00:00.000Z', startsAt: real, localDate: '2026-12-21', localTime: '09:00' }, // WALL_AS_UTC with new fields
      { id: 'a', scheduledAt: real, startsAt: real, localDate: '2026-12-21', localTime: '09:00' }, // TRUE_UTC with new fields
    ]) {
      const n = normalizeAppointment(raw);
      expect(n.appointmentTime).toBe('09:00');
      expect(n.date).toBe('2026-12-21');
    }
  });
  it('a Kigali evening time keeps its own calendar day whatever the browser zone', () => {
    const n = normalizeAppointment({ id: 'b', scheduledAt: '2026-12-21T23:30:00.000Z', startsAt: '2026-12-21T21:30:00.000Z', localDate: '2026-12-21', localTime: '23:30' });
    expect(n.appointmentTime).toBe('23:30');
    expect(n.date).toBe('2026-12-21');
  });
});
