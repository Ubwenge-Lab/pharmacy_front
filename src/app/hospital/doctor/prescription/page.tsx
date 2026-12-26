'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pill, Phone, Plus, Minus, Trash2 } from 'lucide-react';
import { api, unwrapData } from '@/lib/api';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Field, Input, Textarea, StickyActions, SuccessCheck, SkeletonRows, EmptyState } from '@/components/ui';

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

interface RxErrors { diagnosis?: string; meds: Record<number, Partial<Record<'name' | 'dosage' | 'frequency' | 'duration', string>>> }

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
  const [errors, setErrors] = useState<RxErrors>({ meds: {} });
  const [issued, setIssued] = useState<string | null>(null);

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
  setErrorPts(err?.response?.data?.message ?? err?.message ?? t('hosB.failedToLoadPatients', 'Failed to load patients.'));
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

  /** Inline validation: one message per empty required field, keyed so focus can jump to the first one. */
  function validate(): { errs: RxErrors; firstId: string | null } {
    const errs: RxErrors = { meds: {} };
    let firstId: string | null = null;
    if (!diagnosis.trim()) { errs.diagnosis = t('hospital.rxNeedDiagnosis', 'Enter a diagnosis.'); firstId = 'rx-diagnosis'; }
    for (const m of medications) {
      const e: RxErrors['meds'][number] = {};
      (['name', 'dosage', 'frequency', 'duration'] as const).forEach(f => {
        if (!m[f].trim()) { e[f] = t('hospital.rxNeedField', 'Required.'); firstId = firstId ?? `rx-${f}-${m.key}`; }
      });
      if (Object.keys(e).length) errs.meds[m.key] = e;
    }
    return { errs, firstId };
  }

  async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  if (!selected) return;
  const { errs, firstId } = validate();
  setErrors(errs);
  if (firstId) {
    toast.error(t('hospital.rxFixFields', 'Fix the highlighted fields first.'));
    document.getElementById(firstId)?.focus();
    return;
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
  toast.success(t('hosB.prescriptionIssuedSuccessfully', 'Prescription issued successfully.'));
  setIssued(`${selected.firstName} ${selected.lastName}`.trim());
  setDiagnosis('');
  setMedications([newMed()]);
  setErrors({ meds: {} });
  } catch (err: any) {
  toast.error(err?.response?.data?.message ?? t('hosB.failedToIssuePrescription', 'Failed to issue prescription.'));
  } finally {
  setSubmitting(false);
  }
  }

  const clearMedError = (key: number, field: 'name' | 'dosage' | 'frequency' | 'duration') =>
    setErrors(prev => (prev.meds[key]?.[field] ? { ...prev, meds: { ...prev.meds, [key]: { ...prev.meds[key], [field]: undefined } } } : prev));

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 lg:p-6">
      <PageHeader
        eyebrow={t('hospital.prescriptionEyebrow', 'Doctor - Prescriptions')}
        title={t('hospital.prescriptionTitle', 'Issue a prescription')}
        lede={t('hospital.prescriptionLede', 'Choose a patient you have seen, then write the diagnosis and medications.')}
        facts={[
          { label: t('hospital.patientsTitle', 'Patients'), value: loadingPts ? '-' : String(patients.length) },
          { label: t('hospital.selectedPatient', 'Selected'), value: selected ? `${selected.firstName} ${selected.lastName}`.trim() : t('hosB.none', 'None') },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">

        {/* Patient list */}
        <div className="ev-rise flex max-h-[300px] flex-col overflow-hidden rounded-tile border border-rule bg-tile lg:sticky lg:top-4 lg:max-h-[calc(100vh-140px)]">
          <div className="space-y-2 border-b border-rule p-3">
            <h2 className="font-display text-[16px] text-ink">{t('hospital.patientsTitle', 'Patients')}</h2>
            <Input
              type="search"
              aria-label={t('common.search', 'Search')}
              placeholder={t('common.search', 'Search')}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {loadingPts ? (
              <SkeletonRows rows={5} />
            ) : errorPts ? (
              <div className="space-y-2 px-3 py-4 text-center">
                <p className="text-[14px] text-muted">{errorPts}</p>
                <Button variant="secondary" size="sm" onClick={fetchPatients}>
                  <ArrowPathIcon className="h-4 w-4" /> {t('hosB.retry', 'Retry')}
                </Button>
              </div>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-[14px] text-muted">{t('hospital.noPatientsFound', 'No patients found.')}</p>
            ) : (
              filtered.map(p => {
                const isActive = p.patientId === selectedId;
                return (
                  <button
                    key={p.patientId}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => { setSelectedId(p.patientId); setDiagnosis(''); setMedications([newMed()]); setErrors({ meds: {} }); setIssued(null); }}
                    className={`flex min-h-11 w-full items-center gap-2.5 rounded-control px-3 py-2 text-left transition-colors duration-150 ${isActive ? 'bg-wash text-action-press shadow-[inset_2px_0_0_var(--color-brass)]' : 'text-ink hover:bg-canvas'}`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${isActive ? 'bg-tile text-action' : 'bg-rule text-ink'}`}>
                      {p.firstName[0]}{p.lastName[0]}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold leading-tight">{p.firstName} {p.lastName}</span>
                      {p.lastReason && <span className="mt-0.5 block truncate text-[12px] leading-tight text-muted">{p.lastReason}</span>}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right panel */}
        <div className="ev-rise min-w-0 overflow-hidden rounded-tile border border-rule bg-tile">
          {!selected ? (
            loadingPts ? (
              <div className="p-6"><SkeletonRows rows={4} /></div>
            ) : (
              <EmptyState title={t('hosB.selectAPatient', 'Select a patient')} description={t('hosB.pickSomeoneFromTheList', 'Pick someone from the list to write a prescription for their latest visit.')} />
            )
          ) : issued && issued === `${selected.firstName} ${selected.lastName}`.trim() ? (
            <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
              <SuccessCheck size={52} />
              <h2 className="mt-4 font-display text-[22px] leading-tight text-ink">{t('hosB.prescriptionIssued', 'Prescription issued')}</h2>
              <p className="mt-1 max-w-[44ch] text-[14px] leading-relaxed text-muted">
                {t('hosB.issuedWillSeeItIn', { defaultValue: '{{issued}} will see it in their records and can take it to a pharmacy.', issued })}
              </p>
              <Button className="mt-5" variant="secondary" onClick={() => setIssued(null)}>{t('hosB.writeAnotherForFirstname', { defaultValue: 'Write another for {{firstName}}', firstName: selected.firstName })}</Button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 border-b border-rule px-5 py-4 sm:px-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wash text-[17px] font-semibold text-action">
                  {selected.firstName[0]}{selected.lastName[0]}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[20px] leading-tight text-ink">{selected.firstName} {selected.lastName}</h2>
                  {selected.phone && (
                    <p className="mt-0.5 flex items-center gap-1 text-[14px] text-muted"><Phone size={13} aria-hidden /> {selected.phone}</p>
                  )}
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-5 px-5 pt-5 sm:px-6">
                <h3 className="font-display text-[16px] text-ink">
                  {t('hospital.prescriptionFor', 'Issue prescription for')}{' '}
                  <span className="text-action">{selected.firstName} {selected.lastName}</span>
                </h3>

                <Field id="rx-diagnosis" label={`${t('hospital.diagnosis', 'Diagnosis')} *`} error={errors.diagnosis}>
                  <Input
                    type="text"
                    value={diagnosis}
                    onChange={e => { setDiagnosis(e.target.value); if (errors.diagnosis) setErrors(prev => ({ ...prev, diagnosis: undefined })); }}
                    placeholder={t('hosB.eGUpperRespiratoryTract', 'e.g. Upper respiratory tract infection')}
                    autoComplete="off"
                  />
                </Field>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink">{t('hospital.medications', 'Medications')} *</p>
                    <Button type="button" variant="secondary" size="sm" onClick={addMed}><Plus size={14} aria-hidden /> {t('hosB.add', 'Add')}</Button>
                  </div>
                  {drugStock.length > 0 && (
                    <datalist id="drug-names">
                      {drugStock.map((d, di) => (
                        <option key={`${d.id}-${di}`} value={`${d.drug.brandName} ${d.drug.dosageStrength}`.trim()} />
                      ))}
                    </datalist>
                  )}
                  <div className="space-y-3">
                    {medications.map((med, idx) => {
                      const me = errors.meds[med.key] ?? {};
                      return (
                        <fieldset key={med.key} className="ev-rise min-w-0 space-y-3 rounded-tile border border-rule bg-canvas p-4">
                          <legend className="sr-only">{t('hosB.medicationV', { defaultValue: 'Medication {{v}}', v: idx + 1 })}</legend>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Pill size={15} className="text-action" aria-hidden />
                              <span className="text-[14px] font-semibold text-ink">{t('hosB.medicationV', { defaultValue: 'Medication {{v}}', v: idx + 1 })}</span>
                            </div>
                            {medications.length > 1 && (
                              <button type="button" onClick={() => removeMed(med.key)} aria-label={t('hosB.removeMedicationV', { defaultValue: 'Remove medication {{v}}', v: idx + 1 })} className="flex h-11 w-11 items-center justify-center rounded-control text-alert transition-colors hover:bg-accent-wash">
                                <Trash2 size={16} aria-hidden />
                              </button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <Field id={`rx-name-${med.key}`} label={t('hosB.name', 'Name *')} error={me.name} className="col-span-2">
                              <Input
                                type="text"
                                list={drugStock.length > 0 ? 'drug-names' : undefined}
                                value={med.name}
                                onChange={e => { updateMed(med.key, 'name', e.target.value); clearMedError(med.key, 'name'); }}
                                placeholder={t('hosB.eGAmoxicillin500mg', 'e.g. Amoxicillin 500mg')}
                                autoComplete="off"
                              />
                            </Field>
                            <Field id={`rx-dosage-${med.key}`} label={t('hosB.dosage', 'Dosage *')} error={me.dosage} className="col-span-2 sm:col-span-1">
                              <Input type="text" value={med.dosage} onChange={e => { updateMed(med.key, 'dosage', e.target.value); clearMedError(med.key, 'dosage'); }} placeholder={t('hosB.n1Capsule', '1 capsule')} />
                            </Field>
                            <Field id={`rx-frequency-${med.key}`} label={t('hosB.frequency', 'Frequency *')} error={me.frequency} className="col-span-2 sm:col-span-1">
                              <Input type="text" value={med.frequency} onChange={e => { updateMed(med.key, 'frequency', e.target.value); clearMedError(med.key, 'frequency'); }} placeholder={t('hosB.n3Daily', '3× daily')} />
                            </Field>
                            <Field id={`rx-duration-${med.key}`} label={t('hosB.duration', 'Duration *')} error={me.duration} className="col-span-2 sm:col-span-1">
                              <Input type="text" value={med.duration} onChange={e => { updateMed(med.key, 'duration', e.target.value); clearMedError(med.key, 'duration'); }} placeholder={t('hosB.n7Days', '7 days')} />
                            </Field>
                            <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                              <span id={`rx-qty-label-${med.key}`} className="text-sm font-semibold text-ink">{t('hosB.quantity', 'Quantity')}</span>
                              <div role="group" aria-labelledby={`rx-qty-label-${med.key}`} className="inline-flex min-h-11 w-fit items-center rounded-control border border-rule-strong bg-tile">
                                <button type="button" aria-label={t('hosB.decreaseQuantity', 'Decrease quantity')} onClick={() => updateMed(med.key, 'quantity', Math.max(1, Number(med.quantity) - 1))}
                                  className="flex h-11 w-11 items-center justify-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink">
                                  <Minus size={14} aria-hidden />
                                </button>
                                <span className="w-9 text-center text-[14px] font-semibold tabular-nums text-ink" aria-live="polite">{med.quantity}</span>
                                <button type="button" aria-label={t('hosB.increaseQuantity', 'Increase quantity')} onClick={() => updateMed(med.key, 'quantity', Number(med.quantity) + 1)}
                                  className="flex h-11 w-11 items-center justify-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink">
                                  <Plus size={14} aria-hidden />
                                </button>
                              </div>
                            </div>
                            <div className="col-span-2">
                              <label htmlFor={`instructions-${med.key}`} className="mb-1 block text-sm font-semibold text-ink">
                                {t('hospital.lineInstructions', 'Instructions (optional)')}
                              </label>
                              <Textarea
                                id={`instructions-${med.key}`}
                                name={`instructions-${med.key}`}
                                rows={2}
                                maxLength={INSTRUCTIONS_MAX}
                                value={med.instructions}
                                onChange={e => updateMed(med.key, 'instructions', e.target.value)}
                                placeholder={t('hospital.lineInstructionsPlaceholder', 'e.g. Take after meals. Finish the full course.')}
                              />
                              <p className={`mt-1 text-right text-[12px] tabular-nums ${med.instructions.length >= INSTRUCTIONS_MAX - 40 ? 'text-alert' : 'text-muted'}`} aria-live="polite" data-testid={`instructions-count-${med.key}`}>
                                {med.instructions.length}/{INSTRUCTIONS_MAX}
                              </p>
                            </div>
                          </div>
                        </fieldset>
                      );
                    })}
                  </div>
                </div>

                <StickyActions>
                  <p className="mr-auto text-[14px] text-muted">{medications.length} {medications.length === 1 ? 'medication' : 'medications'}</p>
                  <Button type="submit" loading={submitting}>
                    {submitting ? t('common.saving', 'Issuing…') : t('hospital.issuePrescription', 'Issue Prescription')}
                  </Button>
                </StickyActions>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
