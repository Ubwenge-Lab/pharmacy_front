'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { unwrapData } from '@/lib/api';
import { notifySuccess, notifyError } from '@/lib/notify';
import { useHospitalId, useHospitalAdmissions } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import { btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';
import { tr } from '@/lib/tr';

interface NoteRow {
  id: string;
  patientName: string;
  nurseName: string;
  date: string;
  time: string;
  observationNotes: string;
  careActivities: string;
  additionalComments: string;
}

const NOT_RECORDED = 'Not recorded'; // data sentinel, translated only when shown
const nr = (v: string) => (v === NOT_RECORDED ? tr('hosB.notRecorded', 'Not recorded') : v);
const today = () => new Date().toISOString().split('T')[0];

export default function NursingNotesPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const { patients, loading: patientsLoading, error: patientsError } = useHospitalAdmissions(hospitalId);

  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [dateFilter, setDateFilter] = useState(today);
  const [open, setOpen] = useState<'new' | string | null>(null);

  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [observationNotes, setObservationNotes] = useState('');
  const [careActivities, setCareActivities] = useState('');
  const [additionalComments, setAdditionalComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadNotes = useCallback(() => {
    if (!hospitalId) {
      setLoadingNotes(false);
      return;
    }
    setLoadingNotes(true);
    setError(false);
    const params = new URLSearchParams();
    if (dateFilter) params.set('date', dateFilter);
    api
      .get(`/hospitals/${hospitalId}/nurse/notes?${params.toString()}`)
      .then((res) => {
        setNotes(
          unwrapData<Record<string, string | undefined>>(res.data).map((n, i) => ({
            id: n.id ?? `note-${i}`,
            patientName: n.patientName ?? t('hosB.unknownPatient', 'Unknown patient'),
            nurseName: n.nurseName ?? NOT_RECORDED,
            date: n.date ?? dateFilter,
            time: n.time ?? NOT_RECORDED,
            observationNotes: n.observationNotes ?? '',
            careActivities: n.careActivities ?? '',
            additionalComments: n.additionalComments ?? '',
          })),
        );
      })
      .catch(() => {
        setNotes([]);
        setError(true);
      })
      .finally(() => setLoadingNotes(false));
  }, [hospitalId, dateFilter]);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (patientFilter && n.patientName !== patientFilter) return false;
      return !q || n.patientName.toLowerCase().includes(q) || n.observationNotes.toLowerCase().includes(q);
    });
  }, [notes, search, patientFilter]);

  const resetForm = () => {
    setSelectedPatientId('');
    setObservationNotes('');
    setCareActivities('');
    setAdditionalComments('');
  };

  const submit = async () => {
    if (!selectedPatientId || !observationNotes.trim() || !hospitalId) return;
    setSubmitting(true);
    try {
      await api.post(`/hospitals/${hospitalId}/nurse/notes`, {
        patientId: selectedPatientId,
        observationNotes,
        careActivities,
        additionalComments,
        noteDate: new Date().toISOString(),
      });
      resetForm();
      setOpen(null);
      loadNotes();
      notifySuccess(t('hosC.noteSaved', 'Note saved'));
    } catch (err) {
      notifyError(err, t('hosC.noteNotSaved', 'Note could not be saved'));
    } finally {
      setSubmitting(false);
    }
  };

  const viewing = open && open !== 'new' ? notes.find((n) => n.id === open) ?? null : null;

  const columns: Column<NoteRow>[] = [
    {
      key: 'patient',
      header: t('hosB.patient', 'Patient'),
      sortValue: (n) => n.patientName.toLowerCase(),
      cell: (n) => (
        <>
          <span className="block text-[14px] font-semibold text-ink">{n.patientName}</span>
          <span className="block text-[12px] text-muted">{nr(n.nurseName)}</span>
        </>
      ),
    },
    {
      key: 'note',
      header: t('hosB.observation', 'Observation'),
      cell: (n) => <span className="line-clamp-2 min-w-[180px] text-ink">{n.observationNotes || nr(NOT_RECORDED)}</span>,
    },
    { key: 'when', header: t('hosB.when', 'When'), cell: (n) => <span className="whitespace-nowrap text-muted">{n.date} {n.time !== NOT_RECORDED ? n.time : ''}</span> },
  ];

  const canSave = !!selectedPatientId && !!observationNotes.trim() && !submitting;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseWard', 'Nurse - ward')}
        title={t('hosB.nursingNotes', 'Nursing notes')}
        lede={t('hosB.documentObservationsAndCareGiven', 'Document observations and care given. Notes appear on the patient\'s record for the care team.')}
        facts={[
          { label: t('hosB.notesOnThisDate', 'Notes on this date'), value: loadingNotes ? '-' : String(notes.length) },
          { label: t('hosB.patientsCovered', 'Patients covered'), value: loadingNotes ? '-' : String(new Set(notes.map((n) => n.patientName)).size) },
        ]}
        actions={<button onClick={() => { resetForm(); setOpen('new'); }} className={btnPrimary}>{t('hosB.newNote', 'New note')}</button>}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <Panel className="min-w-0 flex-1 overflow-hidden p-0">
          <div className="grid grid-cols-1 gap-3 border-b border-rule p-3 sm:grid-cols-3">
            <div>
              <label htmlFor="nn-search" className={label}>{t('hosB.search', 'Search')}</label>
              <input id="nn-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('hosB.patientOrObservation', 'Patient or observation')} className={field} />
            </div>
            <div>
              <label htmlFor="nn-patient" className={label}>{t('hosB.patient', 'Patient')}</label>
              <select id="nn-patient" value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)} className={field}>
                <option value="">{t('hosB.allPatients', 'All patients')}</option>
                {patients.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="nn-date" className={label}>{t('hosB.date', 'Date')}</label>
              <input id="nn-date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className={field} />
            </div>
          </div>

          {error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[14px] text-ink">{t('hosB.nursingNotesDidNotLoad', 'Nursing notes did not load.')}</p>
              <button onClick={loadNotes} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={filtered}
                rowKey={(n) => n.id}
                loading={loadingNotes}
                activeKey={viewing?.id}
                onRowClick={(n) => setOpen(n.id)}
                emptyTitle={t('hosB.noNursingNotesForThis', 'No nursing notes for this date.')}
                emptyBody={t('hosB.chooseAnotherDateOrAdd', 'Choose another date, or add a note with New note.')}
              />
            </div>
          )}
          <div className="border-t border-rule px-3 py-2">
            <ListFooter noun="notes" shown={filtered.length} total={notes.length} />
          </div>
        </Panel>

        <SlideOver
          open={open === 'new'}
          onClose={() => setOpen(null)}
          label={t('hosB.newNote', 'New note')}
          title={t('hosB.documentCare', 'Document care')}
          dirty={false}
          footer={
            <div className="flex flex-wrap gap-2">
              <button onClick={submit} disabled={!canSave} className={btnPrimary}>{submitting ? t('hosB.saving2', 'Saving...') : t('hosB.saveNote', 'Save note')}</button>
              <button onClick={() => { resetForm(); setOpen(null); }} className={btnGhost}>{t('hosB.cancel', 'Cancel')}</button>
            </div>
          }
        >
          <div className="space-y-3">
            <div>
              <label htmlFor="nn-new-patient" className={label}>{t('hosB.patient', 'Patient')}</label>
              <select id="nn-new-patient" value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)} disabled={patientsLoading} className={field}>
                <option value="">{patientsLoading ? t('hosB.loadingPatients', 'Loading patients...') : t('hosB.selectAPatient', 'Select a patient')}</option>
                {patients.filter((p) => p.patientUuid).map((p) => <option key={p.id} value={p.patientUuid}>{p.name}</option>)}
              </select>
              {!patientsLoading && patientsError && <p className="mt-1 text-[12px] text-alert">{t('hosB.admittedPatientsDidNotLoad', 'Admitted patients did not load. Close this panel and reopen it to try again.')}</p>}
              {!patientsLoading && !patientsError && patients.length === 0 && <p className="mt-1 text-[12px] text-muted">{t('hosB.noAdmittedPatientsToDocument', 'No admitted patients to document for.')}</p>}
            </div>
            <div>
              <label htmlFor="nn-obs" className={label}>{t('hosB.observationNotes', 'Observation notes')}</label>
              <textarea id="nn-obs" rows={4} value={observationNotes} onChange={(e) => setObservationNotes(e.target.value)} placeholder={t('hosB.whatYouObserved', 'What you observed')} className={`${field} resize-none`} />
            </div>
            <div>
              <label htmlFor="nn-care" className={label}>{t('hosB.careActivities', 'Care activities')}</label>
              <textarea id="nn-care" rows={3} value={careActivities} onChange={(e) => setCareActivities(e.target.value)} placeholder={t('hosB.whatYouDid', 'What you did')} className={`${field} resize-none`} />
            </div>
            <div>
              <label htmlFor="nn-extra" className={label}>{t('hosB.additionalComments', 'Additional comments')}</label>
              <textarea id="nn-extra" rows={2} value={additionalComments} onChange={(e) => setAdditionalComments(e.target.value)} placeholder={t('hosB.anythingTheNextShiftShould', 'Anything the next shift should know')} className={`${field} resize-none`} />
            </div>
          </div>
        </SlideOver>

        <SlideOver
          open={!!viewing}
          onClose={() => setOpen(null)}
          label={t('hosB.nursingNote', 'Nursing note')}
          title={viewing?.patientName ?? ''}
          subtitle={viewing ? `${nr(viewing.nurseName)} - ${viewing.date}${viewing.time !== NOT_RECORDED ? ` ${viewing.time}` : ''}` : undefined}
          footer={<button onClick={() => setOpen(null)} className={btnGhost}>{t('hosB.close', 'Close')}</button>}
        >
          {viewing && (
            <div className="space-y-3">
              {[
                [t('hosB.observationNotes', 'Observation notes'), viewing.observationNotes],
                [t('hosB.careActivities', 'Care activities'), viewing.careActivities],
                [t('hosB.additionalComments', 'Additional comments'), viewing.additionalComments],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className={label}>{k}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{v || nr(NOT_RECORDED)}</p>
                </div>
              ))}
            </div>
          )}
        </SlideOver>
      </div>
    </div>
  );
}
