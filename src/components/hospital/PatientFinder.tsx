'use client';

import { useState } from 'react';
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
}: {
  selected: FoundPatient | null;
  onSelect: (patient: FoundPatient) => void;
  onClear: () => void;
}) {
  const hospitalId = useHospitalId();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [missed, setMissed] = useState(false);

  async function search() {
    const identifier = normalizeIdentifier(query);
    if (!identifier || !hospitalId) return;
    setSearching(true);
    setMissed(false);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/patients/search`, { identifier });
      const found = mapFoundPatient(res.data);
      if (found) onSelect(found);
      else setMissed(true);
    } catch (err: any) {
      if (err?.response?.status === 404) setMissed(true);
      else notifyError(err, 'Patient search failed');
    } finally {
      setSearching(false);
    }
  }

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-control border border-action/30 bg-wash px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-ink">{selected.name}</p>
          <p className="truncate text-[10.5px] text-muted">
            {[selected.phone, selected.nationalId && `ID ${selected.nationalId}`, selected.gender].filter(Boolean).join(' - ')}
          </p>
        </div>
        <button onClick={() => { onClear(); setQuery(''); setMissed(false); }} className="min-h-[44px] shrink-0 text-[11px] font-semibold text-action hover:underline sm:min-h-0">
          Change
        </button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor="patient-finder" className={label}>National ID or phone number</label>
      <div className="flex gap-2">
        <input
          id="patient-finder"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()}
          placeholder="e.g. +250788123456"
          className={field}
        />
        <button onClick={search} disabled={searching || !query.trim()} className={`${btnPrimary} mt-1 shrink-0`}>
          {searching ? 'Searching...' : 'Find'}
        </button>
      </div>
      {missed && (
        <p role="status" className="mt-2 text-[11px] text-muted">
          No patient matches that identifier. Patients create their own record in the patient app; once they have, search again.
        </p>
      )}
    </div>
  );
}
