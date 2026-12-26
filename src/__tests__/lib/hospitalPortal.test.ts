import {
  buildHospitalProfilePayload, normalizeIdentifier, mapFoundPatient, buildWalkInPayload,
  triageRowsFromQueue, slotToIso, futureSlots, validateBooking, buildBookingPayload,
  validateFee, validateAnnouncement,
} from '@/lib/hospitalPortal';

describe('hospital portal helpers', () => {
  it('settings payload never carries email', () => {
    const body = buildHospitalProfilePayload({ hospitalName: ' CHUK ', address: 'KN 4', phone: '+250788', email: 'a@b.rw' });
    expect(body).toEqual({ name: 'CHUK', address: 'KN 4', phone: '+250788' });
    expect('email' in body).toBe(false);
  });

  it('identifier strips spaces and dashes', () => {
    expect(normalizeIdentifier(' +250 788-123 456 ')).toBe('+250788123456');
  });

  it('maps a found patient and rejects junk', () => {
    expect(mapFoundPatient({ id: 'p1', firstName: 'Ana', lastName: 'Uwase', phone: '1', nationalId: '2', dateOfBirth: '1990-05-01T00:00:00Z' }))
      .toMatchObject({ id: 'p1', name: 'Ana Uwase', dateOfBirth: '1990-05-01' });
    expect(mapFoundPatient(null)).toBeNull();
    expect(mapFoundPatient({ name: 'x' })).toBeNull();
  });

  it('walk-in payload matches CreateWalkInDto and drops empties', () => {
    expect(buildWalkInPayload({ patientId: 'p1', department: 'Cardiology', visitReason: ' ', doctorId: '' }))
      .toEqual({ patientId: 'p1', department: 'Cardiology' });
  });

  it('triage rows use the appointment id, not the Q- ticket', () => {
    const rows = triageRowsFromQueue([
      { id: 'Q-001', appointmentId: 'a1', appointmentStatus: 'ARRIVED', name: 'Bob', doctor: 'Dr X', department: 'GP', waitTime: '5 min' },
      { id: 'Q-002', appointmentId: 'a2', appointmentStatus: 'SCHEDULED', name: 'Eve' },
      { id: 'Q-003', name: 'No id', appointmentStatus: 'ARRIVED' },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ appointmentId: 'a1', ticket: 'Q-001', name: 'Bob' });
    expect(triageRowsFromQueue(undefined)).toEqual([]);
  });

  it('slots become Kigali booking dates and past ones are hidden', () => {
    expect(slotToIso('2030-01-02', '09:30', '+02:00')).toBe('2030-01-02T09:30:00+02:00');
    const now = new Date('2030-01-02T08:00:00.000Z'); // 10:00 Kigali
    expect(futureSlots('2030-01-02', ['09:30', '10:00', '10:30'], now)).toEqual(['10:30']);
  });

  it('booking validation and payload', () => {
    expect(validateBooking({})).toMatch(/patient/i);
    const ok = { patientId: 'p', doctorId: 'd', date: '2030-01-02', slot: '09:00', reason: ' cough ' };
    expect(validateBooking(ok)).toBeNull();
    expect(buildBookingPayload(ok)).toMatchObject({ patientId: 'p', doctorId: 'd', reason: 'cough', type: 'IN_PERSON' });
    expect(validateBooking({ ...ok, slot: '' })).toMatch(/slot/i);
  });

  it('fee and announcement validation', () => {
    expect(validateFee('', '10')).toBeTruthy();
    expect(validateFee('X-ray', '')).toBeTruthy();
    expect(validateFee('X-ray', '-1')).toBeTruthy();
    expect(validateFee('X-ray', '5000')).toBeNull();
    expect(validateAnnouncement(' ', '')).toBeTruthy();
    expect(validateAnnouncement('Closed Monday', 'ok')).toBeNull();
  });
});
