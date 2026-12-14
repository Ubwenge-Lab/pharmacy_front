import { buildMrnIndex, patientRecordHref, patientRef } from '@/lib/doctorPatients';

describe('doctor patient id mapping', () => {
  it('links to the patient id, encoded', () => {
    expect(patientRecordHref('80000000-0000-0000-0001-000000000000')).toBe(
      '/hospital/doctor/patient/80000000-0000-0000-0001-000000000000',
    );
    expect(patientRecordHref('a/b')).toBe('/hospital/doctor/patient/a%2Fb');
  });

  it('indexes MRNs by patient id, preferring hospitalMrn', () => {
    const index = buildMrnIndex([
      { id: 'p1', mrn: 'MRN-1' },
      { id: 'p2', mrn: 'old', hospitalMrn: 'MRN-2' },
      { id: 'p3' },
    ]);
    expect(index.get('p1')).toBe('MRN-1');
    expect(index.get('p2')).toBe('MRN-2');
    expect(index.has('p3')).toBe(false);
  });

  it('falls back to a short id when there is no MRN', () => {
    expect(patientRef('abcdef123456', 'MRN-9')).toBe('MRN-9');
    expect(patientRef('abcdef123456')).toBe('#123456');
  });
});
