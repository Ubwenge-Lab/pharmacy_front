'use client';

import { useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import type { FoundPatient } from '@/lib/hospitalPortal';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import PatientFinder from '@/components/hospital/PatientFinder';
import NewPatientDrawer, { type CreatedPatient } from '@/components/hospital/NewPatientDrawer';
import { btnGhost, btnPrimary, label } from '@/components/hospital/portalKit';

export default function PatientRegistrationPage() {
  const hospitalId = useHospitalId();
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [registering, setRegistering] = useState(false);
  const [mrn, setMrn] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  async function register() {
    if (!patient || !hospitalId) return;
    setRegistering(true);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/patients/register`, { patientId: patient.id });
      setMrn(String(res.data?.mrn ?? res.data?.registration?.mrn ?? '') || 'registered');
      notifySuccess(`${patient.name} is registered at this hospital`);
    } catch (err) {
      notifyError(err, 'Patient could not be registered');
    } finally {
      setRegistering(false);
    }
  }

  const detail = (text: string, value: string) => (
    <div className="min-w-0">
      <p className={label}>{text}</p>
      <p className="mt-0.5 truncate text-[12px] text-ink">{value || 'Not recorded'}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <PageHeader
        eyebrow="Reception - registration"
        title="Patient search and registration"
        lede="Look a patient up by national ID or phone and link them to this hospital, or create a new record if they have none."
        actions={<button onClick={() => setNewOpen(true)} className={btnPrimary}>+ New patient</button>}
        facts={[
          { label: 'Patient', value: patient ? patient.name : 'Not selected' },
          { label: 'Record number', value: mrn && mrn !== 'registered' ? mrn : mrn ? 'Issued' : 'Not issued' },
        ]}
      />

      <Panel className="p-4">
        <PatientFinder selected={patient} onSelect={(p) => { setPatient(p); setMrn(null); }} onClear={() => { setPatient(null); setMrn(null); }} />

        {!patient && !mrn && (
          <p className="mt-3 border-t border-rule pt-3 text-[10.5px] text-muted">
            No record found? Use <span className="font-medium text-ink">+ New patient</span> to create one with an account and a record number.
          </p>
        )}

        {patient && (
          <div className="mt-4 border-t border-rule pt-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {detail('Phone', patient.phone)}
              {detail('National ID', patient.nationalId)}
              {detail('Date of birth', patient.dateOfBirth)}
              {detail('Gender', patient.gender)}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
              <p className="text-[10px] text-muted">
                {mrn ? 'Registered. Record number is shown on the patient list.' : 'Registration links this patient to the hospital. It is safe to repeat.'}
              </p>
              {mrn ? (
                <div className="flex gap-2">
                  <Link href="/hospital/receptionist/patient-list" className={btnGhost}>Patient list</Link>
                  <Link href="/hospital/receptionist/walkin-registration" className={btnPrimary}>Register a walk-in</Link>
                </div>
              ) : (
                <button onClick={register} disabled={registering} className={btnPrimary}>
                  {registering ? 'Registering...' : 'Register at this hospital'}
                </button>
              )}
            </div>
          </div>
        )}
      </Panel>

      <NewPatientDrawer
        open={newOpen}
        hospitalId={hospitalId}
        onClose={() => setNewOpen(false)}
        onCreated={(p: CreatedPatient) => { setPatient(null); setMrn(p.mrn || 'registered'); }}
      />
    </div>
  );
}
