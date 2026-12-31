// Demo data for the tutorial screenshots. Every name, number and date here is invented sample data.
// Cash only: nothing in this file names a payment provider.
export const HOSPITAL_ID = 'h-demo';
export const HOSPITAL = { id: HOSPITAL_ID, name: 'Sample Hospital', address: 'KG 7 Ave, Kigali' };
export const DOCTOR = { id: 'd-demo', firstName: 'Claire', lastName: 'Demo', specialization: 'General practice' };
export const PATIENT_USER = { id: 'u-pat', email: 'patient@example.org', role: 'PATIENT', isVerified: true, profile: { firstName: 'Demo', lastName: 'Patient' } };

const iso = (days, h, m = 0) => {
  const d = new Date('2026-12-28T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(h, m, 0, 0);
  return d.toISOString();
};

export const findResults = {
  results: [
    { medicationId: 'm1', name: 'Amoxicillin 500 mg', chemicalName: 'Amoxicillin', price: 900, requiresPrescription: false, pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A', branchId: 'b1', branchName: 'Kimihurura', address: 'KG 9 Ave, Kigali', phone: null, distanceKm: 0.8, inStock: true },
    { medicationId: 'm2', name: 'Amoxicillin 500 mg', chemicalName: 'Amoxicillin', price: 1400, requiresPrescription: false, pharmacyId: 'p2', pharmacyName: 'Sample Pharmacy B', branchId: 'b2', branchName: 'Remera', address: 'KG 11 Ave, Kigali', phone: null, distanceKm: 1.6, inStock: true },
    { medicationId: 'm3', name: 'Amoxicillin 500 mg', chemicalName: 'Amoxicillin', price: 2500, requiresPrescription: false, pharmacyId: 'p3', pharmacyName: 'Sample Pharmacy C', branchId: 'b3', branchName: 'Nyarugenge', address: 'KN 3 Rd, Kigali', phone: null, distanceKm: 2.4, inStock: true },
  ],
  nearestOutsideRadius: [],
};

export const cartItems = [
  { medicationId: 'm1', name: 'Amoxicillin 500 mg', price: 900, quantity: 2, pharmacyId: 'p1', branchId: 'b1', pharmacyName: 'Sample Pharmacy A', requiresPrescription: false },
];

export const appointments = [
  { id: 'a1', date: iso(0, 7, 10), status: 'SCHEDULED', type: 'ONLINE', reason: 'Follow-up on a cough', telemedicine: null, doctor: DOCTOR, hospital: HOSPITAL },
  { id: 'a2', date: iso(3, 10, 0), status: 'SCHEDULED', type: 'IN_PERSON', reason: 'Check-up', doctor: DOCTOR, hospital: HOSPITAL },
];

export const order = {
  id: 'o-demo-0001',
  orderNumber: 'EV-1042',
  status: 'READY_FOR_PICKUP',
  type: 'PICKUP',
  total: 1800,
  paymentMethod: 'CASH',
  paymentStatus: 'PENDING',
  createdAt: '2026-12-28T06:40:00.000Z',
  pharmacy: { id: 'p1', name: 'Sample Pharmacy A', address: 'KG 9 Ave, Kigali', phone: '+250 700 000 000' },
  branch: { id: 'b1', name: 'Kimihurura', address: 'KG 9 Ave, Kigali' },
  patient: { firstName: 'Demo', lastName: 'Patient' },
  items: [{ id: 'i1', quantity: 2, price: 900, medication: { id: 'm1', name: 'Amoxicillin 500 mg' } }],
  orderItems: [{ id: 'i1', quantity: 2, price: 900, medication: { id: 'm1', name: 'Amoxicillin 500 mg' } }],
};

export const hospitals = [HOSPITAL];
export const doctors = [DOCTOR];
export const slots = { slots: ['09:00', '09:30', '10:00', '10:30', '11:30', '14:00', '14:30', '15:00'] };
export const fee = { consultationFee: 5000 };

// ---- Pharmacy track (a pharmacist at the counter) ----
export const PHARMACIST_USER = { id: 'u-ph', email: 'pharmacist@example.org', role: 'PHARMACIST', isVerified: true, profile: { firstName: 'Demo', lastName: 'Pharmacist' } };
export const staffProfile = {
  id: 'u-ph',
  email: 'pharmacist@example.org',
  firstName: 'Demo',
  lastName: 'Pharmacist',
  role: 'PHARMACIST',
  permissions: { permissions: ['UPDATE_ORDER_STATUS', 'CANCEL_ORDERS', 'VIEW_ORDERS', 'PROCESS_SALES', 'MANAGE_INVENTORY', 'VIEW_INVENTORY', 'APPROVE_PRESCRIPTIONS'] },
};
const item = (id, name, quantity, price) => ({ id, quantity, price, medication: { id: 'm-' + id, name } });
export const pharmacyOrders = (status) => [
  { id: 'o1', orderNumber: 'EV-1043', status, type: 'PICKUP', total: 3200, paymentMethod: 'CASH', paymentStatus: 'PENDING', createdAt: '2026-12-28T06:20:00.000Z', patient: { firstName: 'Demo', lastName: 'Patient', phone: '+250 700 000 001' }, pharmacy: { id: 'p1', name: 'Sample Pharmacy A' }, orderItems: [item('1', 'Amoxicillin 500 mg', 2, 900), item('2', 'Paracetamol 500 mg', 2, 700)] },
  { id: 'o2', orderNumber: 'EV-1042', status: 'READY_FOR_PICKUP', type: 'PICKUP', total: 1800, paymentMethod: 'CASH', paymentStatus: 'PENDING', createdAt: '2026-12-28T05:40:00.000Z', patient: { firstName: 'Sample', lastName: 'Visitor' }, pharmacy: { id: 'p1', name: 'Sample Pharmacy A' }, orderItems: [item('3', 'Amoxicillin 500 mg', 2, 900)] },
];
export const tillMedicines = [
  { id: 'tm1', name: 'Amoxicillin 500 mg', price: 900, quantity: 40, category: 'Antibiotic', requiresPrescription: false },
  { id: 'tm2', name: 'Paracetamol 500 mg', price: 700, quantity: 120, category: 'Pain relief', requiresPrescription: false },
  { id: 'tm3', name: 'Oral rehydration salts', price: 400, quantity: 60, category: 'Hydration', requiresPrescription: false },
  { id: 'tm4', name: 'Ibuprofen 400 mg', price: 1100, quantity: 25, category: 'Pain relief', requiresPrescription: false },
];
export const sale = { id: 's1', total: 2000, change: 0 };
export const receipt = {
  id: 's1', saleNumber: 'S-0001', total: 2000, subtotal: 2000, paymentMethod: 'CASH', amountReceived: 2000, change: 0, createdAt: '2026-12-28T07:00:00.000Z',
  items: [{ id: 'r1', name: 'Amoxicillin 500 mg', quantity: 1, unitPrice: 900, total: 900 }, { id: 'r2', name: 'Ibuprofen 400 mg', quantity: 1, unitPrice: 1100, total: 1100 }],
};

// ---- Hospital track ----
export const RECEPTIONIST_USER = { id: 'u-rc', email: 'reception@example.org', role: 'RECEPTIONIST', isVerified: true, hospitalId: HOSPITAL_ID, hospitalName: HOSPITAL.name, status: 'ACTIVE', profile: { firstName: 'Demo', lastName: 'Reception' } };
export const DOCTOR_USER = { id: 'u-dr', email: 'doctor@example.org', role: 'DOCTOR', isVerified: true, hospitalId: HOSPITAL_ID, hospitalName: HOSPITAL.name, status: 'ACTIVE', profile: { firstName: 'Claire', lastName: 'Demo' } };
export const receptionQueue = [
  { id: '1', appointmentId: 'a-q1', name: 'Demo Patient', doctor: 'Dr. Claire Demo', department: 'General practice', waitTime: '8 min', status: 'WAITING' },
  { id: '2', appointmentId: 'a-q2', name: 'Sample Visitor', doctor: 'Dr. Claire Demo', department: 'General practice', waitTime: '3 min', status: 'CALLED' },
];
export const receptionExpected = [
  { id: 'a-e1', patientName: 'Example Person', doctorName: 'Dr. Claire Demo', specialty: 'General practice', scheduledAt: '2026-12-28T08:30:00.000Z', status: 'SCHEDULED' },
  { id: 'a-e2', patientName: 'Another Example', doctorName: 'Dr. Claire Demo', specialty: 'General practice', scheduledAt: '2026-12-28T09:00:00.000Z', status: 'SCHEDULED' },
];
const dp = { firstName: 'Demo', lastName: 'Patient', phone: '+250 700 000 001', mrn: 'MRN-0001', gender: 'F', dateOfBirth: '1990-04-12' };
export const doctorAppointments = [
  { id: 'a-d1', patientId: 'pt1', hospitalId: HOSPITAL_ID, date: '2026-12-28T07:30:00.000Z', status: 'SCHEDULED', type: 'IN_PERSON', reason: 'Cough for two weeks', notes: null, diagnosisSummary: null, doctorRecommendations: null, patient: dp, doctor: DOCTOR, hospital: { id: HOSPITAL_ID, name: HOSPITAL.name } },
  { id: 'a-d0', patientId: 'pt1', hospitalId: HOSPITAL_ID, date: '2026-11-20T07:30:00.000Z', status: 'COMPLETED', type: 'IN_PERSON', reason: 'Check-up', notes: 'Routine visit.', diagnosisSummary: 'Healthy', doctorRecommendations: 'Drink water, return if symptoms continue.', patient: dp, doctor: DOCTOR, hospital: { id: HOSPITAL_ID, name: HOSPITAL.name } },
];
export const drugStock = [{ id: 'ds1', quantity: 50, drug: { brandName: 'Amoxil', genericName: 'Amoxicillin', dosageStrength: '500 mg', dosageForm: 'Capsule' } }];

export const suggestions = { suggestions: [{ text: 'Amoxicillin 500 mg', kind: 'medicine' }, { text: 'Amoxicillin 250 mg', kind: 'medicine' }] };
const o3 = (status, id, n, who) => ({ id, orderNumber: n, status, type: 'PICKUP', total: 1800, paymentMethod: 'CASH', paymentStatus: 'PENDING', createdAt: '2026-12-28T06:00:00.000Z', patient: { firstName: who, lastName: 'Patient' }, pharmacy: { id: 'p1', name: 'Sample Pharmacy A' }, orderItems: [{ id: 'x' + id, quantity: 2, price: 900, medication: { id: 'mm', name: 'Amoxicillin 500 mg' } }] });
export const pharmacyOrdersMixed = [o3('READY_FOR_PICKUP', 'o10', 'EV-1042', 'Demo'), o3('PREPARING', 'o11', 'EV-1043', 'Sample'), o3('PENDING', 'o12', 'EV-1044', 'Example')];
