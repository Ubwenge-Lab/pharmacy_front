'use client';

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { SuccessCheck, StickyActions } from '@/components/ui';
import { formatElapsed } from '@/lib/mediaCheck';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { formatCurrency } from '@/lib/currency';
import type { RoomConfig } from '@/lib/telemedicine';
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
import { useTranslation } from 'react-i18next';

const EMPTY_FORM: ConsultForm = { diagnosis: '', findings: '', notes: '' };

const fieldCls =
  'w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/30';
const labelCls = 'mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';

type Props = {
  config: RoomConfig;
  appointmentId: string;
  isDoctor: boolean;
  elapsed: number;
  onDone: () => void;
};

/** The doctor's side panel: consultation file (reason, vitals) and Complete consultation. Patients never see it. */
export default function ConsultationFile({ config, appointmentId, isDoctor, elapsed, onDone }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState<ConsultForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<ConsultErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<ConsultSummary | null>(null);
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

  const set = (key: keyof ConsultForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const requestComplete = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateConsult(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error(t('hosA.fixTheHighlightedFieldsFirst', 'Fix the highlighted fields first.'));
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
      toast.success(response.data?.message || t('hosA.consultationCompletedAndInvoiceGenerated', 'Consultation completed and invoice generated.'));
    } catch (err: unknown) {
      setConfirming(false);
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-rule bg-tile lg:w-[380px] lg:border-l lg:border-t-0">
        <div className="border-b border-rule px-4 py-3">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">{t('hosA.consultationFile', 'Consultation file')}</p>
          <p className="mt-0.5 font-display text-[19px] leading-tight text-ink">{config.patientName}</p>
          <p className="text-[12px] text-muted">{t('hosA.clinicianDoctorname', { defaultValue: 'Clinician: {{doctorName}}', doctorName: config.doctorName })}</p>
        </div>

        <div className="space-y-3 border-b border-rule px-4 py-3">
          <div>
            <p className={labelCls}>{t('hosA.reasonForConsultation', 'Reason for consultation')}</p>
            <p className="text-[14px] leading-relaxed text-ink">{config.reason || t('hosA.noReasonWasRecorded', 'No reason was recorded.')}</p>
          </div>
          <div>
            <p className={labelCls}>{t('hosA.triageVitals', 'Triage vitals')}</p>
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
              <p className="text-[14px] text-muted">{t('hosA.noTriageVitalsRecordedFor', 'No triage vitals recorded for this visit.')}</p>
            )}
            {vitals?.nurseNotes && <p className="mt-2 border-l-2 border-rule pl-2 text-[14px] leading-relaxed text-muted">{vitals.nurseNotes}</p>}
          </div>
        </div>

        {isDoctor && !summary && (
          <form onSubmit={requestComplete} className="space-y-3 px-4 py-3" noValidate>
            <div>
              <p className="font-display text-[15px] text-ink">{t('hosA.completeConsultation', 'Complete consultation')}</p>
              <p className="mt-0.5 text-[12px] text-muted">{t('hosA.closingTheVisitGeneratesThe', 'Closing the visit generates the invoice and, for insured patients, the insurance claim.')}</p>
            </div>

            <div>
              <label htmlFor="diagnosis" className={labelCls}>
                {t('hosA.diagnosis', 'Diagnosis')} <span className="text-alert">*</span>
              </label>
              <textarea
                id="diagnosis"
                rows={2}
                value={form.diagnosis}
                onChange={(e) => set('diagnosis', e.target.value)}
                aria-invalid={errors.diagnosis ? true : undefined}
                aria-describedby={errors.diagnosis ? 'diagnosis-err' : undefined}
                placeholder={t('hosA.eGAcutePharyngitis', 'e.g. Acute pharyngitis')}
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
                {t('hosA.findingsAndRecommendations', 'Findings and recommendations')}
              </label>
              <textarea
                id="findings"
                rows={3}
                value={form.findings}
                onChange={(e) => set('findings', e.target.value)}
                aria-invalid={errors.findings ? true : undefined}
                placeholder={t('hosA.whatYouFoundAndWhat', 'What you found, and what the patient should do next')}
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
                {t('hosA.notes', 'Notes')} <span className="font-normal normal-case tracking-normal">{t('hosA.optional', '(optional)')}</span>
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
              <div className="rounded-control border border-rule bg-canvas p-3" role="alertdialog" aria-label={t('hosA.confirmCompletion', 'Confirm completion')}>
                <p className="text-[14px] font-semibold text-ink">{t('hosA.completeThisConsultation', 'Complete this consultation?')}</p>
                <p className="mt-0.5 text-[12px] text-muted">{t('hosA.theVisitIsClosedAnd', 'The visit is closed and the invoice is created. This cannot be undone here.')}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    disabled={submitting}
                    className="min-h-11 flex-1 rounded-control border border-rule text-[14px] font-semibold text-muted hover:bg-tile disabled:opacity-50"
                  >
                    {t('hosA.keepEditing', 'Keep editing')}
                  </button>
                  <button
                    type="button"
                    onClick={complete}
                    disabled={submitting}
                    className="min-h-11 flex-1 rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press disabled:opacity-50"
                  >
                    {submitting ? t('hosA.completing', 'Completing…') : t('hosA.completeAndInvoice', 'Complete and invoice')}
                  </button>
                </div>
              </div>
            ) : (
              <StickyActions>
                <button type="submit" className="ev-fill min-h-11 w-full rounded-control bg-action text-[14px] font-semibold text-white">
                  {t('hosA.completeConsultation', 'Complete consultation')}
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
                <p className="font-display text-[17px] leading-tight text-ink">{t('hosA.consultationCompleted', 'Consultation completed')}</p>
                <p className="text-[12px] text-muted">{t('hosA.patientnameFormatelapsedOnTheCall', { defaultValue: '{{patientName}} · {{formatElapsed}} on the call', patientName: config.patientName, formatElapsed: formatElapsed(elapsed) })}</p>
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
              onClick={() => onDone()}
              className="min-h-11 w-full rounded-control border border-rule text-[14px] font-semibold text-action hover:bg-canvas"
            >
              {t('hosA.backToAppointments', 'Back to appointments')}
            </button>
          </section>
        )}
    </aside>
  );
}
