/**
 * Completing a consultation: POST /appointments/:id/consult.
 *
 * The backend DTO takes `diagnosisSummary` (required), `doctorRecommendations`
 * and `notes` (optional) and creates the invoice from the hospital's fee
 * configuration. This file holds the payload and summary logic so the form
 * stays thin and the rules are testable.
 */

export interface ConsultForm {
  diagnosis: string;
  findings: string;
  notes: string;
}

export interface ConsultPayload {
  diagnosisSummary: string;
  doctorRecommendations?: string;
  notes?: string;
}

export const CONSULT_LIMITS = { diagnosisMin: 3, text: 2000 } as const;

export type ConsultErrors = Partial<Record<keyof ConsultForm, string>>;

export function validateConsult(form: ConsultForm): ConsultErrors {
  const errors: ConsultErrors = {};
  const diagnosis = form.diagnosis.trim();
  if (!diagnosis) errors.diagnosis = 'Enter the diagnosis. The invoice and the patient record are built from it.';
  else if (diagnosis.length < CONSULT_LIMITS.diagnosisMin) errors.diagnosis = 'The diagnosis is too short to be useful.';
  else if (diagnosis.length > CONSULT_LIMITS.text) errors.diagnosis = `Keep the diagnosis under ${CONSULT_LIMITS.text} characters.`;
  if (form.findings.trim().length > CONSULT_LIMITS.text) errors.findings = `Keep this under ${CONSULT_LIMITS.text} characters.`;
  if (form.notes.trim().length > CONSULT_LIMITS.text) errors.notes = `Keep this under ${CONSULT_LIMITS.text} characters.`;
  return errors;
}

export function buildConsultPayload(form: ConsultForm): ConsultPayload {
  const payload: ConsultPayload = { diagnosisSummary: form.diagnosis.trim() };
  if (form.findings.trim()) payload.doctorRecommendations = form.findings.trim();
  if (form.notes.trim()) payload.notes = form.notes.trim();
  return payload;
}

export interface ConsultResponse {
  message?: string;
  invoice?: { id?: string; totalAmount?: number | string; paymentStatus?: string; insuranceCovered?: boolean };
  billing?: {
    totalAmount?: number | string;
    insuranceCoverage?: { percentage?: number | string; amount?: number | string };
    patientOwes?: number | string;
  };
}

export interface ConsultSummary {
  invoiceRef: string;
  total: number;
  insuranceAmount: number;
  insurancePercent: number;
  patientOwes: number;
  claimLine: string;
}

const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export function summarizeConsult(response: ConsultResponse | null | undefined): ConsultSummary {
  const billing = response?.billing;
  const total = num(billing?.totalAmount ?? response?.invoice?.totalAmount);
  const insuranceAmount = num(billing?.insuranceCoverage?.amount);
  const insurancePercent = num(billing?.insuranceCoverage?.percentage);
  const patientOwes = billing?.patientOwes !== undefined ? num(billing.patientOwes) : total - insuranceAmount;
  const insured = Boolean(response?.invoice?.insuranceCovered) && insuranceAmount > 0;
  return {
    invoiceRef: response?.invoice?.id ? response.invoice.id.slice(0, 8).toUpperCase() : 'not returned',
    total,
    insuranceAmount,
    insurancePercent,
    patientOwes,
    claimLine: insured
      ? `An insurance claim for ${insuranceAmount.toLocaleString()} RWF (${insurancePercent}%) was raised and is pending with the insurer.`
      : 'No insurance cover on file, so no claim was raised. The patient pays the full amount.',
  };
}
