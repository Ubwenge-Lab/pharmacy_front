'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { intlLocale, tr } from '@/lib/tr';
import api, { unwrapData } from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import { MedicationStatus } from '@/types/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, type PillTone, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

interface MarRecordPayload {
  id: string;
  medicationName?: string;
  dose?: string;
  route?: string;
  scheduledAt?: string;
  administeredAt?: string;
  notes?: string;
  nurse?: { firstName?: string; lastName?: string } | null;
  admission?: { patient?: { firstName?: string; lastName?: string } | null } | null;
}

interface MarRow {
  id: string;
  admissionId: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  route: string;
  scheduledAt?: string;
  scheduledTime: string;
  status: MedicationStatus;
  assignedNurse: string;
}

const STATUS_LABEL: Record<string, string> = {
  ADMINISTERED: 'Administered',
  DUE: 'Due',
  OVERDUE: 'Overdue',
  MISSED: 'Missed',
  UPCOMING: 'Upcoming',
};

const STATUS_TONE: Record<string, PillTone> = {
  ADMINISTERED: 'action',
  DUE: 'amber',
  OVERDUE: 'accent',
  MISSED: 'accent',
  UPCOMING: 'muted',
};

const NOT_RECORDED = 'Not recorded'; // data sentinel, translated only when shown
const nr = (v: string) => (v === NOT_RECORDED ? tr('hosB.notRecorded', 'Not recorded') : v);

function formatTime(value?: string) {
  if (!value) return NOT_RECORDED;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return NOT_RECORDED;
  return parsed.toLocaleString(intlLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function deriveMedicationStatus(item: MarRecordPayload): MedicationStatus {
  if (item.administeredAt) return 'ADMINISTERED';
  const scheduled = item.scheduledAt ? new Date(item.scheduledAt) : null;
  if (!scheduled || Number.isNaN(scheduled.getTime())) return 'UPCOMING';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (scheduled >= startOfToday && scheduled < endOfToday) return 'DUE';
  if (scheduled < now) return 'OVERDUE';
  return 'UPCOMING';
}

const localDay = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function MedicationAdministrationPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [patientSearch, setPatientSearch] = useState('');
  const [medicationSearch, setMedicationSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [medications, setMedications] = useState<MarRow[]>([]);
  const [recordingId, setRecordingId] = useState<string | null>(null);

  const loadMar = useCallback(async () => {
    if (!hospitalId) {
      setMedications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const admissionsResponse = await api.get(`/inpatient/admissions?hospitalId=${hospitalId}`);
      const admissionList = unwrapData<{ id: string }>(admissionsResponse.data).filter((a) => a && a.id);

      const results = await Promise.allSettled(
        admissionList.map((admission) =>
          api.get(`/inpatient/admissions/${admission.id}/mar`).then((res) => ({ admissionId: admission.id, res })),
        ),
      );

      const rows = results.flatMap((result) => {
        if (result.status !== 'fulfilled') return [];
        const { admissionId, res } = result.value;
        return unwrapData<MarRecordPayload>(res.data).map((item): MarRow => ({
          id: item.id,
          admissionId,
          patientName:
            [item.admission?.patient?.firstName, item.admission?.patient?.lastName].filter(Boolean).join(' ') || t('hosB.unknownPatient', 'Unknown patient'),
          medicationName: item.medicationName || t('hosB.medication', 'Medication'),
          dosage: item.dose || NOT_RECORDED,
          route: item.route || NOT_RECORDED,
          scheduledAt: item.scheduledAt || item.administeredAt,
          scheduledTime: formatTime(item.scheduledAt || item.administeredAt),
          status: deriveMedicationStatus(item),
          assignedNurse: [item.nurse?.firstName, item.nurse?.lastName].filter(Boolean).join(' ') || NOT_RECORDED,
        }));
      });
      setMedications(rows);
    } catch {
      setMedications([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [hospitalId]);

  useEffect(() => { loadMar(); }, [loadMar]);

  const submit = useCallback(async (med: MarRow, missed: boolean) => {
    setRecordingId(med.id);
    try {
      await api.post(`/inpatient/admissions/${med.admissionId}/mar`, {
        medicationName: med.medicationName,
        dose: med.dosage,
        route: med.route !== NOT_RECORDED ? med.route : undefined,
        administeredAt: new Date().toISOString(),
        ...(missed ? { notes: 'DOSE NOT ADMINISTERED - marked as missed by nurse' } : {}),
      });
      setMedications((prev) => prev.map((m) => (m.id === med.id ? { ...m, status: missed ? 'MISSED' : 'ADMINISTERED' } : m)));
      notifySuccess(missed ? t('hosC.markedMissed', { defaultValue: '{{name}} marked as missed', name: med.medicationName }) : t('hosC.recordedGiven', { defaultValue: '{{name}} recorded as administered', name: med.medicationName }));
    } catch (err) {
      notifyError(err, missed ? t('hosB.failedToMarkTheDose', 'Failed to mark the dose as missed') : t('hosB.failedToRecordAdministration', 'Failed to record administration'));
    } finally {
      setRecordingId(null);
    }
  }, []);

  const filtered = useMemo(() => {
    const p = patientSearch.trim().toLowerCase();
    const m = medicationSearch.trim().toLowerCase();
    return medications.filter(
      (med) =>
        med.patientName.toLowerCase().includes(p) &&
        med.medicationName.toLowerCase().includes(m) &&
        (statusFilter === 'ALL' || med.status === statusFilter) &&
        (!selectedDate || localDay(med.scheduledAt) === selectedDate),
    );
  }, [medications, patientSearch, medicationSearch, statusFilter, selectedDate]);

  const count = (s: string) => medications.filter((m) => m.status === s).length;
  const filtersOn = !!(patientSearch || medicationSearch || selectedDate || statusFilter !== 'ALL');

  const columns: Column<MarRow>[] = [
    {
      key: 'patient',
      header: t('hosB.patient', 'Patient'),
      sortValue: (r) => r.patientName.toLowerCase(),
      cell: (r) => (
        <>
          <span className="block text-[14px] font-semibold text-ink">{r.patientName}</span>
          <span className="block text-[12px] text-muted">{r.assignedNurse === NOT_RECORDED ? t('hosB.nurseNotRecorded', 'Nurse not recorded') : r.assignedNurse}</span>
        </>
      ),
    },
    {
      key: 'medication',
      header: t('hosB.medication', 'Medication'),
      sortValue: (r) => r.medicationName.toLowerCase(),
      cell: (r) => (
        <>
          <span className="block text-ink">{r.medicationName}</span>
          <span className="block text-[12px] text-muted">{nr(r.dosage)} - {nr(r.route)}</span>
        </>
      ),
    },
    { key: 'time', header: t('hosB.scheduled', 'Scheduled'), cell: (r) => <span className="whitespace-nowrap text-muted">{nr(r.scheduledTime)}</span> },
    { key: 'status', header: t('hosB.status', 'Status'), cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'muted'}>{STATUS_LABEL[r.status] ?? r.status}</Pill> },
    {
      key: 'actions',
      header: '',
      cell: (r) =>
        r.status === 'DUE' || r.status === 'OVERDUE' ? (
          <div className="flex justify-end gap-1.5">
            <button onClick={() => submit(r, false)} disabled={recordingId === r.id} className={btnPrimary}>
              {recordingId === r.id ? t('hosB.saving2', 'Saving...') : t('hosB.record', 'Record')}
            </button>
            <button onClick={() => submit(r, true)} disabled={recordingId === r.id} className={btnGhost}>{t('hosB.missed', 'Missed')}</button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseWard', 'Nurse - ward')}
        title={t('hosB.medications', 'Medications')}
        lede={t('hosB.dosesForAdmittedPatientsRecord', 'Doses for admitted patients. Record a dose as given, or mark it missed, as soon as the round is done.')}
        facts={[
          { label: t('hosB.dueToday', 'Due today'), value: loading ? '-' : String(count('DUE')) },
          { label: t('hosB.overdueOrMissed', 'Overdue or missed'), value: loading ? '-' : String(count('OVERDUE') + count('MISSED')) },
          { label: t('hosB.upcoming', 'Upcoming'), value: loading ? '-' : String(count('UPCOMING')) },
          { label: t('hosB.administered', 'Administered'), value: loading ? '-' : String(count('ADMINISTERED')) },
        ]}
      />

      <Panel className="overflow-hidden p-0">
        <div className="grid grid-cols-2 gap-3 border-b border-rule p-3 lg:grid-cols-5">
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="md-patient" className={label}>{t('hosB.patient', 'Patient')}</label>
            <input id="md-patient" value={patientSearch} onChange={(e) => setPatientSearch(e.target.value)} placeholder={t('hosB.searchPatients', 'Search patients')} className={field} />
          </div>
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="md-med" className={label}>{t('hosB.medication', 'Medication')}</label>
            <input id="md-med" value={medicationSearch} onChange={(e) => setMedicationSearch(e.target.value)} placeholder={t('hosB.searchMedications', 'Search medications')} className={field} />
          </div>
          <div>
            <label htmlFor="md-status" className={label}>{t('hosB.status', 'Status')}</label>
            <select id="md-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={field}>
              <option value="ALL">{t('hosB.allStatuses', 'All statuses')}</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="md-date" className={label}>{t('hosB.date', 'Date')}</label>
            <input id="md-date" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className={field} />
          </div>
          <div className="col-span-2 flex items-end lg:col-span-1">
            <button
              onClick={() => { setPatientSearch(''); setMedicationSearch(''); setStatusFilter('ALL'); setSelectedDate(''); }}
              disabled={!filtersOn}
              className={`${btnGhost} w-full`}
            >
              {t('hosB.resetFilters', 'Reset filters')}
            </button>
          </div>
        </div>

        {error ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[14px] text-ink">{t('hosB.medicationRecordsDidNotLoad', 'Medication records did not load.')}</p>
            <button onClick={loadMar} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              rows={filtered}
              rowKey={(r) => r.id}
              loading={loading}
              emptyTitle={filtersOn ? t('hosB.noDosesMatchTheseFilters', 'No doses match these filters.') : t('hosB.noMedicationRecordsYet', 'No medication records yet.')}
              emptyBody={filtersOn ? t('hosB.widenTheFiltersOrReset', 'Widen the filters or reset them to see every dose.') : t('hosB.dosesAppearHereOnceMedication', 'Doses appear here once medication is logged for an admitted patient.')}
            />
          </div>
        )}
        <div className="border-t border-rule px-3 py-2">
          <ListFooter noun="doses" shown={filtered.length} total={medications.length} />
        </div>
      </Panel>
    </div>
  );
}
