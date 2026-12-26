import { validateBranchForm } from '@/lib/branchForm';

const ok = { name: 'Remera', address: 'KG 11 Ave', phone: '0788000000', branchManagerEmail: 'm@x.rw', latitude: '-1.95', longitude: '30.1' };

describe('validateBranchForm', () => {
  it('accepts a complete form', () => {
    expect(validateBranchForm(ok)).toEqual({});
  });
  it('flags each missing field', () => {
    const errs = validateBranchForm({ name: '', address: '', phone: '', branchManagerEmail: 'nope', latitude: '', longitude: '' });
    expect(Object.keys(errs).sort()).toEqual(['address', 'branchManagerEmail', 'latitude', 'longitude', 'name', 'phone']);
  });
  it('bounds the coordinates', () => {
    const errs = validateBranchForm({ ...ok, latitude: '91', longitude: '-181' });
    expect(errs.latitude).toMatch(/-90 and 90/);
    expect(errs.longitude).toMatch(/-180 and 180/);
  });
});
