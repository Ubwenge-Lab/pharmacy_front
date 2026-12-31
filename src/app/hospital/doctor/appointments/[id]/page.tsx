'use client';

import { useKigaliTime } from '@/hooks/useKigaliTime';
import { appointmentInstant } from '@/lib/time';
import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeftIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface BackendAppointment {
  id: string;
  date: string;
  scheduledAt?: string;
  status: string;
  type?: string;
  reason?: string;
  diagnosisSummary?: string;
  doctorRecommendations?: string;
  patientId: string;
  hospitalId: string;
  patient: { firstName: string; lastName: string; phone?: string };
  hospital: { id: string; name: string; address?: string };
}

const STATUS_COLOR: Record<string, { bg: string; color: string }> = {
  PENDING:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  SCHEDULED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-alert)' },
  CONFIRMED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  ARRIVED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  IN_TRIAGE:  { bg: 'var(--color-accent-wash)', color: 'var(--color-alert)' },
  READY_FOR_DOCTOR: { bg: 'var(--color-accent-wash)', color: 'var(--color-alert)' },
  COMPLETED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  CANCELLED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-alert)' },
  NO_SHOW:  { bg: 'var(--color-canvas)', color: 'var(--color-muted)' },
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
  <div className="flex justify-between py-3 border-b border-rule last:border-0">
  <span className="text-sm text-muted">{label}</span>
  <span className="text-sm font-semibold text-ink text-right max-w-[60%]">{value}</span>
  </div>
  );
}

export default function AppointmentDetailPage() {
  const { t }  = useTranslation();
  const kt = useKigaliTime();
  const params = useParams<{ id: string }>();

  const [appointment, setAppointment] = useState<BackendAppointment | null>(null);
  const [loading, setLoading]  = useState(true);
  const [error, setError]  = useState<string | null>(null);

  const fetchAppointment = useCallback(async () => {
  if (!params.id) return;
  setLoading(true);
  setError(null);
  try {
  const res = await api.get<BackendAppointment>(`/appointments/${params.id}`);
  setAppointment(res.data);
  } catch (err: any) {
  setError(err?.response?.data?.message ?? err?.message ?? t('hosB.appointmentNotFound', 'Appointment not found.'));
  } finally {
  setLoading(false);
  }
  }, [params.id]);

  useEffect(() => { fetchAppointment(); }, [fetchAppointment]);

  const patientFullName = appointment
  ? `${appointment.patient?.firstName ?? ''} ${appointment.patient?.lastName ?? ''}`.trim()
  : '—';

  const aptAt = appointment ? appointmentInstant(appointment as { date?: string; scheduledAt?: string; startsAt?: string }) : null;
  const formatted = aptAt
    ? `${kt.date(aptAt, { weekday: 'long' })}, ${kt.time(aptAt)} (${kt.label})`
    : '—';

  const statusStyle = appointment ? (STATUS_COLOR[appointment.status] ?? { bg: 'var(--color-canvas)', color: 'var(--color-muted)' }) : null;

  return (
  <div className="mx-auto max-w-xl space-y-3">
  <Link href="/hospital/doctor/appointments" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-muted transition-colors hover:text-ink">
  <ArrowLeftIcon className="w-4 h-4" />
  {t('hospital.backToAppointments', 'Back to Appointments')}
  </Link>

  {/* Loading skeleton */}
  {loading && (
  <div className="bg-tile rounded-tile border border-rule p-6 shadow-sm space-y-4 animate-pulse">
  <div className="h-4 w-48 bg-rule rounded" />
  <div className="h-7 w-64 bg-rule rounded" />
  <div className="h-3 w-32 bg-rule rounded" />
  <div className="border-t border-rule pt-4 space-y-4">
  {Array.from({ length: 5 }).map((_, i) => (
  <div key={i} className="flex justify-between">
  <div className="h-3 w-24 bg-rule rounded" />
  <div className="h-3 w-32 bg-rule rounded" />
  </div>
  ))}
  </div>
  </div>
  )}

  {/* Error state */}
  {error && !loading && (
  <div className="bg-accent-wash border border-accent/30 rounded-tile p-6 flex flex-col items-center gap-3 text-center">
  <p className="text-sm text-alert">{error}</p>
  <button onClick={fetchAppointment} className="flex items-center gap-1.5 text-xs font-semibold text-alert hover:text-alert">
  <ArrowPathIcon className="w-4 h-4" /> {t('common.retry', 'Retry')}
  </button>
  </div>
  )}

  {/* Appointment detail */}
  {!loading && !error && appointment && (
  <div className="space-y-3 rounded-tile border border-rule bg-tile p-4">
  <div>
  <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
  {t('hospital.detailCardHeader', 'Appointment profile')}
  </p>
  <h1 className="mt-1 font-display text-[26px] leading-[1.15] tracking-[-0.022em] text-ink">{t('hospital.appointmentDetailsTitle', 'Appointment details')}</h1>
  <p className="mt-0.5 text-[12px] text-muted">{t('hospital.idRef', 'ID')}: {params.id}</p>
  </div>

  <div className="border-t border-rule pt-4">
  <DetailRow label={t('hospital.lblPatientName', 'Patient')}  value={patientFullName} />
  <DetailRow label={t('hospital.thTime', 'Date & Time')}  value={formatted} />
  <DetailRow label={t('hospital.thType', 'Type')}  value={appointment.type ?? t('hospital.inPerson', 'In-Person')} />
  <DetailRow label={t('hospital.thNotes', 'Reason')}  value={appointment.reason ?? '—'} />
  {appointment.diagnosisSummary && (
  <DetailRow label={t('hospital.diagnosisSummary', 'Diagnosis')}  value={appointment.diagnosisSummary} />
  )}
  {appointment.doctorRecommendations && (
  <DetailRow label={t('hospital.doctorRecommendations', 'Recommendations')} value={appointment.doctorRecommendations} />
  )}
  {appointment.patient?.phone && (
  <DetailRow label={t('common.phone', 'Phone')}  value={appointment.patient.phone} />
  )}
  <DetailRow label={t('hospital.hospitalLabel', 'Hospital')}  value={appointment.hospital?.name ?? '—'} />
  <div className="flex justify-between pt-3">
  <span className="text-sm text-muted">{t('hospital.lblStatus', 'Status')}</span>
  {statusStyle && (
  <span className="px-3 py-1 rounded-full text-xs font-semibold" style={{ background: statusStyle.bg, color: statusStyle.color }}>
  {appointment.status.replaceAll('_', ' ')}
  </span>
  )}
  </div>
  </div>
  {!['COMPLETED', 'CANCELLED'].includes(appointment.status) && (
  <Link
  href={`/hospital/consultation/${params.id}`}
  className="inline-flex min-h-10 w-full items-center justify-center rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press"
  >
  {t('hosB.openConsultationRoomAndComplete', 'Open consultation room and complete')}
  </Link>
  )}
  </div>
  )}

  {/* Not found */}
  {!loading && !error && !appointment && (
  <div className="bg-tile rounded-tile border border-rule p-10 text-center text-[14px] text-muted">
  {t('hospital.appointmentNotFound', 'Appointment not found.')}
  </div>
  )}
  </div>
  );
}
