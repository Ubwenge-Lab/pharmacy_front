'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pill, Phone, Plus, Minus, Trash2 } from 'lucide-react';
import { api, unwrapData } from '@/lib/api';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import PageHeader from '@/components/shell/PageHeader';

const NAVY = 'var(--color-action-press)';
const TEAL = 'var(--color-action)';

interface PatientSummary {
  /** Encounter the prescription is issued against (the backend derives patient/hospital from it). */
  appointmentId: string;
  patientId: string;
  hospitalId: string;
  firstName: string;
  lastName: string;
  phone?: string;
  lastReason?: string;
}

interface BackendAppointment {
  id: string;
  date: string;
  status: string;
  reason?: string;
  patientId: string;
  hospitalId: string;
  patient: { firstName: string; lastName: string; phone?: string };
  hospital: { id: string; name: string };
}

interface DrugStockItem {
  id: string;
  quantity: number;
  drug: {
  brandName: string;
  genericName: string;
  dosageStrength: string;
  dosageForm: string;
  };
}

interface MedicationItem {
  key:  number;
  name:  string;
  dosage:  string;
  frequency: string;
  duration:  string;
  instructions: string;
  quantity:  number;
}

function uniquePatients(appointments: BackendAppointment[]): PatientSummary[] {
  const map = new Map<string, PatientSummary>();
  // Most recent first, and never prescribe against a cancelled / no-show encounter.
  const usable = appointments
  .filter(a => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW')
  .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime());
  for (const a of usable) {
  if (!map.has(a.patientId)) {
  map.set(a.patientId, {
  appointmentId: a.id,
  patientId:  a.patientId,
  hospitalId: a.hospitalId,
  firstName:  a.patient?.firstName ?? '',
  lastName:  a.patient?.lastName  ?? '',
  phone:  a.patient?.phone,
  lastReason: a.reason,
  });
  }
  }
  return Array.from(map.values());
}

const INSTRUCTIONS_MAX = 500; // matches the API limit (hospital-issue)

let _key = 0;
function newMed(): MedicationItem {
  return { key: ++_key, name: '', dosage: '', frequency: '', duration: '', instructions: '', quantity: 1 };
}

export default function HospitalDoctorPrescriptionPage() {
  const { t } = useTranslation();

  const [patients,  setPatients]  = useState<PatientSummary[]>([]);
  const [loadingPts,  setLoadingPts]  = useState(true);
  const [errorPts,  setErrorPts]  = useState<string | null>(null);
  const [search,  setSearch]  = useState('');
  const [selectedId,  setSelectedId]  = useState<string | null>(null);

  const [diagnosis,  setDiagnosis]  = useState('');
  const [medications, setMedications] = useState<MedicationItem[]>([newMed()]);
  const [submitting,  setSubmitting]  = useState(false);

  const [drugStock,  setDrugStock]  = useState<DrugStockItem[]>([]);
  const [hospitalIdForDrugs, setHospitalIdForDrugs] = useState<string | null>(null);

  const fetchPatients = useCallback(async () => {
  setLoadingPts(true);
  setErrorPts(null);
  try {
  const res = await api.get('/appointments');
  const raw = unwrapData<BackendAppointment>(res.data);
  setPatients(uniquePatients(raw));
  const firstHospitalId = raw[0]?.hospitalId;
  if (firstHospitalId) setHospitalIdForDrugs(firstHospitalId);
  } catch (err: any) {
  setErrorPts(err?.response?.data?.message ?? err?.message ?? 'Failed to load patients.');
  } finally {
  setLoadingPts(false);
  }
  }, []);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  useEffect(() => {
  if (!hospitalIdForDrugs) return;
  api.get(`/hospitals/${hospitalIdForDrugs}/drug-stock`)
  .then(res => {
  const items = Array.isArray(res.data) ? res.data : (Array.isArray(res.data?.data) ? res.data.data : []);
  setDrugStock(items);
  })
  .catch(() => {});
  }, [hospitalIdForDrugs]);
  useEffect(() => {
  if (patients.length > 0 && !selectedId) setSelectedId(patients[0].patientId);
  }, [patients, selectedId]);

  const filtered = patients.filter(p =>
  `${p.firstName} ${p.lastName}`.toLowerCase().includes(search.toLowerCase())
  );

  const selected = patients.find(p => p.patientId === selectedId) ?? null;

  function addMed() { setMedications(prev => [...prev, newMed()]); }
  function removeMed(key: number) { setMedications(prev => prev.filter(m => m.key !== key)); }
  function updateMed(key: number, field: keyof MedicationItem, value: string | number) {
  setMedications(prev => prev.map(m => m.key === key ? { ...m, [field]: value } : m));
  }

  async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  if (!selected) return;
  if (!diagnosis.trim()) { toast.error('Please enter a diagnosis.'); return; }
  if (medications.some(m => !m.name.trim() || !m.dosage.trim() || !m.frequency.trim() || !m.duration.trim())) {
  toast.error('Please fill in all medication fields.'); return;
  }
  setSubmitting(true);
  try {
  await api.post('/prescriptions/hospital-issue', {
  appointmentId: selected.appointmentId,
  diagnosis:  diagnosis.trim(),
  medications: medications.map(m => ({
  name:  m.name,
  dosage:  m.dosage,
  frequency: m.frequency,
  duration:  m.duration,
  ...(m.instructions.trim() ? { instructions: m.instructions.trim() } : {}),
  ...(m.quantity > 0 ? { quantity: m.quantity } : {}),
  })),
  });
  toast.success('Prescription issued successfully.');
  setDiagnosis('');
  setMedications([newMed()]);
  } catch (err: any) {
  toast.error(err?.response?.data?.message ?? 'Failed to issue prescription.');
  } finally {
  setSubmitting(false);
  }
  }

  return (
  <div className="space-y-4 p-4 lg:p-6">
  <PageHeader
  eyebrow={t('hospital.prescriptionEyebrow', 'Doctor - Prescriptions')}
  title={t('hospital.prescriptionTitle', 'Issue a prescription')}
  lede={t('hospital.prescriptionLede', 'Choose a patient you have seen, then write the diagnosis and medications.')}
  facts={[
  { label: t('hospital.patientsTitle', 'Patients'), value: loadingPts ? '-' : String(patients.length) },
  { label: t('hospital.selectedPatient', 'Selected'), value: selected ? `${selected.firstName} ${selected.lastName}`.trim() : 'None' },
  ]}
  />
  <div className="flex flex-col gap-4 lg:h-[calc(100vh-260px)] lg:min-h-[480px] lg:flex-row">

  {/* Patient list */}
  <div className="max-h-[260px] w-full shrink-0 bg-tile lg:max-h-none lg:w-52 rounded-tile border border-rule flex flex-col overflow-hidden">
  <div className="px-4 pt-4 pb-2">
  <h2 className="text-sm font-bold mb-3" style={{ color: NAVY }}>{t('hospital.patientsTitle', 'Patients')}</h2>
  <input
  type="text"
  placeholder={t('common.search', 'Search')}
  value={search}
  onChange={e => setSearch(e.target.value)}
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control bg-canvas focus:outline-none"
  />
  </div>

  <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
  {loadingPts ? (
  Array.from({ length: 5 }).map((_, i) => (
  <div key={i} className="animate-pulse px-3 py-2.5 rounded-control">
  <div className="h-3 w-28 bg-rule rounded mb-1" />
  <div className="h-2.5 w-20 bg-rule rounded" />
  </div>
  ))
  ) : errorPts ? (
  <div className="px-3 py-4 text-center space-y-2">
  <p className="text-xs text-muted">{errorPts}</p>
  <button onClick={fetchPatients} className="text-xs text-action flex items-center gap-1 mx-auto">
  <ArrowPathIcon className="w-3 h-3" /> Retry
  </button>
  </div>
  ) : filtered.length === 0 ? (
  <p className="text-xs text-muted text-center py-4">{t('hospital.noPatientsFound', 'No patients found.')}</p>
  ) : (
  filtered.map(p => {
  const isActive = p.patientId === selectedId;
  return (
  <button
  key={p.patientId}
  onClick={() => { setSelectedId(p.patientId); setDiagnosis(''); setMedications([newMed()]); }}
  className="w-full text-left px-3 py-2.5 rounded-control transition-all flex items-center gap-2.5"
  style={isActive ? { background: 'var(--color-wash)', color: 'var(--color-action)', boxShadow: 'inset 2px 0 0 var(--color-action)' } : { color: NAVY }}
  >
  <span className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold"
  style={{ background: isActive ? 'var(--color-tile)' : 'var(--color-rule)', color: isActive ? 'var(--color-action)' : NAVY }}>
  {p.firstName[0]}{p.lastName[0]}
  </span>
  <div className="min-w-0">
  <p className="text-xs font-semibold leading-tight truncate">{p.firstName} {p.lastName}</p>
  {p.lastReason && (
  <p className="text-xs mt-0.5 leading-tight truncate" style={{ color: 'var(--color-muted)' }}>
  {p.lastReason}
  </p>
  )}
  </div>
  </button>
  );
  })
  )}
  </div>
  </div>

  {/* Right panel */}
  <div className="flex-1 min-w-0 bg-tile rounded-tile border border-rule shadow-sm flex flex-col overflow-hidden">
  {!selected ? (
  <div className="flex-1 flex items-center justify-center text-sm text-muted">
  {loadingPts ? 'Loading patients…' : 'Select a patient to write a prescription.'}
  </div>
  ) : (
  <>
  {/* Patient header */}
  <div className="flex items-center gap-4 px-6 py-4 border-b border-rule">
  <div className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-semibold shrink-0" style={{ background: 'var(--color-wash)', color: 'var(--color-action)' }}>
  {selected.firstName[0]}{selected.lastName[0]}
  </div>
  <div>
  <h2 className="text-lg font-bold" style={{ color: NAVY }}>{selected.firstName} {selected.lastName}</h2>
  {selected.phone && (
  <p className="text-xs text-muted flex items-center gap-1 mt-0.5">
  <Phone size={11} /> {selected.phone}
  </p>
  )}
  </div>
  </div>

  {/* Prescription form */}
  <div className="flex-1 overflow-y-auto p-6">
  <form onSubmit={handleSubmit} className="space-y-5">
  <h3 className="text-sm font-bold" style={{ color: NAVY }}>
  {t('hospital.prescriptionFor', 'Issue prescription for')}{' '}
  <span style={{ color: 'var(--color-action)' }}>{selected.firstName} {selected.lastName}</span>
  </h3>

  <div>
  <label className="text-xs font-semibold text-muted mb-1 block">{t('hospital.diagnosis', 'Diagnosis')} *</label>
  <input
  type="text"
  value={diagnosis}
  onChange={e => setDiagnosis(e.target.value)}
  placeholder="e.g. Upper respiratory tract infection"
  className="w-full px-3 py-2 text-sm border border-rule rounded-control focus:outline-none focus:ring-2 focus:ring-action/30/30"
  required
  />
  </div>

  <div>
  <div className="flex items-center justify-between mb-2">
  <label className="text-xs font-semibold text-muted">{t('hospital.medications', 'Medications')} *</label>
  <button type="button" onClick={addMed} className="flex items-center gap-1 text-xs text-action font-semibold hover:text-action">
  <Plus size={12} /> Add
  </button>
  </div>
  {drugStock.length > 0 && (
  <datalist id="drug-names">
  {drugStock.map((d, di) => (
  <option
  key={`${d.id}-${di}`}
  value={`${d.drug.brandName} ${d.drug.dosageStrength}`.trim()}
  />
  ))}
  </datalist>
  )}
  <div className="space-y-3">
  {medications.map(med => (
  <div key={med.key} className="bg-canvas rounded-control border border-rule p-4 space-y-3">
  <div className="flex items-center justify-between">
  <div className="flex items-center gap-2">
  <Pill size={14} style={{ color: TEAL }} />
  <span className="text-xs font-semibold text-muted">Medication</span>
  </div>
  {medications.length > 1 && (
  <button type="button" onClick={() => removeMed(med.key)} className="text-accent hover:text-accent">
  <Trash2 size={13} />
  </button>
  )}
  </div>
  <div className="grid grid-cols-2 gap-2">
  <div className="col-span-2">
  <label className="text-xs text-muted mb-0.5 block">Name *</label>
  <input
  type="text"
  list={drugStock.length > 0 ? 'drug-names' : undefined}
  value={med.name}
  onChange={e => updateMed(med.key, 'name', e.target.value)}
  placeholder="e.g. Amoxicillin 500mg"
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  required
  />
  </div>
  <div>
  <label className="text-xs text-muted mb-0.5 block">Dosage *</label>
  <input
  type="text"
  value={med.dosage}
  onChange={e => updateMed(med.key, 'dosage', e.target.value)}
  placeholder="1 capsule"
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  required
  />
  </div>
  <div>
  <label className="text-xs text-muted mb-0.5 block">Frequency *</label>
  <input
  type="text"
  value={med.frequency}
  onChange={e => updateMed(med.key, 'frequency', e.target.value)}
  placeholder="3× daily"
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  required
  />
  </div>
  <div>
  <label className="text-xs text-muted mb-0.5 block">Duration *</label>
  <input
  type="text"
  value={med.duration}
  onChange={e => updateMed(med.key, 'duration', e.target.value)}
  placeholder="7 days"
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  required
  />
  </div>
  <div>
  <label className="text-xs text-muted mb-0.5 block">Qty</label>
  <div className="flex items-center gap-1.5 bg-tile rounded-control border border-rule px-2 py-1">
  <button type="button" onClick={() => updateMed(med.key, 'quantity', Math.max(1, Number(med.quantity) - 1))}
  className="w-5 h-5 rounded-full flex items-center justify-center text-muted hover:bg-canvas">
  <Minus size={10} />
  </button>
  <span className="text-xs font-semibold text-ink w-6 text-center">{med.quantity}</span>
  <button type="button" onClick={() => updateMed(med.key, 'quantity', Number(med.quantity) + 1)}
  className="w-5 h-5 rounded-full flex items-center justify-center text-muted hover:bg-canvas">
  <Plus size={10} />
  </button>
  </div>
  </div>
  <div className="col-span-2 mt-1">
  <label htmlFor={`instructions-${med.key}`} className="text-xs text-muted mb-0.5 block">
  {t('hospital.lineInstructions', 'Instructions (optional)')}
  </label>
  <textarea
  id={`instructions-${med.key}`}
  name={`instructions-${med.key}`}
  rows={2}
  maxLength={INSTRUCTIONS_MAX}
  value={med.instructions}
  onChange={e => updateMed(med.key, 'instructions', e.target.value)}
  placeholder={t('hospital.lineInstructionsPlaceholder', 'e.g. Take after meals. Finish the full course.')}
  className="w-full px-3 py-1.5 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  />
  <p className="text-[11px] text-muted text-right mt-0.5" aria-live="polite" data-testid={`instructions-count-${med.key}`}>
  {med.instructions.length}/{INSTRUCTIONS_MAX}
  </p>
  </div>
  </div>
  </div>
  ))}
  </div>
  </div>

  <button
  type="submit"
  disabled={submitting}
  className="w-full py-2.5 rounded-control text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
  style={{ background: 'var(--color-action)' }}
  >
  {submitting ? t('common.saving', 'Issuing…') : t('hospital.issuePrescription', 'Issue Prescription')}
  </button>
  </form>
  </div>
  </>
  )}
  </div>
  </div>
  </div>
  );
}
