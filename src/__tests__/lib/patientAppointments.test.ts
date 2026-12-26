import {
  appointmentStatusLabel,
  appointmentStatusTone,
  buildPatientBookingPayload,
  canCancel,
  dayValue,
  doctorDisplayName,
  nextDays,
  openSlots,
  slotToBookingDate,
  splitAppointments,
  unwrapList,
  validatePatientBooking,
} from '@/lib/patientAppointments';

const now = new Date('2026-12-18T10:00:00.000Z');

describe('patientAppointments', () => {
  it('sends the slot as Kigali wall clock with the offset (legacy Z only without one) and the trimmed reason', () => {
    expect(slotToBookingDate('2026-12-21', '09:00', '+02:00')).toBe('2026-12-21T09:00:00+02:00');
    expect(slotToBookingDate('2026-12-21', '09:00')).toBe('2026-12-21T09:00:00.000Z');
    expect(
      buildPatientBookingPayload({ doctorId: 'doc', date: '2026-12-21', slot: '09:00', reason: '  Follow-up  ' }),
    ).toEqual({ doctorId: 'doc', date: '2026-12-21T09:00:00.000Z', reason: 'Follow-up', type: 'IN_PERSON' });
    expect(
      buildPatientBookingPayload({ doctorId: 'doc', date: '2026-12-21', slot: '09:00', reason: 'x', utcOffset: '+02:00' }).date,
    ).toBe('2026-12-21T09:00:00+02:00');
  });

  it('validates the booking form in order', () => {
    expect(validatePatientBooking({})).toBe('Choose a doctor.');
    expect(validatePatientBooking({ doctorId: 'd' })).toBe('Choose a day.');
    expect(validatePatientBooking({ doctorId: 'd', date: '2026-12-21' })).toBe('Choose one of the open times.');
    expect(validatePatientBooking({ doctorId: 'd', date: '2026-12-21', slot: '09:00' })).toBe('Give a short reason for the visit.');
    expect(validatePatientBooking({ doctorId: 'd', date: '2026-12-21', slot: '09:00', reason: 'x'.repeat(501) })).toContain('under 500');
    expect(validatePatientBooking({ doctorId: 'd', date: '2026-12-21', slot: '09:00', reason: 'Follow-up' })).toBeNull();
  });

  it('splits upcoming from earlier and sorts each the right way', () => {
    const list = [
      { id: 'early', date: '2026-12-10T09:00:00.000Z', status: 'COMPLETED' },
      { id: 'later', date: '2026-12-22T09:00:00.000Z', status: 'SCHEDULED' },
      { id: 'soon', date: '2026-12-19T09:00:00.000Z', status: 'SCHEDULED' },
      { id: 'cancelled', date: '2026-12-30T09:00:00.000Z', status: 'CANCELLED' },
      { id: 'past-due', date: '2026-12-17T09:00:00.000Z', status: 'SCHEDULED' },
    ];
    const { upcoming, earlier } = splitAppointments(list, now);
    expect(upcoming.map((a) => a.id)).toEqual(['soon', 'later']);
    expect(earlier.map((a) => a.id)).toEqual(['cancelled', 'past-due', 'early']);
  });

  it('only lets a scheduled future appointment be cancelled', () => {
    expect(canCancel({ date: '2026-12-21T09:00:00.000Z', status: 'SCHEDULED' }, now)).toBe(true);
    expect(canCancel({ date: '2026-12-17T09:00:00.000Z', status: 'SCHEDULED' }, now)).toBe(false);
    expect(canCancel({ date: '2026-12-21T09:00:00.000Z', status: 'COMPLETED' }, now)).toBe(false);
    expect(canCancel({ date: '2026-12-21T09:00:00.000Z', status: 'CANCELLED' }, now)).toBe(false);
  });

  it('drops slots that have already started today', () => {
    const kigali1015 = new Date('2026-12-18T08:15:00.000Z'); // 10:15 in Kigali, whatever the machine's zone
    expect(openSlots('2026-12-18', ['09:00', '10:00', '10:30', '11:00'], kigali1015)).toEqual(['10:30', '11:00']);
    expect(openSlots('2026-12-19', ['09:00'], kigali1015)).toEqual(['09:00']);
  });

  it('builds fourteen day chips from the Kigali day', () => {
    const days = nextDays(14, new Date('2026-12-18T13:30:00.000Z'));
    expect(days).toHaveLength(14);
    expect(days[0].value).toBe('2026-12-18');
    expect(days[13].value).toBe('2026-12-31');
    expect(dayValue(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('names the doctor from the nested public fields', () => {
    expect(doctorDisplayName({ doctor: { firstName: 'Amina', lastName: 'Uwase' } })).toBe('Dr. Amina Uwase');
    expect(doctorDisplayName({ doctor: { firstName: 'Amina' } })).toBe('Dr. Amina');
    expect(doctorDisplayName({ doctor: null })).toBe('Doctor');
  });

  it('maps every status to a label and a tone', () => {
    expect(appointmentStatusLabel('SCHEDULED')).toBe('Scheduled');
    expect(appointmentStatusLabel('READY_FOR_DOCTOR')).toBe('Ready for the doctor');
    expect(appointmentStatusLabel('NO_SHOW')).toBe('Missed');
    expect(appointmentStatusTone('SCHEDULED')).toBe('action');
    expect(appointmentStatusTone('IN_TRIAGE')).toBe('amber');
    expect(appointmentStatusTone('CANCELLED')).toBe('clay');
    expect(appointmentStatusTone('COMPLETED')).toBe('muted');
  });

  it('unwraps a bare array or a data envelope, and nothing else', () => {
    expect(unwrapList([1, 2])).toEqual([1, 2]);
    expect(unwrapList({ data: [{ id: 'a' }] })).toEqual([{ id: 'a' }]);
    expect(unwrapList(null)).toEqual([]);
    expect(unwrapList({ data: 'nope' })).toEqual([]);
  });
});
