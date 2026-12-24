'use client';

import React, { useCallback, useEffect, useRef, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { ArrowLeft, ShieldAlert, VideoOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PreJoinCheck from '@/components/consultation/PreJoinCheck';
import { Skeleton, SuccessCheck, StickyActions } from '@/components/ui';
import { formatElapsed } from '@/lib/mediaCheck';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency } from '@/lib/currency';
import {
  CONSULT_LIMITS,
  buildConsultPayload,
  summarizeConsult,
  validateConsult,
  type ConsultErrors,
  type ConsultForm,
  type ConsultResponse,
  type ConsultSummary,
} from '@/lib/consultation';

interface TriageVitals {
  bloodPressure?: string;
  temperature?: number;
  weight?: number;
  heartRate?: number;
  oxygenSaturation?: number;
  nurseNotes?: string;
}

interface RoomConfig {
  roomName: string;
  domain: string;
  jitsiUrl: string;
  appointmentId: string;
  doctorName: string;
  patientName: string;
  appointmentType: string;
  triageVitals?: TriageVitals;
  reason?: string;
}

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

const EMPTY_FORM: ConsultForm = { diagnosis: '', findings: '', notes: '' };

const fieldCls =
  'w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/30';
const labelCls = 'mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';

export default function TelemedicineRoomPage({ params }: PageProps) {
  const router = useRouter();
  const { user } = useAuth();
  const resolvedParams = params instanceof Promise ? use(params) : params;
  const appointmentId = resolvedParams.id;
  const isDoctor = user?.role === 'DOCTOR';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<RoomConfig | null>(null);
  const [isJoined, setIsJoined] = useState(false);
  const { t } = useTranslation();
  // The video room only opens after the person has passed the device check screen.
  const [entered, setEntered] = useState(false);
  const [others, setOthers] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  const [form, setForm] = useState<ConsultForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<ConsultErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<ConsultSummary | null>(null);

  const jitsiContainerRef = useRef<HTMLDivElement>(null);
  const jitsiApiRef = useRef<{ dispose: () => void; addEventListener: (name: string, fn: () => void) => void } | null>(null);

  // Room configuration. The shared client sends the signed-in user's token so the server can scope it.
  useEffect(() => {
    if (!appointmentId) return;
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const response = await api.get<RoomConfig>(`/appointments/${appointmentId}/telemedicine-room`);
        if (!alive) return;
        setConfig(response.data);
        setError(null);
      } catch (err: unknown) {
        if (alive) setError(getErrorMessage(err) || 'Failed to load the consultation room.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [appointmentId]);

  // Join/leave telemetry is logged for the real signed-in participant only.
  const logSession = useCallback(
    async (action: 'JOIN' | 'LEAVE') => {
      if (!user?.id) return;
      try {
        await api.post(`/appointments/${appointmentId}/consultation-session`, {
          userId: user.id,
          role: user.role === 'PATIENT' ? 'PATIENT' : 'DOCTOR',
          action,
        });
      } catch (err) {
        console.error('Failed to log consultation session event', err);
      }
    },
    [appointmentId, user],
  );

  useEffect(() => {
    if (!config || !appointmentId || !entered) return;

    const script = document.createElement('script');
    script.src = 'https://meet.jit.si/external_api.js';
    script.async = true;
    script.onload = () => {
      if (!jitsiContainerRef.current) return;
      try {
        const Api = (window as unknown as { JitsiMeetExternalAPI: new (domain: string, options: object) => NonNullable<typeof jitsiApiRef.current> })
          .JitsiMeetExternalAPI;
        const api = new Api(config.domain || 'meet.jit.si', {
          roomName: config.roomName,
          width: '100%',
          height: '100%',
          parentNode: jitsiContainerRef.current,
          configOverwrite: { startWithAudioMuted: false, startWithVideoMuted: false },
          userInfo: { displayName: isDoctor ? config.doctorName : config.patientName },
        });
        jitsiApiRef.current = api;
        api.addEventListener('videoConferenceJoined', () => {
          setIsJoined(true);
          void logSession('JOIN');
        });
        api.addEventListener('participantJoined', () => setOthers((n) => n + 1));
        api.addEventListener('participantLeft', () => setOthers((n) => Math.max(0, n - 1)));
        api.addEventListener('videoConferenceLeft', () => {
          setIsJoined(false);
          setOthers(0);
          void logSession('LEAVE');
        });
      } catch (e) {
        console.error('Failed to start the video room', e);
      }
    };
    script.onerror = () => setError('The video service could not be loaded. Check your connection.');
    document.body.appendChild(script);

    return () => {
      jitsiApiRef.current?.dispose();
      jitsiApiRef.current = null;
      document.body.removeChild(script);
    };
  }, [config, appointmentId, entered, isDoctor, logSession]);

  // Quiet call clock: counts only while connected.
  useEffect(() => {
    if (!isJoined) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [isJoined]);

  const set = (key: keyof ConsultForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const requestComplete = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateConsult(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error('Fix the highlighted fields first.');
      return;
    }
    setConfirming(true);
  };

  const complete = async () => {
    setSubmitting(true);
    try {
      const response = await api.post<ConsultResponse>(`/appointments/${appointmentId}/consult`, buildConsultPayload(form));
      setSummary(summarizeConsult(response.data));
      setConfirming(false);
      toast.success(response.data?.message || 'Consultation completed and invoice generated.');
    } catch (err: unknown) {
      setConfirming(false);
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-4" role="status" aria-live="polite">
        <div className="w-full max-w-[880px] overflow-hidden rounded-tile border border-rule bg-tile lg:grid lg:grid-cols-[1.15fr_1fr]">
          <Skeleton className="aspect-video w-full rounded-none" />
          <div className="space-y-3 p-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
        <span className="sr-only">Opening the consultation room…</span>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-sm rounded-tile border border-rule bg-tile p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-alert" size={28} aria-hidden />
          <h1 className="font-display text-[19px] text-ink">The room could not be opened</h1>
          <p className="mt-1 text-[14px] text-muted">{error || 'Appointment data is unavailable.'}</p>
          <button
            onClick={() => router.push(isDoctor ? '/hospital/doctor/appointments' : '/')}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press"
          >
            <ArrowLeft size={14} aria-hidden /> Back to appointments
          </button>
        </div>
      </div>
    );
  }

  if (!entered) {
    return (
      <PreJoinCheck
        patientName={config.patientName}
        doctorName={config.doctorName}
        onJoin={() => setEntered(true)}
        onBack={() => router.back()}
      />
    );
  }

  const vitals = config.triageVitals;
  const vitalCells: Array<[string, string]> = vitals
    ? [
        ['Blood pressure', vitals.bloodPressure ? `${vitals.bloodPressure} mmHg` : 'not recorded'],
        ['Temperature', vitals.temperature != null ? `${vitals.temperature} °C` : 'not recorded'],
        ['Pulse', vitals.heartRate != null ? `${vitals.heartRate} bpm` : 'not recorded'],
        ['SpO₂', vitals.oxygenSaturation != null ? `${vitals.oxygenSaturation} %` : 'not recorded'],
        ['Weight', vitals.weight != null ? `${vitals.weight} kg` : 'not recorded'],
      ]
    : [];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas text-ink lg:flex-row">
      <div className="relative flex min-h-[40vh] min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-rule bg-tile px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => router.back()}
              className="grid h-8 w-8 place-items-center rounded-control text-muted hover:bg-canvas hover:text-ink"
              aria-label="Back"
            >
              <ArrowLeft size={16} aria-hidden />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[15px] leading-tight text-ink">Consultation room</h1>
              <p className="truncate text-[12px] text-muted">
                {config.patientName} · {config.appointmentType?.replace(/_/g, ' ').toLowerCase()}
              </p>
            </div>
          </div>
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
              !isJoined ? 'border border-rule text-muted' : others === 0 ? 'bg-amber-wash text-amber' : 'bg-wash text-action-press'
            }`}
          >
            <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${!isJoined ? 'bg-muted' : others === 0 ? 'bg-amber' : 'bg-action'}`} />
            {!isJoined
              ? 'Not connected'
              : others === 0
                ? `Waiting for ${isDoctor ? config.patientName : config.doctorName}`
                : `Connected · ${formatElapsed(elapsed)}`}
          </span>
        </header>

        <div className="relative min-h-0 flex-1 p-3">
          <div ref={jitsiContainerRef} className="relative h-full w-full overflow-hidden rounded-tile border border-rule bg-tile">
            {!isJoined && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-tile p-6 text-center">
                <VideoOff size={28} className="mb-2 text-muted" aria-hidden />
                <p className="text-[14px] font-semibold text-ink">Connecting to the room…</p>
                <p className="mt-1 max-w-xs text-[14px] text-muted">If the browser asks, allow camera and microphone access.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-rule bg-tile lg:w-[380px] lg:border-l lg:border-t-0">
        <div className="border-b border-rule px-4 py-3">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">Consultation file</p>
          <p className="mt-0.5 font-display text-[19px] leading-tight text-ink">{config.patientName}</p>
          <p className="text-[12px] text-muted">Clinician: {config.doctorName}</p>
        </div>

        <div className="space-y-3 border-b border-rule px-4 py-3">
          <div>
            <p className={labelCls}>Reason for consultation</p>
            <p className="text-[14px] leading-relaxed text-ink">{config.reason || 'No reason was recorded.'}</p>
          </div>
          <div>
            <p className={labelCls}>Triage vitals</p>
            {vitals ? (
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {vitalCells.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[12px] text-muted">{label}</dt>
                    <dd className="text-[14px] font-semibold tabular-nums text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-[14px] text-muted">No triage vitals recorded for this visit.</p>
            )}
            {vitals?.nurseNotes && <p className="mt-2 border-l-2 border-rule pl-2 text-[14px] leading-relaxed text-muted">{vitals.nurseNotes}</p>}
          </div>
        </div>

        {isDoctor && !summary && (
          <form onSubmit={requestComplete} className="space-y-3 px-4 py-3" noValidate>
            <div>
              <p className="font-display text-[15px] text-ink">Complete consultation</p>
              <p className="mt-0.5 text-[12px] text-muted">Closing the visit generates the invoice and, for insured patients, the insurance claim.</p>
            </div>

            <div>
              <label htmlFor="diagnosis" className={labelCls}>
                Diagnosis <span className="text-alert">*</span>
              </label>
              <textarea
                id="diagnosis"
                rows={2}
                value={form.diagnosis}
                onChange={(e) => set('diagnosis', e.target.value)}
                aria-invalid={errors.diagnosis ? true : undefined}
                aria-describedby={errors.diagnosis ? 'diagnosis-err' : undefined}
                placeholder="e.g. Acute pharyngitis"
                className={`${fieldCls} resize-none ${errors.diagnosis ? 'border-accent' : ''}`}
                maxLength={CONSULT_LIMITS.text + 50}
              />
              {errors.diagnosis && (
                <p id="diagnosis-err" role="alert" className="mt-1 text-[12px] text-alert">
                  {errors.diagnosis}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="findings" className={labelCls}>
                Findings and recommendations
              </label>
              <textarea
                id="findings"
                rows={3}
                value={form.findings}
                onChange={(e) => set('findings', e.target.value)}
                aria-invalid={errors.findings ? true : undefined}
                placeholder="What you found, and what the patient should do next"
                className={`${fieldCls} resize-none ${errors.findings ? 'border-accent' : ''}`}
              />
              {errors.findings && (
                <p role="alert" className="mt-1 text-[12px] text-alert">
                  {errors.findings}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="notes" className={labelCls}>
                Notes <span className="font-normal normal-case tracking-normal">(optional)</span>
              </label>
              <textarea
                id="notes"
                rows={2}
                value={form.notes}
                onChange={(e) => set('notes', e.target.value)}
                aria-invalid={errors.notes ? true : undefined}
                className={`${fieldCls} resize-none ${errors.notes ? 'border-accent' : ''}`}
              />
              {errors.notes && (
                <p role="alert" className="mt-1 text-[12px] text-alert">
                  {errors.notes}
                </p>
              )}
            </div>

            {confirming ? (
              <div className="rounded-control border border-rule bg-canvas p-3" role="alertdialog" aria-label="Confirm completion">
                <p className="text-[14px] font-semibold text-ink">Complete this consultation?</p>
                <p className="mt-0.5 text-[12px] text-muted">The visit is closed and the invoice is created. This cannot be undone here.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={submitting}
                    className="min-h-11 flex-1 rounded-control border border-rule text-[14px] font-semibold text-muted hover:bg-tile disabled:opacity-50"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={complete}
                    disabled={submitting}
                    className="min-h-11 flex-1 rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press disabled:opacity-50"
                  >
                    {submitting ? 'Completing…' : 'Complete and invoice'}
                  </button>
                </div>
              </div>
            ) : (
              <StickyActions>
                <button type="submit" className="ev-fill min-h-11 w-full rounded-control bg-action text-[14px] font-semibold text-white">
                  Complete consultation
                </button>
              </StickyActions>
            )}
          </form>
        )}

        {summary && (
          <section className="space-y-2 px-4 py-3" aria-live="polite">
            <div className="flex items-center gap-3">
              <SuccessCheck size={36} />
              <div>
                <p className="font-display text-[17px] leading-tight text-ink">Consultation completed</p>
                <p className="text-[12px] text-muted">{config.patientName} · {formatElapsed(elapsed)} on the call</p>
              </div>
            </div>
            <dl className="divide-y divide-rule rounded-control border border-rule text-[14px]">
              {[
                ['Invoice', `#${summary.invoiceRef}`],
                ['Total', formatCurrency(summary.total)],
                ['Insurance', summary.insuranceAmount > 0 ? `${formatCurrency(summary.insuranceAmount)} (${summary.insurancePercent}%)` : 'none'],
                ['Patient owes', formatCurrency(summary.patientOwes)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between px-3 py-1.5">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[14px] leading-relaxed text-muted">{summary.claimLine}</p>
            <button
              onClick={() => router.push('/hospital/doctor/appointments')}
              className="min-h-11 w-full rounded-control border border-rule text-[14px] font-semibold text-action hover:bg-canvas"
            >
              Back to appointments
            </button>
          </section>
        )}
      </aside>
    </div>
  );
}
