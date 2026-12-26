'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import type { FoundPatient } from '@/lib/hospitalPortal';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import PatientFinder from '@/components/hospital/PatientFinder';
import ConsentDialog from '@/components/hospital/ConsentDialog';
import { parseConsentError, secondsUntil, type ConsentGrant } from '@/lib/patientConsent';
import NewPatientDrawer, { type CreatedPatient } from '@/components/hospital/NewPatientDrawer';
import { btnGhost, btnPrimary, label } from '@/components/hospital/portalKit';

export default function PatientRegistrationPage() {
  const hospitalId = useHospitalId();
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [registering, setRegistering] = useState(false);
  const [mrn, setMrn] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const { t } = useTranslation();
  const [consentOpen, setConsentOpen] = useState(false);
  // The consent token lives in this state only: never localStorage, a cookie, the URL or a log.
  const [grant, setGrant] = useState<ConsentGrant | null>(null);
  const [consentNote, setConsentNote] = useState('');

  const unlinked = !!patient && !patient.registered;
  const hasGrant = !!patient && grant?.patientId === patient.id;

  // The approval is single-use and valid for 24 h: drop it the moment it runs out.
  useEffect(() => {
    if (!grant) return;
    const ms = secondsUntil(grant.grantExpiresAt, Date.now()) * 1000;
    const id = setTimeout(() => {
      setGrant(null);
      setConsentNote(t('consent.grantExpired'));
    }, Math.min(ms, 2 ** 31 - 1));
    return () => clearTimeout(id);
  }, [grant, t]);

  const closeConsent = useCallback(() => setConsentOpen(false), []);
  const onGranted = useCallback((g: ConsentGrant) => { setGrant(g); setConsentNote(''); }, []);
  const onAlreadyLinked = useCallback(() => {
    setConsentOpen(false);
    setPatient((p) => (p ? { ...p, registered: true } : p));
    setConsentNote(t('consent.alreadyLinked'));
  }, [t]);

  async function register() {
    if (!patient || !hospitalId) return;
    setRegistering(true);
    try {
      const body = hasGrant && grant ? { patientId: patient.id, consentToken: grant.consentToken } : { patientId: patient.id };
      const res = await api.post(`/hospitals/${hospitalId}/patients/register`, body);
      setGrant(null);
      setConsentNote('');
      setMrn(String(res.data?.mrn ?? res.data?.registration?.mrn ?? '') || 'registered');
      notifySuccess(t('hosC.patientRegistered', { defaultValue: '{{name}} is registered at this hospital', name: patient.name }));
    } catch (err) {
      if (parseConsentError(err).code === 'CONSENT_REQUIRED') {
        setGrant(null);
        setConsentNote(t('consent.required'));
      } else {
        notifyError(err, t('hosC.patientNotRegistered', 'Patient could not be registered'));
      }
    } finally {
      setRegistering(false);
    }
  }

  const detail = (text: string, value: string) => (
    <div className="min-w-0">
      <p className={label}>{text}</p>
      <p className="mt-0.5 truncate text-[14px] text-ink">{value || t('hosB.notRecorded', 'Not recorded')}</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.receptionRegistration', 'Reception - registration')}
        title={t('hosB.patientSearchAndRegistration', 'Patient search and registration')}
        lede={t('hosB.lookAPatientUpBy', 'Look a patient up by national ID or phone and link them to this hospital, or create a new record if they have none.')}
        actions={<button onClick={() => setNewOpen(true)} className={btnPrimary}>{t('hosB.newPatient', '+ New patient')}</button>}
        facts={[
          { label: t('hosB.patient', 'Patient'), value: patient ? patient.name : t('hosB.notSelected', 'Not selected') },
          { label: t('hosB.recordNumber', 'Record number'), value: mrn && mrn !== 'registered' ? mrn : mrn ? t('hosB.issued', 'Issued') : t('hosB.notIssued', 'Not issued') },
        ]}
      />

      <Panel className="p-4">
        <PatientFinder
          allowUnregistered
          selected={patient}
          onSelect={(p) => { setPatient(p); setMrn(null); setGrant(null); setConsentNote(''); }}
          onClear={() => { setPatient(null); setMrn(null); setGrant(null); setConsentNote(''); }}
        />

        {!patient && !mrn && (
          <p className="mt-3 border-t border-rule pt-3 text-[12px] text-muted">
            {t('hosB.noRecordFoundUse', 'No record found? Use')} <span className="font-medium text-ink">{t('hosB.newPatient', '+ New patient')}</span> {t('hosB.toCreateOneWithAn', 'to create one with an account and a record number.')}
          </p>
        )}

        {patient && (
          <div className="mt-4 border-t border-rule pt-3">
            {unlinked ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  {detail(t('consent.maskedPhone'), patient.phone)}
                  {detail(t('consent.patient'), patient.name)}
                </div>
                <p className="text-[14px] text-muted">{t('consent.maskedNote')}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {detail(t('common.phone', 'Phone'), patient.phone)}
                {detail(t('hosB.nationalId', 'National ID'), patient.nationalId)}
                {detail(t('form.dateOfBirth', 'Date of birth'), patient.dateOfBirth)}
                {detail(t('form.gender', 'Gender'), patient.gender)}
              </div>
            )}
            {unlinked && !mrn && (
              <p role="status" className="mt-3 rounded-control border border-brass/40 bg-wash px-3 py-2 text-[14px] text-ink">
                {hasGrant ? t('consent.granted') : consentNote || t('consent.needsConsent')}
              </p>
            )}
            {!unlinked && consentNote && <p role="status" className="mt-3 text-[14px] text-ink">{consentNote}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
              <p className="text-[12px] text-muted">
                {mrn ? t('hosB.registeredRecordNumberIsShown', 'Registered. Record number is shown on the patient list.') : unlinked ? '' : t('hosB.registrationLinksThisPatientTo', 'Registration links this patient to the hospital. It is safe to repeat.')}
              </p>
              {mrn ? (
                <div className="flex gap-2">
                  <Link href="/hospital/receptionist/patient-list" className={btnGhost}>{t('hosB.patientList', 'Patient list')}</Link>
                  <Link href="/hospital/receptionist/walkin-registration" className={btnPrimary}>{t('hosB.registerAWalkIn', 'Register a walk-in')}</Link>
                </div>
              ) : unlinked && !hasGrant ? (
                <button onClick={() => setConsentOpen(true)} disabled={!hospitalId} className={btnPrimary}>
                  {t('consent.request')}
                </button>
              ) : (
                <button onClick={register} disabled={registering} className={btnPrimary}>
                  {registering ? t('hosB.registering', 'Registering...') : t('hosB.registerAtThisHospital', 'Register at this hospital')}
                </button>
              )}
            </div>
          </div>
        )}
      </Panel>

      {consentOpen && patient && hospitalId && (
        <ConsentDialog
          hospitalId={hospitalId}
          patient={{ id: patient.id, name: patient.name, phone: patient.phone }}
          onClose={closeConsent}
          onGranted={onGranted}
          onAlreadyLinked={onAlreadyLinked}
        />
      )}

      <NewPatientDrawer
        open={newOpen}
        hospitalId={hospitalId}
        onClose={() => setNewOpen(false)}
        onCreated={(p: CreatedPatient) => { setPatient(null); setMrn(p.mrn || 'registered'); }}
      />
    </div>
  );
}
