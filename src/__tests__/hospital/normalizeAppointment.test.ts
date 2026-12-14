import { normalizeAppointment } from '@/app/hospital/receptionist/appointment-list/normalizeAppointment';

describe('normalizeAppointment', () => {
  it('maps the API shape to the table shape', () => {
    const row = normalizeAppointment({
      id: 'a1',
      patientName: 'Alice Uwase',
      doctorName: 'Dr. Jane Doe',
      specialty: 'Cardiology',
      scheduledAt: '2026-12-15T09:30:00.000Z',
      status: 'checked_in',
    });
    expect(row).toMatchObject({
      id: 'a1',
      name: 'Alice Uwase',
      doctor: 'Dr. Jane Doe',
      department: 'Cardiology',
      status: 'CHECKED IN',
      date: '2026-12-15',
    });
    expect(row.appointmentTime).not.toBe('');
  });

  it('tolerates missing fields without producing undefined', () => {
    const row = normalizeAppointment({ id: 'a2' });
    expect(row.name).toBe('');
    expect(row.doctor).toBe('');
    expect(row.department).toBe('');
    expect(() => row.name.toLowerCase()).not.toThrow();
    expect(() => normalizeAppointment(null)).not.toThrow();
  });
});
