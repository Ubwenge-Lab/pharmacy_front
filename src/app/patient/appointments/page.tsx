'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import BookAppointmentDrawer from '@/components/patient/BookAppointmentDrawer';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, EmptyState, Panel, PanelHeader, SkeletonRows, Tag, type TagTone } from '@/components/ui';
import JoinVideoButton from '@/components/patient/JoinVideoButton';
import { CalendarDaysIcon, VideoCameraIcon } from '@heroicons/react/24/outline';
import {
  appointmentStatusLabel,
  appointmentStatusTone,
  canCancel,
  doctorDisplayName,
  formatAppointmentWhen,
  splitAppointments,
  unwrapList,
  type PatientAppointment,
} from '@/lib/patientAppointments';

function tagTone(status: string): { tone: TagTone; className?: string } {
  switch (appointmentStatusTone(status)) {
    case 'action': return { tone: 'action' };
    case 'amber': return { tone: 'neutral', className: 'border-amber/30 text-amber' };
    case 'clay': return { tone: 'alert' };
    default: return { tone: 'neutral' };
  }
}

function AppointmentMeta({ item }: { item: PatientAppointment }) {
  const { t, i18n } = useTranslation();
  const when = formatAppointmentWhen(item, i18n.language);
  const tag = tagTone(item.status);
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{when.weekday}</p>
      <p className="mt-0.5 font-display text-[20px] leading-tight tracking-[-0.01em] text-ink tabular-nums">{when.time}</p>
      <p className="text-[14px] text-muted tabular-nums">{when.day}</p>
      <p className="text-[12px] text-muted">{t('time.kigali', 'Kigali time')}</p>
      <div className="mt-2"><Tag tone={tag.tone} className={tag.className}>{appointmentStatusLabel(item.status)}</Tag></div>
      {item.type === 'ONLINE' && (
        <div className="mt-1.5">
          <Tag tone="positive" className="gap-1 whitespace-nowrap px-2 text-[12px]">
            <VideoCameraIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t('booking.videoVisit', 'Video visit')}
          </Tag>
        </div>
      )}
    </div>
  );
}

/**
 * The patient's appointments: what is coming up, what is behind, and the way
 * to book a new visit. The booking drawer works against the same public
 * endpoints the mobile app uses (GET /hospitals, /hospitals/:id/doctors,
 * /doctors/:id/slots, POST /appointments/book).
 */
export default function PatientAppointmentsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language ?? 'en';
  const [list, setList] = useState<PatientAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bookOpen, setBookOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<PatientAppointment | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/appointments');
      setList(unwrapList<PatientAppointment>(res.data));
      setLoadError(null);
    } catch {
      if (!silent) setLoadError(t('ptAppointments.yourAppointmentsCouldNotBe', 'Your appointments could not be loaded.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const { upcoming, earlier } = useMemo(() => splitAppointments(list), [list]);

  async function cancelAppointment() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.patch(`/appointments/${cancelTarget.id}/cancel`);
      notifySuccess(t('ptAppointments.appointmentCancelled', 'Appointment cancelled'));
      setCancelTarget(null);
      await load(true);
    } catch (err) {
      notifyError(err, t('ptAppointments.theAppointmentCouldNotBe', 'The appointment could not be cancelled.'));
    } finally {
      setCancelling(false);
    }
  }

  const nextVisit = upcoming[0] ? formatAppointmentWhen(upcoming[0], lang) : null;

  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        eyebrow={t('ptAppointments.patientVisits', 'Patient · visits')}
        title={t('ptAppointments.appointments', 'Appointments')}
        lede={t('ptAppointments.bookAHospitalVisitSee', 'Book a hospital visit, see the doctor\'s open times before you confirm, and keep track of what is next.')}
        facts={[
          { label: t('ptAppointments.upcoming', 'Upcoming'), value: String(upcoming.length) },
          { label: t('ptAppointments.earlier', 'Earlier'), value: String(earlier.length) },
          { label: t('ptAppointments.nextVisit', 'Next visit ({{zone}})', { zone: t('time.kigali', 'Kigali time') }), value: nextVisit ? `${nextVisit.day} · ${nextVisit.time}` : t('ptAppointments.noneBooked', 'None booked') },
        ]}
        actions={
          <Button onClick={() => setBookOpen(true)}>
            <CalendarDaysIcon className="h-4 w-4" aria-hidden="true" />
            {t('ptAppointments.bookAnAppointment', 'Book an appointment')}
          </Button>
        }
      />

      {loading ? (
        <SkeletonRows rows={3} />
      ) : loadError ? (
        <Panel>
          <EmptyState
            title={t('ptAppointments.appointmentsDidNotLoad', 'Appointments did not load')}
            description={loadError}
            action={<Button variant="secondary" onClick={() => void load()}>{t('ptAppointments.tryAgain', 'Try again')}</Button>}
          />
        </Panel>
      ) : list.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<CalendarDaysIcon className="h-7 w-7" />}
            title={t('ptAppointments.noAppointmentsYet', 'No appointments yet')}
            description={t('ptAppointments.bookAVisitAtA', 'Book a visit at a hospital near you. You choose the hospital, the doctor and one of their open times, and you see the consultation fee before you confirm.')}
            action={<Button onClick={() => setBookOpen(true)}>{t('ptAppointments.bookAnAppointment', 'Book an appointment')}</Button>}
          />
        </Panel>
      ) : (
        <>
          <Panel>
            <PanelHeader title={t('ptAppointments.upcoming', 'Upcoming')} />
            {upcoming.length === 0 ? (
              <div className="px-4 py-5 text-[14px] text-muted">
                {t('ptAppointments.nothingBookedYet', 'Nothing booked yet.')}{' '}
                <button type="button" className="font-semibold text-action underline-offset-2 hover:underline" onClick={() => setBookOpen(true)}>
                  {t('ptAppointments.bookAnAppointment', 'Book an appointment')}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-rule">
                {upcoming.map((a) => (
                  <li key={a.id} className="grid grid-cols-[104px_minmax(0,1fr)_auto] items-start gap-4 px-4 py-4">
                    <AppointmentMeta item={a} />
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink">{doctorDisplayName(a)}</p>
                      {a.doctor?.specialization && <p className="text-[14px] text-muted">{a.doctor.specialization}</p>}
                      <p className="mt-1 text-[14px] text-muted">{a.hospital?.name ?? 'Hospital'}{a.hospital?.address ? ` · ${a.hospital.address}` : ''}</p>
                      {a.reason && <p className="mt-1.5 max-w-[60ch] text-[14px] text-ink">{a.reason}</p>}
                      {a.type === 'ONLINE' && <JoinVideoButton appointmentId={a.id} date={a.date} startsAt={a.startsAt} telemedicine={a.telemedicine} />}
                    </div>
                    {canCancel(a) && (
                      <Button variant="quiet" size="sm" onClick={() => setCancelTarget(a)}>{t('ptAppointments.cancel', 'Cancel')}</Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {earlier.length > 0 && (
            <Panel>
              <PanelHeader title={t('ptAppointments.earlier', 'Earlier')} />
              <ul className="divide-y divide-rule">
                {earlier.map((a) => (
                  <li key={a.id} className="grid grid-cols-[104px_minmax(0,1fr)] items-start gap-4 px-4 py-4">
                    <AppointmentMeta item={a} />
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink">{doctorDisplayName(a)}</p>
                      {a.doctor?.specialization && <p className="text-[14px] text-muted">{a.doctor.specialization}</p>}
                      <p className="mt-1 text-[14px] text-muted">{a.hospital?.name ?? 'Hospital'}</p>
                      {a.reason && <p className="mt-1.5 max-w-[60ch] text-[14px] text-muted">{a.reason}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <p className="pt-1 text-center font-mono text-[12px] text-muted">
            {t('ptAppointments.endOfAppointments', 'End of appointments ·')} {list.length} of {list.length}
          </p>
        </>
      )}

      <BookAppointmentDrawer
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        onBooked={() => void load(true)}
      />

      <Dialog
        open={cancelTarget !== null}
        onClose={() => { if (!cancelling) setCancelTarget(null); }}
        title={t('ptAppointments.cancelThisAppointment', 'Cancel this appointment?')}
        description={cancelTarget ? t('ptAppointments.cancelDescription', '{{doctor}} · {{day}} at {{time}} ({{zone}}). The time is released for someone else and cannot be restored.', { doctor: doctorDisplayName(cancelTarget), day: formatAppointmentWhen(cancelTarget, lang).day, time: formatAppointmentWhen(cancelTarget, lang).time, zone: t('time.kigali', 'Kigali time') }) : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCancelTarget(null)} disabled={cancelling}>{t('ptAppointments.keepIt', 'Keep it')}</Button>
            <Button variant="danger" onClick={() => void cancelAppointment()} loading={cancelling} disabled={cancelling}>
              {cancelling ? 'Cancelling...' : t('ptAppointments.cancelAppointment', 'Cancel appointment')}
            </Button>
          </div>
        }
      />
    </div>
  );
}
