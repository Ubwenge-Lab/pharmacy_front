'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import { buildWalkInPayload, type FoundPatient } from '@/lib/hospitalPortal';
import PageHeader from '@/components/shell/PageHeader';
import { Panel, SuccessCheck } from '@/components/ui';
import PatientFinder from '@/components/hospital/PatientFinder';
import { btnGhost, btnPrimary, field, label } from '@/components/hospital/portalKit';

const INSURANCE_PROVIDERS = ['RSSB', 'MMI', 'SONARWA', 'ACTIVA', 'UAP', 'Self-pay', 'Other'];
const VISIT_REASONS = ['Consultation', 'Follow-up', 'Emergency', 'Laboratory test', 'Vaccination', 'Prescription refill', 'Other'];

interface DoctorOption { id: string; name: string; specialization: string }

export default function WalkinRegistrationPage() {
  const hospitalId = useHospitalId();
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [form, setForm] = useState({ visitReason: '', department: '', doctorId: '', insuranceProvider: '' });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ name: string; ticket: string; department: string } | null>(null);

  useEffect(() => {
    if (!hospitalId) return;
    api.get(`/hospitals/${hospitalId}/departments`)
      .then((res) => setDepartments((Array.isArray(res.data) ? res.data : []).map((d: any) => String(d.name ?? d))))
      .catch(() => setDepartments([]));
    api.get(`/hospitals/${hospitalId}/doctors`)
      .then((res) =>
        setDoctors(
          (Array.isArray(res.data) ? res.data : []).map((d: any) => ({
            id: String(d.id),
            name: `Dr. ${d.firstName ?? ''} ${d.lastName ?? ''}`.trim(),
            specialization: String(d.specialization ?? ''),
          })),
        ),
      )
      .catch(() => setDoctors([]));
  }, [hospitalId]);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  async function submit() {
    if (!hospitalId || !patient) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/receptionist/walkin`, buildWalkInPayload({ patientId: patient.id, ...form }));
      const ticket = String(res.data?.queueNumber ?? res.data?.appointmentId?.slice(0, 6).toUpperCase() ?? res.data?.id?.slice(0, 6).toUpperCase() ?? '');
      setDone({ name: patient.name, ticket, department: form.department || 'General' });
      notifySuccess(`${patient.name} is in the queue`);
    } catch (err) {
      notifyError(err, 'Walk-in could not be registered');
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setPatient(null);
    setForm({ visitReason: '', department: '', doctorId: '', insuranceProvider: '' });
    setDone(null);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <PageHeader
        eyebrow="Reception - walk-in"
        title="Walk-in registration"
        lede="Find the patient, say why they came, and put them in today's queue."
        facts={[
          { label: 'Patient', value: patient ? patient.name : 'Not selected' },
          { label: 'Department', value: form.department || 'Any' },
          { label: 'Insurance', value: form.insuranceProvider || 'Not recorded' },
        ]}
      />

      {done ? (
        <Panel className="p-6 text-center" role="status">
          <div className="mb-3 flex justify-center"><SuccessCheck /></div>
          <p className={label}>Added to the queue</p>
          <h2 className="mt-1 font-display text-[21px] text-ink">{done.name}</h2>
          {done.ticket && <p className="mt-2 font-display text-[34px] tracking-[0.04em] text-action">{done.ticket}</p>}
          <p className="mt-1 text-[12px] text-muted">{done.department}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button onClick={reset} className={btnPrimary}>Register another walk-in</button>
            <Link href="/hospital/receptionist/checkingQueue" className={btnGhost}>Open the queue</Link>
          </div>
        </Panel>
      ) : (
        <Panel className="p-4">
          <div className="space-y-4">
            <section>
              <p className="mb-2 font-display text-[15px] text-ink">1. Patient</p>
              <PatientFinder selected={patient} onSelect={setPatient} onClear={() => setPatient(null)} />
            </section>

            <fieldset disabled={!patient} className={`min-w-0 border-0 border-t border-rule p-0 pt-4 transition-opacity duration-200 ${patient ? '' : 'opacity-60'}`}>
              <legend className="float-left mb-2 w-full font-display text-[15px] text-ink">2. Visit</legend>
              {!patient && <p className="clear-both mb-2 text-[14px] text-muted">Choose a patient above to continue.</p>}
              <div className="clear-both" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="wk-reason" className={label}>Reason for visit</label>
                  <select id="wk-reason" value={form.visitReason} onChange={set('visitReason')} className={field}>
                    <option value="">Select a reason</option>
                    {VISIT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="wk-dept" className={label}>Department</label>
                  <select id="wk-dept" value={form.department} onChange={set('department')} className={field}>
                    <option value="">Any department</option>
                    {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="wk-doc" className={label}>Doctor (optional)</label>
                  <select id="wk-doc" value={form.doctorId} onChange={set('doctorId')} className={field}>
                    <option value="">First available</option>
                    {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.specialization ? ` - ${d.specialization}` : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="wk-ins" className={label}>Insurance (optional)</label>
                  <select id="wk-ins" value={form.insuranceProvider} onChange={set('insuranceProvider')} className={field}>
                    <option value="">Self-pay / none</option>
                    {INSURANCE_PROVIDERS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
              </div>
            </fieldset>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-rule pt-3">
            <p className="text-[12px] text-muted">The patient is queued for today and the doctor is notified.</p>
            <button onClick={submit} disabled={!patient || submitting} className={btnPrimary}>
              {submitting ? 'Registering...' : 'Add to queue'}
            </button>
          </div>
        </Panel>
      )}
    </div>
  );
}
