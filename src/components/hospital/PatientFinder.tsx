'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError } from '@/lib/notify';
import { mapFoundPatient, normalizeIdentifier, type FoundPatient } from '@/lib/hospitalPortal';
import { btnPrimary, field, label } from './portalKit';

/**
 * Finds one patient by national ID or phone (the only identifiers the API
 * searches on). The result is handed to `onSelect`; creating a patient record
 * is not a front-desk action, so a miss explains where patients register.
 */
export default function PatientFinder({
  selected,
  onSelect,
  onClear,
  allowUnregistered = false,
}: {
  selected: FoundPatient | null;
  onSelect: (patient: FoundPatient) => void;
  onClear: () => void;
  /**
   * A patient with no link to this hospital comes back masked (`registered: false`). Only the
   * registration screen can act on that (it asks for consent); everywhere else the result is
   * refused and the user is sent there.
   */
  allowUnregistered?: boolean;
}) {
  const { t } = useTranslation();
  const [unlinked, setUnlinked] = useState(false);
  const hospitalId = useHospitalId();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [missed, setMissed] = useState(false);

  async function search() {
    const identifier = normalizeIdentifier(query);
    if (!identifier || !hospitalId) return;
    setSearching(true);
    setMissed(false);
    setUnlinked(false);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/patients/search`, { identifier });
      const found = mapFoundPatient(res.data);
      if (!found) setMissed(true);
      else if (!found.registered && !allowUnregistered) setUnlinked(true);
      else onSelect(found);
    } catch (err: any) {
      if (err?.response?.status === 404) setMissed(true);
      else notifyError(err, t('lfPatientFinder.patientSearchFailed', 'Patient search failed'));
    } finally {
      setSearching(false);
    }
  }

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-control border border-action/30 bg-wash px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-ink">{selected.name}</p>
          <p className="truncate text-[12px] text-muted">
            {[selected.phone, selected.nationalId && `ID ${selected.nationalId}`, selected.gender].filter(Boolean).join(' - ') || t('consent.maskedNote')}
          </p>
        </div>
        <button onClick={() => { onClear(); setQuery(''); setMissed(false); setUnlinked(false); }} className="min-h-[44px] shrink-0 text-[12px] font-semibold text-action hover:underline sm:min-h-0">
          {t('hosA.change', 'Change')}
        </button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor="patient-finder" className={label}>{t('hosA.nationalIdOrPhoneNumber', 'National ID or phone number')}</label>
      <div className="flex gap-2">
        <input
          id="patient-finder"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
          placeholder={t('brC.eg', { defaultValue: 'e.g. {{v}}', v: '+250788123456' })}
          className={field}
        />
        <button onClick={search} disabled={searching || !query.trim()} className={`${btnPrimary} mt-1 shrink-0`}>
          {searching ? t('hosA.searching', 'Searching...') : t('hosA.find', 'Find')}
        </button>
      </div>
      {missed && (
        <p role="status" className="mt-2 text-[12px] text-muted">
          {t('hosA.noPatientMatchesThatIdentifier', 'No patient matches that identifier. Patients create their own record in the patient app; once they have, search again.')}
        </p>
      )}
      {unlinked && (
        <p role="status" className="mt-2 text-[14px] text-ink">
          {t('consent.notRegisteredHere')}{' '}
          <Link href="/hospital/receptionist/patient-registration" className="font-semibold text-action underline underline-offset-2">
            {t('consent.openRegistration')}
          </Link>
        </p>
      )}
    </div>
  );
}
