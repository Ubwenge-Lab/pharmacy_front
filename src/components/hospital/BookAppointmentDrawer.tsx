'use client';

import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError, notifySuccess } from '@/lib/notify';
import {
  buildBookingPayload, futureSlots, validateBooking, type FoundPatient,
} from '@/lib/hospitalPortal';
import { Drawer } from '@/components/ui';
import PatientFinder from './PatientFinder';
import { btnGhost, btnPrimary, field, label } from './portalKit';

interface DoctorOption { id: string; name: string; specialization: string }

const today = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** Receptionist books an appointment for a patient, on a slot the doctor really has. */
export default function BookAppointmentDrawer({ open, onClose, onBooked }: { open: boolean; onClose: () => void; onBooked: () => void }) {
  const hospitalId = useHospitalId();
  const [patient, setPatient] = useState<FoundPatient | null>(null);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(today());
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !hospitalId) return;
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
  }, [open, hospitalId]);

  useEffect(() => {
    setSlot('');
    if (!doctorId || !date) { setSlots([]); return; }
    let alive = true;
    setSlotsLoading(true);
    api.get(`/doctors/${doctorId}/slots`, { params: { date } })
      .then((res) => { if (alive) setSlots(Array.isArray(res.data?.slots) ? res.data.slots : []); })
      .catch(() => { if (alive) setSlots([]); })
      .finally(() => { if (alive) setSlotsLoading(false); });
    return () => { alive = false; };
  }, [doctorId, date]);

  const visibleSlots = useMemo(() => futureSlots(date, slots), [date, slots]);

  function reset() {
    setPatient(null); setDoctorId(''); setDate(today()); setSlots([]); setSlot(''); setReason('');
  }
  function close() { reset(); onClose(); }

  async function book() {
    const input = { patientId: patient?.id ?? '', doctorId, date, slot, reason };
    const problem = validateBooking(input);
    if (problem) { notifyError(new Error(problem), problem); return; }
    setSaving(true);
    try {
      await api.post('/appointments/book-for-patient', buildBookingPayload(input));
      notifySuccess(`Booked ${patient?.name} for ${slot} on ${date}`);
      reset();
      onBooked();
      onClose();
    } catch (err) {
      notifyError(err, 'The appointment could not be booked');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Book an appointment"
      subtitle="Patient, doctor, then one of the doctor's open slots."
      footer={
        <div className="flex gap-2">
          <button onClick={close} className={`${btnGhost} flex-1`}>Cancel</button>
          <button onClick={book} disabled={saving || !patient || !slot || !reason.trim()} className={`${btnPrimary} flex-1`}>
            {saving ? 'Booking...' : 'Book appointment'}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <PatientFinder selected={patient} onSelect={setPatient} onClear={() => setPatient(null)} />

        <div>
          <label htmlFor="bk-doc" className={label}>Doctor</label>
          <select id="bk-doc" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={field}>
            <option value="">Choose a doctor</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}{d.specialization ? ` - ${d.specialization}` : ''}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="bk-date" className={label}>Date</label>
          <input id="bk-date" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        </div>

        <div>
          <p className={label}>Open slots (30 min)</p>
          {!doctorId ? (
            <p className="mt-1 text-[11px] text-muted">Choose a doctor to see their slots.</p>
          ) : slotsLoading ? (
            <p className="mt-1 text-[11px] text-muted">Loading slots...</p>
          ) : visibleSlots.length === 0 ? (
            <p className="mt-1 text-[11px] text-muted">No open slots that day. Try another date.</p>
          ) : (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {visibleSlots.map((s) => (
                <button
                  key={s}
                  onClick={() => setSlot(s)}
                  aria-pressed={slot === s}
                  className={`min-h-[44px] rounded-full border px-3 text-[11px] tabular-nums sm:min-h-0 sm:py-1 ${slot === s ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="bk-reason" className={label}>Reason for the visit</label>
          <textarea id="bk-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Follow-up on blood pressure" className={`${field} resize-none`} />
        </div>
      </div>
    </Drawer>
  );
}
