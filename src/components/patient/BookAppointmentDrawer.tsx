'use client';

import { tr } from '@/lib/tr';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { kigaliDayKey, slotsUtcOffset } from '@/lib/time';
import api from '@/lib/api';
import { VideoCameraIcon, UserIcon } from '@heroicons/react/24/outline';
import { notifySuccess } from '@/lib/notify';
import { Drawer, Field, Button, Textarea, Progress, Skeleton, SuccessCheck, inputClasses } from '@/components/ui';
import {
  bookedWhen,
  bookingStep,
  buildPatientBookingPayload,
  nextDays,
  openSlots,
  validatePatientBooking,
  unwrapList,
  type VisitType,
} from '@/lib/patientAppointments';

interface HospitalOption { id: string; name: string; address?: string }
interface DoctorOption { id: string; name: string; specialization: string }

function errorText(err: unknown): string {
  const data = (err as { response?: { data?: { message?: unknown } } })?.response?.data;
  const message = data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  return tr('ptBookAppointmentDrawer.theAppointmentCouldNotBe', 'The appointment could not be booked. Try another time.');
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
  const { t, i18n } = useTranslation();
  const lang = i18n?.language ?? 'en';
  const [visitType, setVisitType] = useState<VisitType>('IN_PERSON');
  const [booked, setBooked] = useState<{ doctor: string; hospital: string; when: string; type: VisitType } | null>(null);
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [hospitalId, setHospitalId] = useState('');
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(kigaliDayKey());
  const [slots, setSlots] = useState<string[]>([]);
  const [utcOffset, setUtcOffset] = useState<string | undefined>(undefined);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [fee, setFee] = useState<number | null>(null);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => nextDays(14, new Date(), lang), [lang]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoadingHospitals(true);
    api.get('/hospitals')
      .then((res) => {
        if (!alive) return;
        const list = unwrapList<Record<string, unknown>>(res.data).map((h) => ({
          id: String(h.id),
          name: String(h.name ?? t('ptBookAppointmentDrawer.hospital', 'Hospital')),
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
      .then((res) => { setSlots(Array.isArray(res.data?.slots) ? res.data.slots : []); setUtcOffset(slotsUtcOffset(res.data)); })
      .catch(() => { setSlots([]); setUtcOffset(undefined); })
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
    setDate(kigaliDayKey());
    setSlots([]);
    setSlot('');
    setReason('');
    setFee(null);
    setError(null);
    setBooked(null);
    setVisitType('IN_PERSON');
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
      await api.post('/appointments/book', buildPatientBookingPayload({ doctorId, date, slot, reason, type: visitType, utcOffset }));
      notifySuccess(t('ptBookAppointmentDrawer.appointmentBooked', 'Appointment booked'));
      // Keep the drawer open on a quiet confirmation; the list behind it refreshes now.
      setBooked({
        doctor: doctors.find((d) => d.id === doctorId)?.name ?? '',
        hospital: hospitals.find((h) => h.id === hospitalId)?.name ?? '',
        when: `${bookedWhen(date, slot, lang)} (${t('time.kigali', 'Kigali time')})`,
        type: visitType,
      });
      onBooked();
    } catch (err) {
      setError(errorText(err));
      if (errorStatus(err) === 409) loadSlots(doctorId, date);
    } finally {
      setSaving(false);
    }
  }

  const step = bookingStep({ hospitalId, doctorId, slot, reason });
  const stepNames = [t('booking.stepHospital', 'Hospital'), t('booking.stepDoctor', 'Doctor'), t('booking.stepTime', 'Time'), t('booking.stepReason', 'Reason')];

  if (booked) {
    return (
      <Drawer
        open={open}
        onClose={close}
        title={t('booking.bookedTitle', 'Appointment booked')}
        footer={<Button className="w-full" onClick={close}>{t('booking.done', 'Done')}</Button>}
      >
        <div role="status" className="flex flex-col items-center px-2 py-10 text-center">
          <SuccessCheck size={56} />
          <h3 className="mt-4 font-display text-[22px] leading-tight text-ink">{t('booking.bookedHeadline', 'You are booked in')}</h3>
          <p className="mt-2 text-[15px] font-semibold text-ink">{booked.doctor}</p>
          <p className="text-[14px] tabular-nums text-muted">{booked.when}</p>
          {booked.hospital && <p className="text-[14px] text-muted">{booked.hospital}</p>}
          {booked.type === 'ONLINE' ? (
            <>
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-rule bg-wash px-3 py-1 text-[12px] font-semibold text-action-press">
                <VideoCameraIcon className="h-4 w-4" aria-hidden="true" />
                {t('booking.videoVisit', 'Video visit')}
              </p>
              <p className="mt-4 max-w-[34ch] rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] text-muted">
                {t('booking.onlineNote', 'You will join from Appointments when the room opens, about 15 minutes before.')}
              </p>
            </>
          ) : (
            <p className="mt-4 max-w-[34ch] rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] text-muted">
              {t('booking.cashNote', 'Consultation fees are paid in cash at the hospital.')}
            </p>
          )}
        </div>
      </Drawer>
    );
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title={t('ptBookAppointmentDrawer.bookAnAppointment', 'Book an appointment')}
      subtitle={t('ptBookAppointmentDrawer.pickAHospitalADoctor', 'Pick a hospital, a doctor, then one of their open slots.')}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>{t('ptBookAppointmentDrawer.cancel', 'Cancel')}</Button>
          <Button
            className="flex-1"
            onClick={submit}
            loading={saving}
            disabled={saving || !hospitalId || !doctorId || !date || !slot || !reason.trim()}
          >
            {saving ? 'Booking...' : t('ptBookAppointmentDrawer.bookAppointment', 'Book appointment')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-[14px]">
            <p className="font-semibold text-ink" aria-live="polite">
              {step === 5
                ? t('booking.ready', 'Ready to book')
                : t('booking.stepOf', { defaultValue: 'Step {{n}} of {{total}}: {{name}}', n: step, total: 4, name: stepNames[step - 1] })}
            </p>
          </div>
          <Progress value={Math.min(step - 1, 4)} max={4} label={t('booking.progress', 'Booking progress')} />
        </div>

        <fieldset>
          <legend className="mb-1.5 text-[14px] font-semibold text-ink">{t('booking.visitType', 'Type of visit')}</legend>
          <div className="grid grid-cols-2 gap-1.5 rounded-control border border-rule bg-canvas p-1">
            {([
              { value: 'IN_PERSON' as const, label: t('booking.inPerson', 'In person'), Icon: UserIcon },
              { value: 'ONLINE' as const, label: t('booking.videoVisit', 'Video visit'), Icon: VideoCameraIcon },
            ]).map(({ value, label, Icon }) => (
              <label key={value} className="relative">
                <input
                  type="radio"
                  name="pa-visit-type"
                  value={value}
                  checked={visitType === value}
                  onChange={() => { setVisitType(value); setError(null); }}
                  className="peer sr-only"
                />
                <span className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-3 text-[14px] font-semibold text-muted transition-colors peer-checked:bg-action peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action motion-reduce:transition-none">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field id="pa-hospital" label={t('ptBookAppointmentDrawer.hospital', 'Hospital')}>
          <select
            className={inputClasses}
            value={hospitalId}
            onChange={(e) => chooseHospital(e.target.value)}
            disabled={loadingHospitals}
          >
            <option value="">{loadingHospitals ? t('ptBookAppointmentDrawer.loadingHospitals', 'Loading hospitals...') : t('ptBookAppointmentDrawer.chooseAHospital', 'Choose a hospital')}</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>{h.name}{h.address ? ` - ${h.address}` : ''}</option>
            ))}
          </select>
        </Field>

        <Field
          id="pa-doctor"
          label={t('ptBookAppointmentDrawer.doctor', 'Doctor')}
          hint={!hospitalId ? t('ptBookAppointmentDrawer.chooseAHospitalFirst', 'Choose a hospital first.') : undefined}
        >
          <select
            className={inputClasses}
            value={doctorId}
            onChange={(e) => { setDoctorId(e.target.value); setError(null); }}
            disabled={!hospitalId || loadingDoctors}
          >
            <option value="">
              {!hospitalId ? t('ptBookAppointmentDrawer.chooseAHospitalFirst2', 'Choose a hospital first') : loadingDoctors ? t('ptBookAppointmentDrawer.loadingDoctors', 'Loading doctors...') : doctors.length === 0 ? t('ptBookAppointmentDrawer.noDoctorsListedHereYet', 'No doctors listed here yet') : t('ptBookAppointmentDrawer.chooseADoctor', 'Choose a doctor')}
            </option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.name}{d.specialization ? ` - ${d.specialization}` : ''}</option>
            ))}
          </select>
        </Field>

        <div>
          <p className="mb-1.5 text-[14px] font-semibold text-ink">{t('ptBookAppointmentDrawer.day', 'Day')}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={t('ptBookAppointmentDrawer.chooseADay', 'Choose a day')}>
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
                  <span className="text-[12px] uppercase tracking-wide">{d.weekday}</span>
                  <span className="text-sm font-semibold">{d.day}</span>
                  <span className="text-[12px]">{d.month}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[14px] font-semibold text-ink">{t('ptBookAppointmentDrawer.openTimes30Min', 'Open times (30 min)')} <span className="font-normal text-muted">{'\u00b7'} {t('time.kigali', 'Kigali time')}</span></p>
          {!doctorId ? (
            <p className="text-[14px] text-muted">{t('ptBookAppointmentDrawer.chooseADoctorToSee', 'Choose a doctor to see their open times.')}</p>
          ) : loadingSlots ? (
            <div role="status" aria-label={t('ptBookAppointmentDrawer.loadingTimes', 'Loading times')} className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-11 rounded-full sm:h-9" />)}
            </div>
          ) : visibleSlots.length === 0 ? (
            <p className="text-[14px] text-muted">{t('ptBookAppointmentDrawer.noOpenTimesThatDay', 'No open times that day. Try another day.')}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {visibleSlots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setSlot(s); setError(null); }}
                  aria-pressed={slot === s}
                  className={`min-h-11 rounded-full border px-3 text-[14px] tabular-nums transition-colors sm:min-h-9 ${
                    slot === s ? 'border-brass bg-wash font-semibold text-action-press' : 'border-rule text-muted hover:border-rule-strong hover:text-ink'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <Field id="pa-reason" label={t('ptBookAppointmentDrawer.reasonForTheVisit', 'Reason for the visit')} error={error ?? undefined}>
          <Textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            placeholder={t('ptBookAppointmentDrawer.eGFollowUpOn', 'e.g. Follow-up on blood pressure')}
          />
        </Field>

        {slot && doctorId && (
          <div className="rounded-control border border-rule bg-canvas px-3 py-2 text-[14px]" aria-live="polite">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('booking.summaryTitle', 'Your visit')}</p>
            <p className="mt-0.5 font-semibold text-ink">
              {visitType === 'ONLINE' ? t('booking.videoVisit', 'Video visit') : t('booking.inPerson', 'In person')}
              <span className="font-normal text-muted"> {'\u00b7'} {bookedWhen(date, slot, lang)} ({t('time.kigali', 'Kigali time')})</span>
            </p>
            <p className="text-muted">{doctors.find((d) => d.id === doctorId)?.name} {'\u00b7'} {hospitals.find((h) => h.id === hospitalId)?.name}</p>
            {visitType === 'ONLINE' && <p className="mt-1 text-muted">{t('booking.onlineNote', 'You will join from Appointments when the room opens, about 15 minutes before.')}</p>}
          </div>
        )}

        {fee !== null && (
          <p className="rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] text-muted">
            {t('ptBookAppointmentDrawer.consultationFee', 'Consultation fee:')} <span className="font-semibold text-ink tabular-nums">{fee.toLocaleString('en-US')} RWF</span>
            {visitType === 'IN_PERSON' && <> {'\u00b7'} {t('ptBookAppointmentDrawer.paidInCashAtThe', 'paid in cash at the hospital.')}</>}
          </p>
        )}
      </div>
    </Drawer>
  );
}
