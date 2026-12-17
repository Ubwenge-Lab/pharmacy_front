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

const NOT_RECORDED = 'Not recorded';
const today = () => new Date().toISOString().split('T')[0];

export default function NursingNotesPage() {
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
            patientName: n.patientName ?? 'Unknown patient',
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
      notifySuccess('Note saved');
    } catch (err) {
      notifyError(err, 'Note could not be saved');
    } finally {
      setSubmitting(false);
    }
  };

  const viewing = open && open !== 'new' ? notes.find((n) => n.id === open) ?? null : null;

  const columns: Column<NoteRow>[] = [
    {
      key: 'patient',
      header: 'Patient',
      sortValue: (n) => n.patientName.toLowerCase(),
      cell: (n) => (
        <>
          <span className="block text-[12px] font-semibold text-ink">{n.patientName}</span>
          <span className="block text-[10px] text-muted">{n.nurseName}</span>
        </>
      ),
    },
    {
      key: 'note',
      header: 'Observation',
      cell: (n) => <span className="line-clamp-2 min-w-[180px] text-ink">{n.observationNotes || NOT_RECORDED}</span>,
    },
    { key: 'when', header: 'When', cell: (n) => <span className="whitespace-nowrap text-muted">{n.date} {n.time !== NOT_RECORDED ? n.time : ''}</span> },
  ];

  const canSave = !!selectedPatientId && !!observationNotes.trim() && !submitting;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow="Nurse - ward"
        title="Nursing notes"
        lede="Document observations and care given. Notes appear on the patient's record for the care team."
        facts={[
          { label: 'Notes on this date', value: loadingNotes ? '-' : String(notes.length) },
          { label: 'Patients covered', value: loadingNotes ? '-' : String(new Set(notes.map((n) => n.patientName)).size) },
        ]}
        actions={<button onClick={() => { resetForm(); setOpen('new'); }} className={btnPrimary}>New note</button>}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <Panel className="min-w-0 flex-1 overflow-hidden p-0">
          <div className="grid grid-cols-1 gap-3 border-b border-rule p-3 sm:grid-cols-3">
            <div>
              <label htmlFor="nn-search" className={label}>Search</label>
              <input id="nn-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Patient or observation" className={field} />
            </div>
            <div>
              <label htmlFor="nn-patient" className={label}>Patient</label>
              <select id="nn-patient" value={patientFilter} onChange={(e) => setPatientFilter(e.target.value)} className={field}>
                <option value="">All patients</option>
                {patients.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="nn-date" className={label}>Date</label>
              <input id="nn-date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className={field} />
            </div>
          </div>

          {error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[11.5px] text-ink">Nursing notes did not load.</p>
              <button onClick={loadNotes} className={`${btnGhost} mt-2`}>Try again</button>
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
                emptyTitle="No nursing notes for this date."
                emptyBody="Choose another date, or add a note with New note."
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
          label="New note"
          title="Document care"
          dirty={false}
          footer={
            <div className="flex flex-wrap gap-2">
              <button onClick={submit} disabled={!canSave} className={btnPrimary}>{submitting ? 'Saving...' : 'Save note'}</button>
              <button onClick={() => { resetForm(); setOpen(null); }} className={btnGhost}>Cancel</button>
            </div>
          }
        >
          <div className="space-y-3">
            <div>
              <label htmlFor="nn-new-patient" className={label}>Patient</label>
              <select id="nn-new-patient" value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)} disabled={patientsLoading} className={field}>
                <option value="">{patientsLoading ? 'Loading patients...' : 'Select a patient'}</option>
                {patients.filter((p) => p.patientUuid).map((p) => <option key={p.id} value={p.patientUuid}>{p.name}</option>)}
              </select>
              {!patientsLoading && patientsError && <p className="mt-1 text-[10px] text-accent">Admitted patients did not load. Close this panel and reopen it to try again.</p>}
              {!patientsLoading && !patientsError && patients.length === 0 && <p className="mt-1 text-[10px] text-muted">No admitted patients to document for.</p>}
            </div>
            <div>
              <label htmlFor="nn-obs" className={label}>Observation notes</label>
              <textarea id="nn-obs" rows={4} value={observationNotes} onChange={(e) => setObservationNotes(e.target.value)} placeholder="What you observed" className={`${field} resize-none`} />
            </div>
            <div>
              <label htmlFor="nn-care" className={label}>Care activities</label>
              <textarea id="nn-care" rows={3} value={careActivities} onChange={(e) => setCareActivities(e.target.value)} placeholder="What you did" className={`${field} resize-none`} />
            </div>
            <div>
              <label htmlFor="nn-extra" className={label}>Additional comments</label>
              <textarea id="nn-extra" rows={2} value={additionalComments} onChange={(e) => setAdditionalComments(e.target.value)} placeholder="Anything the next shift should know" className={`${field} resize-none`} />
            </div>
          </div>
        </SlideOver>

        <SlideOver
          open={!!viewing}
          onClose={() => setOpen(null)}
          label="Nursing note"
          title={viewing?.patientName ?? ''}
          subtitle={viewing ? `${viewing.nurseName} - ${viewing.date}${viewing.time !== NOT_RECORDED ? ` ${viewing.time}` : ''}` : undefined}
          footer={<button onClick={() => setOpen(null)} className={btnGhost}>Close</button>}
        >
          {viewing && (
            <div className="space-y-3">
              {[
                ['Observation notes', viewing.observationNotes],
                ['Care activities', viewing.careActivities],
                ['Additional comments', viewing.additionalComments],
              ].map(([k, v]) => (
                <div key={k}>
                  <p className={label}>{k}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[11.5px] leading-relaxed text-ink">{v || NOT_RECORDED}</p>
                </div>
              ))}
            </div>
          )}
        </SlideOver>
      </div>
    </div>
  );
}
