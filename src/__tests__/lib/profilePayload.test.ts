import { buildProfilePayload } from '@/lib/profilePayload';

const base = { firstName: 'Alice', address: 'Kigali', gender: 'MALE', insuranceCoverage: 80 };

describe('buildProfilePayload', () => {
  it('omits an empty date of birth', () => {
    const body = buildProfilePayload({ ...base, dateOfBirth: '' });
    expect('dateOfBirth' in body).toBe(false);
    expect(body.address).toBe('Kigali');
  });

  it('keeps a real date of birth', () => {
    expect(buildProfilePayload({ ...base, dateOfBirth: '1990-04-02' }).dateOfBirth).toBe('1990-04-02');
  });

  it('never sends insuranceCoverage', () => {
    expect('insuranceCoverage' in buildProfilePayload({ ...base, dateOfBirth: '1990-04-02' })).toBe(false);
  });
});
