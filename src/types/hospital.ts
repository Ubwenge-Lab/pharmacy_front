// src/types/hospital.ts

export type EntryColor = 'blue' | 'green' | 'orange' | 'purple' | 'red' | (string & {});

export interface ScheduleEntry {
  id: string;
  patientName: string;
  time: string;
  date: string; // ISO string or yyyy-MM-dd
  color: EntryColor;
  type?: string;
  // Fields from dev
  doctorId?: string;
  doctorName?: string;
  startTime?: string;
  endTime?: string;
  appointmentType?: 'IN_PERSON' | 'ONLINE';
}

// ── Messages ──────────────────────────────────────────────────────────────────

export type MessageDirection = 'SENT' | 'RECEIVED';

export interface Message {
  id: string;
  text: string;
  direction: MessageDirection;
  timestamp: string;
}

export interface Conversation {
  id: string;
  senderName: string;
  role: string;
  lastMessage: string;
  timestamp: string;
  unread: number;
  unreadCount?: number; // Keep for compatibility with my UI
  initials?: string;    // Keep for UI display
  messages: Message[];
}

// ── Auth / User ───────────────────────────────────────────────────────────────

export type HospitalRole = 'HOSPITAL_ADMIN' | 'DOCTOR' | 'NURSE' | 'RECEPTIONIST';

// ── Dashboard ─────────────────────────────────────────────────────────────────
// Source: GET /api/hospitals/:hospitalId/dashboard/stats

export interface DashboardStats {
  totalAppointments: {
    thisMonth: number;
    allTime: number;
  };
  appointmentsByStatus: {
    PENDING: number;
    CONFIRMED: number;
    COMPLETED: number;
    CANCELLED: number;
  };
  totalRevenue: number;
  monthlyRevenue: number;
  totalDoctors: number;
  activeDoctors: number;
  totalPatients: number;
}

// Source: GET /api/hospitals/:hospitalId/dashboard/weekly-revenue
export interface WeeklyRevenue {
  label: string;
  revenue: number;
}

// ── Appointments ──────────────────────────────────────────────────────────────
// Source: GET /api/appointments
// Corrected against the real Prisma AppointmentStatus enum (back-end
// src/prisma/schema.prisma) — the previous version of this type listed
// PENDING and CONFIRMED, which don't exist on the backend at all, and was
// missing NO_SHOW, ARRIVED, and IN_TRIAGE, which do. See
// src/docs/HOSPITAL_FRONTEND_BACKEND_GAPS.md.
// Status flow: SCHEDULED → ARRIVED → IN_TRIAGE → READY_FOR_DOCTOR → COMPLETED | CANCELLED | NO_SHOW

export type AppointmentStatus =
  | 'SCHEDULED'
  | 'ARRIVED'
  | 'IN_TRIAGE'
  | 'READY_FOR_DOCTOR'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export type AppointmentType = 'IN_PERSON' | 'ONLINE';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  date: string;               // ISO date string
  reason?: string;
  status: AppointmentStatus;
  type: AppointmentType;
  notes?: string;
  diagnosisSummary?: string;
  doctorRecommendations?: string;
  // Derived / joined fields used in the UI
  patientName: string;
  doctorName: string;
  specialization: string;
  //added for doctor dashboard recent appointments table
  condition?: string;
  healthStatus?: string;
}

// ── Inventory / Drug Stock ────────────────────────────────────────────────────
// Source: GET /api/hospitals/:hospitalId/drug-stock

export interface DrugStock {
  hospitalId: string;
  drugId: string;
  quantity: number;
  reorderLevel: number;
  unitPrice: number;
  expiryDate: string;         // ISO date string
  lowStockAlert: boolean;
  drug: {
    brandName: string;
    genericName: string;
    dosageStrength: string;
    dosageForm: string;
  };
}

// Derived status for display — calculated on the frontend
export type InventoryStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'EXPIRED';

// ── Doctors / Staff ───────────────────────────────────────────────────────────
// Source: GET /api/hospitals/:hospitalId/doctors

export interface DoctorProfile {
  id: string;
  specialization: string;
  licenseNumber: string;
  firstName: string;
  lastName: string;
  isAvailable: boolean;
  bio?: string;
  rating?: number;
  user: {
    email: string;
    hospitalStaff?: {
      firstName: string;
      lastName: string;
      phone: string;
    };
  };
}

// For the staff management table (union of doctors + nurses from hospitalStaff)
export interface HospitalStaffMember {
  id: string;
  firstName: string;
  lastName: string;
  role: 'DOCTOR' | 'NURSE' | 'RECEPTIONIST';
  specialization?: string;
  department?: string;
  email: string;
  phone?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
  joinedAt: string;
}

// ── Finance / Invoices ────────────────────────────────────────────────────────
// Source: GET /api/hospitals/:hospitalId/invoices

export type InvoiceStatus = 'UNPAID' | 'PAID' | 'INSURANCE_PENDING';

export interface Invoice {
  id: string;
  patientName: string;
  totalAmount: number;
  status: InvoiceStatus;
  dueDate: string;
  createdAt: string;
  appointmentId?: string;
}

export interface FinanceKPI {
  label: string;
  value: number;
  trend: number;       // percentage vs last month
  trendUp: boolean;
}

// ── Departments ───────────────────────────────────────────────────────────────
// Derived client-side by grouping DoctorProfile[] by specialization

export interface Department {
  id: string;
  name: string;
  doctorCount: number;
  nurseCount: number;
  status: 'ACTIVE' | 'INACTIVE';
  head?: string;
}

// ── Reports ───────────────────────────────────────────────────────────────────
// Source: GET /api/reports/export/* (CSV) + mock for analytics charts

export interface ReportSummary {
  totalPatients: number;
  newAdmissions: number;
  discharged: number;
  avgStayDays: number;
}

export interface AdmissionDataPoint {
  label: string;
  admissions: number;
}

export interface DiagnosisBreakdown {
  name: string;
  value: number;
}

// ── Reports charts (admin/reports) ──────────────────────────────────────────
// Source: GET /reports/department/metrics for wait times; GET /hospitals/:id/doctors
// (grouped by specialization) for staff counts. Satisfaction and
// admissions-over-time have no backend source yet — proposed endpoints for
// both are specified in src/docs/HOSPITAL_FRONTEND_BACKEND_GAPS.md.

export interface DepartmentWaitTime {
  dept: string;
  value: number; // avgWaitMinutesApprox, most recent metric_date per department
}

export interface SatisfactionSlice {
  name: string;
  value: number;
  color: string;
}

export interface DepartmentStaffCount {
  dept: string;
  value: number; // doctor count in this specialization
}

export interface AdmissionsTrendPoint {
  month: string;
  admitted: number;
  out: number;
}

// ── Settings ──────────────────────────────────────────────────────────────────

export interface HospitalSettings {
  hospitalName: string;
  address: string;
  phone: string;
  email: string;
}

export interface AdminProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

// ── Claims ────────────────────────────────────────────────────────────────────

export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ClaimType = 'INPATIENT' | 'OUTPATIENT' | 'EMERGENCY' | 'SPECIALIST';

export interface Claim {
  id: string;
  patientName: string;
  amount: number;
  type: ClaimType;
  date: string;
  insurance: string;
  status: ClaimStatus;
}

// ── Consultations & Refusals ─────────────────────────────────────────────────

export type ConsultationStatus = 'ACTIVE' | 'COMPLETED' | 'PENDING';

export interface Consultation {
  id: string;
  patientName: string;
  date: string;
  type: string;
  diagnosis?: string;
  duration?: string;
  status: ConsultationStatus;
  gender?: 'Male' | 'Female';
  age?: number;
  bp?: string;
}

export type RefusalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Refusal {
  id: string;
  patientName: string;
  date: string;
  reason: string;
  insurance?: string;
  status: RefusalStatus;
}

// ── Medication Administration ───────────────────────────────────────────────

export type MedicationStatus = 'ADMINISTERED' | 'DUE' | 'UPCOMING' | 'MISSED' | 'OVERDUE';
export type MedicationRoute = 'Oral (PO)' | 'Subcutaneous (SubQ)' | 'Intravenous (IV)' | 'IV Push' | 'Intramuscular (IM)';

export interface MedicationAdministration {
  id: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  route: MedicationRoute;
  scheduledTime: string; // HH:mm AM/PM
  status: MedicationStatus;
  assignedNurse: string;
}

export interface MedicationStats {
  missedDoses: number;
  dueToday: number;
  upcomingMedications: number;
  administeredToday: number;
}

// ── Patients ──────────────────────────────────────────────────────────────────

export type PatientStatus = 'ACTIVE' | 'CRITICAL' | 'INACTIVE';

export interface Patient {
  id: string;
  patientId: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female';
  lastVisit: string;
  condition: string;
  status: PatientStatus;
  isNew?: boolean;
  followUpDue?: boolean;
}

// Tab identifiers for the doctor prescription page
export type PrescriptionTab = 'info' | 'visits' | 'labs' | 'prescriptions';

// Extended patient details — used by Patient Info tab on the prescription page
// Fields beyond base Patient: dob, bloodType, phone, email, address,
//   insurance (provider + ID), allergies[], emergencyContact (name/relation/phone)
export interface PatientDetail {
  dob: string;
  bloodType: string;
  phone: string;
  email: string;
  address: string;
  insurance: string;
  insuranceId: string;
  allergies: string[];
  emergencyContact: { name: string; relation: string; phone: string };
}

// Individual prescription entry for a patient
export interface PatientRx {
  id: string;
  name: string;
  description: string;
}

// Nurse Dashboard 

export interface NurseDashboardStats {
  totalPatients: number;
  pendingTasks: number;
  unreadMessages: number;
}

export interface NursePatientOverview {
  id: string;
  name: string;
  age: number;
  gender: string;
  status: 'Stable' | 'High Risk';
  bp: string;
  hr: number;
  temperature: string;
}

export interface NurseScheduleItem {
  id: string;
  time: string;
  title: string;
  location: string;
  status: 'Completed' | 'Upcoming';
}

// Nurse Schedule & Shifts page

export interface NurseShiftStat {
  key: string;
  title: string;
  subtitle: string;
  color: string;
}

export interface NurseShift {
  id: string;
  time: string;
  title: string;
  description: string;
  status: 'COMPLETED' | 'ACTIVE' | 'UPCOMING';
}

// Nurse Notes & Documentation page

export interface NursingNote {
  id: string;
  patientName: string;
  nurseName: string;
  date: string;
  time: string;
  observationNotes: string;
  careActivities: string;
  additionalComments: string;
}