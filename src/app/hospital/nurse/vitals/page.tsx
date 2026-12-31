'use client';

import { formatKigaliDateTime } from '@/lib/time';
import { tr, uiLang } from '@/lib/tr';
import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { unwrapData } from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import { btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';
import { reportFailure } from '@/lib/reportFailure';

interface AdmissionSummary {
  id: string;
  status?: string;
  reason?: string;
  wardName?: string | null;
  bedNumber?: string | null;
  patient?: { firstName?: string; lastName?: string } | null;
}

interface VitalRecord {
  id: string;
  recordedAt?: string;
  nurseNotes?: string | null;
  readings?: unknown;
  nurse?: { firstName?: string; lastName?: string } | null;
}

type FieldKey = 'temperature' | 'bloodPressure' | 'heartRate' | 'respiratoryRate' | 'oxygen' | 'weight';

// i18n-fallback: English defaults, translated through t() where rendered.
const FIELDS: { key: FieldKey; text: string; unit: string; placeholder: string; name: string; match: string[] }[] = [
  { key: 'temperature', text: 'Temperature', unit: 'C', placeholder: '36.8', name: 'Temperature', match: ['temp'] },
  { key: 'bloodPressure', text: 'Blood pressure', unit: 'mmHg', placeholder: '120/80', name: 'Blood Pressure', match: ['blood', 'pressure', 'bp'] },
  { key: 'heartRate', text: 'Heart rate', unit: 'bpm', placeholder: '72', name: 'Heart Rate', match: ['heart', 'pulse'] },
  { key: 'respiratoryRate', text: 'Respiratory rate', unit: 'breaths/min', placeholder: '16', name: 'Respiratory Rate', match: ['resp'] },
  { key: 'oxygen', text: 'Oxygen saturation', unit: '%', placeholder: '98', name: 'Oxygen Saturation', match: ['oxygen', 'spo2'] },
  { key: 'weight', text: 'Weight', unit: 'kg', placeholder: '60', name: 'Weight', match: ['weight'] },
];

const EMPTY: Record<FieldKey, string> = { temperature: '', bloodPressure: '', heartRate: '', respiratoryRate: '', oxygen: '', weight: '' };

const nameOf = (a?: AdmissionSummary | null) =>
  [a?.patient?.firstName, a?.patient?.lastName].filter(Boolean).join(' ') || tr('hosB.unnamedPatient', 'Unnamed patient');

const when = (iso?: string) => {
  if (!iso) return tr('hosB.notRecorded', 'Not recorded');
  return formatKigaliDateTime(iso, uiLang(), { weekday: false, label: true }) || tr('hosB.notRecorded', 'Not recorded');
};

function valuesOf(readings: unknown): Partial<Record<FieldKey, string>> {
  const out: Partial<Record<FieldKey, string>> = {};
  if (!Array.isArray(readings)) return out;
  for (const entry of readings) {
    const item = entry as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name ?? item.key ?? '').toLowerCase();
    const value = item.value ?? item.reading ?? item.measurement ?? item.amount;
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    const field = FIELDS.find((f) => f.match.some((m) => name.includes(m)));
    if (field) out[field.key] = String(value);
  }
  return out;
}

const summaryOf = (record: VitalRecord) => {
  const v = valuesOf(record.readings);
  return [v.temperature && `${tr('hosB.temp', 'Temp')} ${v.temperature}`, v.bloodPressure && `${tr('hosC.abbrBP', 'BP')} ${v.bloodPressure}`, v.heartRate && `${tr('hosC.abbrHR', 'HR')} ${v.heartRate}`, v.oxygen && `SpO2 ${v.oxygen}`]
    .filter(Boolean)
    .join(' - ') || tr('hosB.noReadings', 'No readings');
};

export default function NurseVitalsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [admissions, setAdmissions] = useState<AdmissionSummary[]>([]);
  const [activeId, setActiveId] = useState('');
  const [records, setRecords] = useState<VitalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [error, setError] = useState(false);
  const [values, setValues] = useState<Record<FieldKey, string>>(EMPTY);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAdmissions = useCallback(async () => {
    if (!hospitalId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const res = await api.get(`/inpatient/admissions?hospitalId=${hospitalId}`);
      const list = unwrapData<AdmissionSummary>(res.data).filter((a) => a && a.id && (a.status ?? 'ACTIVE') === 'ACTIVE');
      setAdmissions(list);
      setActiveId((cur) => (list.some((a) => a.id === cur) ? cur : list[0]?.id ?? ''));
    } catch {
      setAdmissions([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => { loadAdmissions(); }, [loadAdmissions]);

  const loadRecords = useCallback(async (id: string, signal?: AbortSignal) => {
    setRecordsLoading(true);
    try {
      const res = await api.get(`/inpatient/admissions/${id}/vitals`, { signal });
      const rows = unwrapData<VitalRecord>(res.data);
      setRecords([...rows].sort((a, b) => new Date(b.recordedAt ?? 0).getTime() - new Date(a.recordedAt ?? 0).getTime()));
    } catch (e) {
      reportFailure('clinical', 'nurse-vitals', e);
      if (!signal?.aborted) setRecords([]);
    } finally {
      if (!signal?.aborted) setRecordsLoading(false);
    }
  }, []);

  useEffect(() => {
    setValues(EMPTY);
    setNotes('');
    if (!activeId) {
      setRecords([]);
      return;
    }
    const controller = new AbortController();
    loadRecords(activeId, controller.signal);
    return () => controller.abort();
  }, [activeId, loadRecords]);

  const active = admissions.find((a) => a.id === activeId);
  const filled = useMemo(() => FIELDS.filter((f) => values[f.key].trim()), [values]);

  const save = async () => {
    if (!activeId) {
      notifyError(null, t('hosC.chooseAdmitted', 'Choose an admitted patient before saving vitals.'));
      return;
    }
    if (filled.length === 0) {
      notifyError(null, t('hosC.enterOneReading', 'Enter at least one reading before saving.'));
      return;
    }
    setSaving(true);
    try {
      await api.post(`/inpatient/admissions/${activeId}/vitals`, {
        readings: filled.map((f) => ({ name: f.name, value: values[f.key].trim(), unit: f.unit })),
        checklist: {
          temperatureChecked: !!values.temperature.trim(),
          bloodPressureChecked: !!values.bloodPressure.trim(),
          heartRateChecked: !!values.heartRate.trim(),
          oxygenSaturationChecked: !!values.oxygen.trim(),
          respiratoryRateChecked: !!values.respiratoryRate.trim(),
          weightChecked: !!values.weight.trim(),
        },
        nurseNotes: notes.trim() || undefined,
      });
      notifySuccess(t('hosC.vitalsSavedFor', { defaultValue: 'Vitals saved for {{name}}', name: nameOf(active) }));
      setValues(EMPTY);
      setNotes('');
      loadRecords(activeId);
    } catch (e) {
      notifyError(e, t('hosC.vitalsFailed', 'Failed to save vitals'));
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<VitalRecord>[] = [
    { key: 'taken', header: t('hosB.taken', 'Taken'), cell: (r) => <span className="whitespace-nowrap text-muted">{when(r.recordedAt)}</span> },
    { key: 'summary', header: t('hosB.readings', 'Readings'), cell: (r) => <span className="text-ink">{summaryOf(r)}</span> },
    {
      key: 'nurse',
      header: t('hosB.nurse', 'Nurse'),
      cell: (r) => <span className="text-muted">{[r.nurse?.firstName, r.nurse?.lastName].filter(Boolean).join(' ') || t('hosB.notRecorded', 'Not recorded')}</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseWard', 'Nurse - ward')}
        title={t('hosB.vitals', 'Vitals')}
        lede={t('hosB.recordAWardRoundReading', 'Record a ward round reading for an admitted patient. Readings are saved with your name and the time.')}
        facts={[
          { label: t('hosB.admittedPatients', 'Admitted patients'), value: loading ? '-' : String(admissions.length) },
          { label: t('hosB.recordingFor', 'Recording for'), value: active ? nameOf(active) : t('hosB.noOneSelected', 'No one selected') },
          { label: t('hosB.readingsOnFile', 'Readings on file'), value: recordsLoading ? '-' : active ? String(records.length) : t('hosB.notRecorded', 'Not recorded') },
        ]}
      />

      {error ? (
        <Panel className="p-4 text-center">
          <p className="text-[14px] text-ink">{t('hosB.theWardDidNotLoad', 'The ward did not load.')}</p>
          <button onClick={loadAdmissions} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
        </Panel>
      ) : loading ? (
        <div className="h-64 animate-pulse rounded-tile bg-canvas" />
      ) : admissions.length === 0 ? (
        <Panel className="p-8 text-center">
          <p className="text-[14px] font-semibold text-ink">{t('hosB.noAdmittedPatients', 'No admitted patients.')}</p>
          <p className="mx-auto mt-1 max-w-[46ch] text-[12px] text-muted">{t('hosB.vitalsCanBeRecordedOnce', 'Vitals can be recorded once a clinician admits a patient at this hospital.')}</p>
        </Panel>
      ) : (
        <div className="grid gap-3 lg:grid-cols-5">
          <Panel className="p-4 lg:col-span-2">
            <label htmlFor="vt-patient" className={label}>{t('hosB.patient', 'Patient')}</label>
            <select id="vt-patient" value={activeId} onChange={(e) => setActiveId(e.target.value)} className={field}>
              {admissions.map((a) => (
                <option key={a.id} value={a.id}>
                  {nameOf(a)}{a.wardName ? ` - ${a.wardName}` : ''}{a.bedNumber ? t('hosB.bedBednumber', { defaultValue: ' bed {{bedNumber}}', bedNumber: a.bedNumber }) : ''}
                </option>
              ))}
            </select>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`vt-${f.key}`} className={label}>{tr(`hosB.field_${f.key}`, f.text)} <span className="normal-case tracking-normal">({f.unit})</span></label>
                  <input
                    id={`vt-${f.key}`}
                    type="text"
                    inputMode={f.key === 'bloodPressure' ? 'text' : 'decimal'}
                    value={values[f.key]}
                    onChange={(e) => setValues((cur) => ({ ...cur, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                    className={field}
                  />
                </div>
              ))}
            </div>

            <div className="mt-3">
              <label htmlFor="vt-notes" className={label}>{t('hosB.nursingNotes', 'Nursing notes')}</label>
              <textarea id="vt-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('hosB.observationsComplaintsInterventions', 'Observations, complaints, interventions')} className={`${field} resize-none`} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
              <p className="text-[12px] text-muted">{t('hosB.lengthOfLength2ReadingsEntered', { defaultValue: '{{length}} of {{length2}} readings entered', length: filled.length, length2: FIELDS.length })}</p>
              <button onClick={save} disabled={saving || !activeId} className={btnPrimary}>{saving ? t('hosB.saving2', 'Saving...') : t('hosB.saveVitals', 'Save vitals')}</button>
            </div>
          </Panel>

          <Panel className="overflow-hidden p-0 lg:col-span-3">
            <div className="border-b border-rule px-3 py-2">
              <p className={label}>{t('hosB.recentReadingsV', { defaultValue: 'Recent readings{{v}}', v: active ? ` - ${nameOf(active)}` : '' })}</p>
            </div>
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={records}
                rowKey={(r) => r.id}
                loading={recordsLoading}
                emptyTitle={t('hosB.noVitalsRecordedYetFor', 'No vitals recorded yet for this patient.')}
                emptyBody={t('hosB.saveAReadingAndIt', 'Save a reading and it appears here with its time and nurse.')}
              />
            </div>
            <div className="border-t border-rule px-3 py-2">
              <ListFooter noun="readings" shown={records.length} total={records.length} />
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
