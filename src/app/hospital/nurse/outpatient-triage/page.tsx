'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import { triageRowsFromQueue, type TriageQueueRow } from '@/lib/hospitalPortal';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import { Pill, btnPrimary, btnGhost, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

interface Vitals {
  systolic: string;
  diastolic: string;
  temperature: string;
  weight: string;
  heartRate: string;
  oxygenSaturation: string;
  notes: string;
}

const EMPTY: Vitals = { systolic: '', diastolic: '', temperature: '', weight: '', heartRate: '', oxygenSaturation: '', notes: '' };

function VitalInput({ id, text, unit, value, onChange, placeholder }: {
  id: string; text: string; unit: string; value: string; onChange: (v: string) => void; placeholder: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text} <span className="normal-case tracking-normal">({unit})</span></label>
      <input id={id} type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={field} />
    </div>
  );
}

function TriageForm({ row, next, onNext, onSaved }: {
  row: TriageQueueRow; next?: TriageQueueRow; onNext: (id: string) => void; onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [vitals, setVitals] = useState<Vitals>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { setVitals(EMPTY); setError(''); }, [row.appointmentId]);
  const set = (key: keyof Vitals) => (v: string) => setVitals((prev) => ({ ...prev, [key]: v }));

  async function save() {
    if (!vitals.systolic || !vitals.diastolic || !vitals.temperature || !vitals.heartRate || !vitals.oxygenSaturation || !vitals.weight) {
      setError(t('hosC.triageRequired', 'Blood pressure, temperature, weight, heart rate and SpO2 are required before the patient goes to the doctor.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post(`/appointments/${row.appointmentId}/triage`, {
        bloodPressure: `${vitals.systolic}/${vitals.diastolic}`,
        temperature: parseFloat(vitals.temperature),
        weight: parseFloat(vitals.weight),
        heartRate: parseInt(vitals.heartRate, 10),
        oxygenSaturation: parseInt(vitals.oxygenSaturation, 10),
        notes: vitals.notes || undefined,
      });
      notifySuccess(t('hosC.triageSaved', { defaultValue: 'Vitals saved - {{name}} is ready for the doctor', name: row.name }));
      onSaved();
    } catch (e) {
      setError(t('hosB.triageVitalsWereNotSaved', 'Triage vitals were not saved.'));
      notifyError(e, t('hosC.triageFailed', 'Failed to save triage vitals'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
        <div className="min-w-0">
          <p className={label}>{t('hosB.recordingFor', 'Recording for')}</p>
          <h2 className="mt-0.5 truncate font-display text-[19px] leading-tight text-ink">{row.name}</h2>
          <p className="mt-0.5 text-[12px] text-muted">{row.doctor} - {row.department}{row.waitTime ? ` - ${row.waitTime}` : ''}</p>
        </div>
        <Pill tone="amber">{row.status === 'IN_TRIAGE' ? t('hosB.inTriage', 'In triage') : t('hosB.arrived', 'Arrived')}</Pill>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="col-span-2 sm:col-span-1">
          <span className={label}>{t('hosB.bloodPressureMmhg', 'Blood pressure (mmHg)')}</span>
          <div className="flex items-center gap-1">
            <input aria-label={t('hosB.systolic', 'Systolic')} type="number" inputMode="numeric" value={vitals.systolic} onChange={(e) => set('systolic')(e.target.value)} placeholder="120" className={field} />
            <span className="mt-1 text-muted">/</span>
            <input aria-label={t('hosB.diastolic', 'Diastolic')} type="number" inputMode="numeric" value={vitals.diastolic} onChange={(e) => set('diastolic')(e.target.value)} placeholder="80" className={field} />
          </div>
        </div>
        <VitalInput id="tv-temp" text={t('hosB.temperature', 'Temperature')} unit="C" value={vitals.temperature} onChange={set('temperature')} placeholder="36.5" />
        <VitalInput id="tv-weight" text={t('hosB.weight', 'Weight')} unit="kg" value={vitals.weight} onChange={set('weight')} placeholder="70" />
        <VitalInput id="tv-hr" text={t('hosB.heartRate', 'Heart rate')} unit="bpm" value={vitals.heartRate} onChange={set('heartRate')} placeholder="72" />
        <VitalInput id="tv-spo2" text={t('hosB.oxygenSaturation', 'Oxygen saturation')} unit="%" value={vitals.oxygenSaturation} onChange={set('oxygenSaturation')} placeholder="98" />
      </div>
      <div className="mt-3">
        <label htmlFor="tv-notes" className={label}>{t('hosB.notes', 'Notes')}</label>
        <textarea id="tv-notes" rows={2} value={vitals.notes} onChange={(e) => set('notes')(e.target.value)} placeholder={t('hosB.triageObservations', 'Triage observations')} className={`${field} resize-none`} />
      </div>
      {error && <p role="alert" className="mt-2 text-[12px] text-alert">{error}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
        <button onClick={save} disabled={saving} className={btnPrimary}>{saving ? t('hosB.saving2', 'Saving...') : t('hosB.saveVitalsAndSendTo', 'Save vitals and send to doctor')}</button>
        {next && <button onClick={() => onNext(next.appointmentId)} className={btnGhost}>{t('hosB.skipToName', { defaultValue: 'Skip to {{name}}', name: next.name })}</button>}
      </div>
    </Panel>
  );
}

function TriageContent() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const router = useRouter();
  const hospitalId = useHospitalId();
  const [rows, setRows] = useState<TriageQueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState(searchParams.get('patientId') ?? '');

  const load = useCallback(() => {
    if (!hospitalId) return;
    setLoading(true);
    api.get(`/hospitals/${hospitalId}/receptionist/queue`)
      .then((res) => {
        const list = triageRowsFromQueue(res.data);
        setRows(list);
        setError(false);
        setSelectedId((cur) => (list.some((r) => r.appointmentId === cur) ? cur : list[0]?.appointmentId ?? ''));
      })
      .catch(() => { setRows([]); setError(true); })
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const pick = (id: string) => {
    setSelectedId(id);
    router.replace(`/hospital/nurse/outpatient-triage?patientId=${id}`, { scroll: false });
  };

  const selected = rows.find((r) => r.appointmentId === selectedId);
  const nextRow = selected ? rows[rows.findIndex((r) => r.appointmentId === selected.appointmentId) + 1] : undefined;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseOutpatient', 'Nurse - outpatient')}
        title={t('hosB.triage', 'Triage')}
        lede={t('hosB.recordVitalsForPatientsThe', 'Record vitals for patients the front desk has checked in. Saving sends them to the doctor.')}
        facts={[
          { label: t('hosB.waitingForTriage', 'Waiting for triage'), value: loading ? '-' : String(rows.length) },
          { label: t('hosB.nowRecording', 'Now recording'), value: selected ? selected.name : t('hosB.noOneSelected', 'No one selected') },
        ]}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <Panel className="w-full shrink-0 overflow-hidden p-0 lg:w-[280px]">
          <div className="border-b border-rule px-3 py-2">
            <p className={label}>{t('hosB.todaySQueue', 'Today\'s queue')}</p>
          </div>
          {loading ? (
            <p className="px-3 py-6 text-center text-[12px] text-muted">{t('hosB.loadingQueue', 'Loading queue...')}</p>
          ) : error ? (
            <div className="px-3 py-6 text-center">
              <p className="text-[14px] text-ink">{t('hosB.theQueueDidNotLoad', 'The queue did not load.')}</p>
              <button onClick={load} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
            </div>
          ) : rows.length === 0 ? (
            <div className="px-3 py-6 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('hosB.noOneIsWaitingFor', 'No one is waiting for triage.')}</p>
              <p className="mt-1 text-[12px] text-muted">{t('hosB.patientsAppearHereOnceReception', 'Patients appear here once reception checks them in.')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-rule">
              {rows.map((r) => (
                <li key={r.appointmentId}>
                  <button
                    onClick={() => pick(r.appointmentId)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left sm:min-h-0 ${r.appointmentId === selectedId ? 'bg-wash' : 'hover:bg-canvas'}`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-ink">{r.name}</span>
                      <span className="block truncate text-[12px] text-muted">{r.doctor}</span>
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">{r.waitTime}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-rule px-3 py-2"><ListFooter noun="queue" shown={rows.length} total={rows.length} /></div>
        </Panel>

        <div className="min-w-0 flex-1">
          {selected ? (
            <TriageForm row={selected} next={nextRow} onNext={pick} onSaved={load} />
          ) : (
            <Panel className="p-8 text-center">
              <p className="text-[14px] font-semibold text-ink">{loading ? t('hosB.loading', 'Loading...') : t('hosB.selectAPatientToBegin', 'Select a patient to begin')}</p>
              <p className="mt-1 text-[12px] text-muted">{t('hosB.vitalsRecordedHereAppearOn', 'Vitals recorded here appear on the doctor\'s consultation file.')}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OutpatientTriagePage() {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="p-8 text-center text-[12px] text-muted">{t('hosB.loadingTriage', 'Loading triage...')}</div>}>
      <TriageContent />
    </Suspense>
  );
}
