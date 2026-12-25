import * as M from '../tutorial/mocks.mjs';
const leaveApi = [
  [/leave\/types/, [{ type: 'ANNUAL', label: 'Annual leave', defaultDays: 18, description: 'Paid yearly leave.', legalReference: 'Labour law' }, { type: 'SICK', label: 'Sick leave', defaultDays: 0, description: 'With a certificate.', legalReference: 'Labour law' }]],
  [/leave\/my-requests/, []],
  [/leave\/my-balances/, [{ leaveType: 'ANNUAL', allocatedDays: 18, usedDays: 3, remainingDays: 15 }]],
  [/staff\/profile\/me/, M.staffProfile], [/notifications/, []],
];
export const CASES = [
  { name: 'staff-leave', role: 'PHARMACIST', user: M.PHARMACIST_USER, path: '/staff/leave', api: leaveApi },
];
