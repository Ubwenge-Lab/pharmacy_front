'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { notifySuccess } from '@/lib/notify';
import { Drawer, Field, Button, Textarea, inputClasses } from '@/components/ui';
import {
  buildPatientBookingPayload,
  dayValue,
  nextDays,
  openSlots,
  validatePatientBooking,
  unwrapList,
} from '@/lib/patientAppointments';

interface HospitalOption { id: string; name: string; address?: string }
interface DoctorOption { id: string; name: string; specialization: string }

function errorText(err: unknown): string {
  const data = (err as { response?: { data?: { message?: unknown } } })?.response?.data;
  const message = data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  return 'The appointment could not be booked. Try another time.';
}

function errorStatus(err: unknown): number | undefined {
  return (err as { response?: { status?: number } })?.response?.status;
}

/**
 * Book an appointment as the logged-in patient: hospital, doctor, a day, one
 * of the doctor's real slots, then a reason. The booking goes to
 * POST /appointments/book; the patient is the caller, so no patientId is sent.
 *
 * A taken slot (409) is shown as the server words it and the slots are
 * reloaded, so the next choice is made against fresh availability.
 */
export default function BookAppointmentDrawer({
  open,
  onClose,
  onBooked,
}: {
  open: boolean;
  onClose: () => void;
  onBooked: () => void;
}) {
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [hospitalId, setHospitalId] = useState('');
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(dayValue(new Date()));
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [fee, setFee] = useState<number | null>(null);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => nextDays(14), []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoadingHospitals(true);
    api.get('/hospitals')
      .then((res) => {
        if (!alive) return;
        const list = unwrapList<Record<string, unknown>>(res.data).map((h) => ({
          id: String(h.id),
          name: String(h.name ?? 'Hospital'),
          address: h.address ? String(h.address) : undefined,
        }));
        setHospitals(list);
      })
      .catch(() => { if (alive) setHospitals([]); })
      .finally(() => { if (alive) setLoadingHospitals(false); });
    return () => { alive = false; };
  }, [open]);

  const loadSlots = useCallback((docId: string, day: string) => {
    if (!docId || !day) { setSlots([]); return; }
    setLoadingSlots(true);
    api.get(`/doctors/${docId}/slots`, { params: { date: day } })
      .then((res) => setSlots(Array.isArray(res.data?.slots) ? res.data.slots : []))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, []);

  useEffect(() => {
    setSlot('');
    loadSlots(doctorId, date);
  }, [doctorId, date, loadSlots]);

  function reset() {
    setHospitalId('');
    setDoctors([]);
    setDoctorId('');
    setDate(dayValue(new Date()));
    setSlots([]);
    setSlot('');
    setReason('');
    setFee(null);
    setError(null);
  }

  function close() {
    if (saving) return;
    reset();
    onClose();
  }

  function chooseHospital(id: string) {
    setHospitalId(id);
    setDoctorId('');
    setDoctors([]);
    setFee(null);
    setError(null);
    if (!id) return;
    setLoadingDoctors(true);
    api.get(`/hospitals/${id}/doctors`)
      .then((res) => {
        const list = unwrapList<Record<string, unknown>>(res.data).map((d) => ({
          id: String(d.id),
          name: `Dr. ${String(d.firstName ?? '')} ${String(d.lastName ?? '')}`.trim(),
          specialization: String(d.specialization ?? ''),
        }));
        setDoctors(list);
      })
      .catch(() => setDoctors([]))
      .finally(() => setLoadingDoctors(false));
    api.get(`/hospitals/${id}/consultation-fee`)
      .then((res) => {
        const raw = res.data?.consultationFee ?? res.data?.data?.consultationFee ?? res.data?.fee;
        const n = Number(raw);
        setFee(Number.isFinite(n) && n > 0 ? n : null);
      })
      .catch(() => setFee(null));
  }

  const visibleSlots = useMemo(() => openSlots(date, slots), [date, slots]);

  async function submit() {
    const problem = validatePatientBooking({ doctorId, date, slot, reason });
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError(null);
    try {
      await api.post('/appointments/book', buildPatientBookingPayload({ doctorId, date, slot, reason }));
      notifySuccess('Appointment booked');
      reset();
      onBooked();
      onClose();
    } catch (err) {
      setError(errorText(err));
      if (errorStatus(err) === 409) loadSlots(doctorId, date);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Book an appointment"
      subtitle="Pick a hospital, a doctor, then one of their open slots."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>Cancel</Button>
          <Button
            className="flex-1"
            onClick={submit}
            loading={saving}
            disabled={saving || !hospitalId || !doctorId || !date || !slot || !reason.trim()}
          >
            {saving ? 'Booking...' : 'Book appointment'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field id="pa-hospital" label="Hospital">
          <select
            className={inputClasses}
            value={hospitalId}
            onChange={(e) => chooseHospital(e.target.value)}
            disabled={loadingHospitals}
          >
            <option value="">{loadingHospitals ? 'Loading hospitals...' : 'Choose a hospital'}</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>{h.name}{h.address ? ` - ${h.address}` : ''}</option>
            ))}
          </select>
        </Field>

        <Field
          id="pa-doctor"
          label="Doctor"
          hint={!hospitalId ? 'Choose a hospital first.' : undefined}
        >
          <select
            className={inputClasses}
            value={doctorId}
            onChange={(e) => { setDoctorId(e.target.value); setError(null); }}
            disabled={!hospitalId || loadingDoctors}
          >
            <option value="">
              {!hospitalId ? 'Choose a hospital first' : loadingDoctors ? 'Loading doctors...' : doctors.length === 0 ? 'No doctors listed here yet' : 'Choose a doctor'}
            </option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.name}{d.specialization ? ` - ${d.specialization}` : ''}</option>
            ))}
          </select>
        </Field>

        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted">Day</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Choose a day">
            {days.map((d) => {
              const active = date === d.value;
              return (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => { setDate(d.value); setError(null); }}
                  className={`flex min-h-11 min-w-[58px] shrink-0 flex-col items-center justify-center rounded-control border px-2 py-1 tabular-nums transition-colors ${
                    active ? 'border-transparent bg-action text-white' : 'border-rule bg-tile text-muted hover:border-rule-strong hover:text-ink'
                  }`}
                >
                  <span className="text-[10px] uppercase tracking-wide">{d.weekday}</span>
                  <span className="text-sm font-semibold">{d.day}</span>
                  <span className="text-[10px]">{d.month}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted">Open times (30 min)</p>
          {!doctorId ? (
            <p className="text-[11px] text-muted">Choose a doctor to see their open times.</p>
          ) : loadingSlots ? (
            <p className="text-[11px] text-muted">Loading times...</p>
          ) : visibleSlots.length === 0 ? (
            <p className="text-[11px] text-muted">No open times that day. Try another day.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {visibleSlots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setSlot(s); setError(null); }}
                  aria-pressed={slot === s}
                  className={`min-h-11 rounded-full border px-3 text-xs tabular-nums transition-colors sm:min-h-9 ${
                    slot === s ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <Field id="pa-reason" label="Reason for the visit" error={error ?? undefined}>
          <Textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            placeholder="e.g. Follow-up on blood pressure"
          />
        </Field>

        {fee !== null && (
          <p className="rounded-control border border-rule bg-canvas px-3 py-2 text-[11px] text-muted">
            Consultation fee: <span className="font-semibold text-ink tabular-nums">{fee.toLocaleString('en-US')} RWF</span> {'\u00b7'} paid in cash at the hospital.
          </p>
        )}
      </div>
    </Drawer>
  );
}
