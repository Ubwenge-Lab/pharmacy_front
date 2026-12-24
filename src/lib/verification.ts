// Verification documents: types, client-side checks and API calls.
//
// Contract: docs/VERIFICATION.md in the back-end repo. The applicant never receives a file
// URL. A super admin gets a short-lived URL from POST .../open; it is used once to open a
// tab and is never stored, logged or kept in state.

import api from '@/lib/api';
import { fetchPage, type Page } from '@/lib/paging';

export type SubjectType = 'PHARMACY' | 'HOSPITAL' | 'BRANCH';
export type VerificationStatus = 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
export type DocStatus = 'PENDING_REVIEW' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
export type DocType =
  | 'NCSA_DATA_PROTECTION_CERT'
  | 'RDB_FULL_REGISTRATION'
  | 'RDB_CERTIFICATE'
  | 'OWNER_ID_OR_PASSPORT'
  | 'SECTOR_LICENCE'
  | 'OTHER';

export const DOC_TYPES: DocType[] = [
  'RDB_FULL_REGISTRATION',
  'SECTOR_LICENCE',
  'OWNER_ID_OR_PASSPORT',
  'NCSA_DATA_PROTECTION_CERT',
  'RDB_CERTIFICATE',
  'OTHER',
];

export interface VerificationDocument {
  id: string;
  docType: DocType;
  status: DocStatus;
  contentType: string;
  sizeBytes: number;
  issuer: string | null;
  referenceNumber: string | null;
  expiresAt: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface ChecklistSlot {
  docType: DocType;
  label?: string;
  required: boolean;
  document: VerificationDocument | null;
}

export interface Checklist {
  subjectType: SubjectType;
  subjectId: string;
  subjectName: string;
  operatingStatus: string;
  verificationStatus: VerificationStatus;
  verificationReason: string | null;
  inheritsFromPharmacy: boolean;
  storageConfigured: boolean;
  maxFileBytes: number;
  allowedContentTypes: string[];
  slots: ChecklistSlot[];
  otherDocuments: VerificationDocument[];
}

export interface ReviewDocument extends VerificationDocument {
  subjectType: SubjectType;
  subjectId: string;
  subjectName: string | null;
  uploadedByUserId?: string | null;
  reviewedByUserId?: string | null;
}

export interface SubjectDetail extends Checklist {
  documents: ReviewDocument[];
}

export const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
export const DEFAULT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const EXT_TYPE: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export type FileProblem = 'empty' | 'type' | 'size';

/** The server re-checks the real bytes; this only saves a round trip. */
export function validateFile(
  file: Pick<File, 'name' | 'size' | 'type'>,
  limits: { maxFileBytes?: number; allowedContentTypes?: string[] } = {},
): FileProblem | null {
  const allowed = limits.allowedContentTypes?.length ? limits.allowedContentTypes : DEFAULT_TYPES;
  const max = limits.maxFileBytes && limits.maxFileBytes > 0 ? limits.maxFileBytes : DEFAULT_MAX_BYTES;
  if (!file.size) return 'empty';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const type = file.type || EXT_TYPE[ext] || '';
  if (!allowed.includes(type)) return 'type';
  if (file.size > max) return 'size';
  return null;
}

export const formatBytes = (n: number): string =>
  n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(n >= 10 * 1024 * 1024 ? 0 : 1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

export const maxMb = (bytes: number): string => String(Math.round((bytes / (1024 * 1024)) * 10) / 10);

/** Key under `verification.errors.*` for a failed request. */
export function errorKey(err: unknown): 'badFile' | 'accepted' | 'tooLarge' | 'unavailable' | 'busy' | 'network' | 'forbidden' | 'notFound' | 'generic' {
  const e = err as { response?: { status?: number }; code?: string; request?: unknown } | null;
  const status = e?.response?.status;
  if (status === 400) return 'badFile';
  if (status === 409) return 'accepted';
  if (status === 413) return 'tooLarge';
  if (status === 503) return 'unavailable';
  if (status === 429) return 'busy';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (!status && (e?.code === 'ERR_NETWORK' || e?.code === 'ECONNABORTED' || e?.request)) return 'network';
  return 'generic';
}

export type ErrorKey = ReturnType<typeof errorKey>;
/** English fallbacks (the real copy lives in the i18n files under verification.errors). */
export const ERROR_DEFAULTS: Record<ErrorKey, string> = {
  badFile: 'We could not accept that file. Use a PDF or a clear photo (JPEG, PNG or WebP).',
  accepted: 'This document was already accepted, so it cannot be replaced.',
  tooLarge: 'That file is too large. The limit is {{max}} MB.',
  unavailable: 'Document uploads are not available right now. Please try again later.',
  busy: 'Too many attempts. Wait a minute and try again.',
  network: 'No connection. Check your internet and try again.',
  forbidden: 'Your account cannot do this.',
  notFound: 'We could not find this record. Refresh the page.',
  generic: 'Something went wrong. Please try again.',
};

/** Server text for a review failure (shown to staff, who can read it). */
export function serverMessage(err: unknown): string | null {
  const m = (err as { response?: { data?: { message?: unknown } } } | null)?.response?.data?.message;
  if (typeof m === 'string') return m;
  if (Array.isArray(m) && typeof m[0] === 'string') return m[0];
  return null;
}

// ── applicant ────────────────────────────────────────────────────────────

export async function fetchMyChecklists(signal?: AbortSignal): Promise<Checklist[]> {
  const res = await api.get('/verification/me', { signal });
  return Array.isArray(res.data) ? (res.data as Checklist[]) : [];
}

export interface UploadInput {
  file: File;
  docType: DocType;
  issuer?: string;
  referenceNumber?: string;
  expiresAt?: string;
}

export async function uploadDocument(
  c: Pick<Checklist, 'subjectType' | 'subjectId'>,
  input: UploadInput,
  onProgress?: (percent: number) => void,
): Promise<VerificationDocument> {
  const body = new FormData();
  body.append('file', input.file);
  body.append('docType', input.docType);
  if (input.issuer?.trim()) body.append('issuer', input.issuer.trim());
  if (input.referenceNumber?.trim()) body.append('referenceNumber', input.referenceNumber.trim());
  if (input.expiresAt) body.append('expiresAt', input.expiresAt);
  const res = await api.post(`/verification/${c.subjectType}/${c.subjectId}/documents`, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000,
    onUploadProgress: (e: { loaded: number; total?: number }) => {
      if (onProgress && e.total) onProgress(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    },
  });
  return res.data as VerificationDocument;
}

export async function deleteDocument(c: Pick<Checklist, 'subjectType' | 'subjectId'>, docId: string): Promise<void> {
  await api.delete(`/verification/${c.subjectType}/${c.subjectId}/documents/${docId}`);
}

// ── super admin ──────────────────────────────────────────────────────────

export type QueueStatus = 'PENDING_REVIEW' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'ALL';

export function fetchQueue(
  opts: { status: QueueStatus; subjectType: SubjectType | ''; cursor?: string | null; limit?: number },
): Promise<Page<ReviewDocument>> {
  const params: Record<string, string> = { status: opts.status };
  if (opts.subjectType) params.subjectType = opts.subjectType;
  return fetchPage<ReviewDocument>(api, '/super-admin/verification/documents', {
    cursor: opts.cursor,
    limit: opts.limit ?? 50,
    params,
  });
}

export async function fetchSubject(type: SubjectType, id: string): Promise<SubjectDetail> {
  const res = await api.get(`/super-admin/verification/subjects/${type}/${id}`);
  return res.data as SubjectDetail;
}

/** Opens the document in a new tab. The short-lived URL never leaves this function. */
export async function openDocument(docId: string): Promise<boolean> {
  // Open the tab synchronously so the browser does not treat it as a blocked popup.
  const tab = window.open('', '_blank');
  if (tab) tab.opener = null;
  try {
    const res = await api.post(`/super-admin/verification/documents/${docId}/open`);
    const url = (res.data as { url?: string } | undefined)?.url;
    if (!url) throw new Error('no url');
    if (tab) tab.location.href = url;
    else window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  } catch (e) {
    tab?.close();
    throw e;
  }
}

export async function acceptDocument(
  docId: string,
  body: { expiresAt?: string; issuer?: string; referenceNumber?: string },
): Promise<void> {
  const clean: Record<string, string> = {};
  if (body.expiresAt) clean.expiresAt = body.expiresAt;
  if (body.issuer?.trim()) clean.issuer = body.issuer.trim();
  if (body.referenceNumber?.trim()) clean.referenceNumber = body.referenceNumber.trim();
  await api.post(`/super-admin/verification/documents/${docId}/accept`, clean);
}

export async function rejectDocument(docId: string, reason: string): Promise<void> {
  await api.post(`/super-admin/verification/documents/${docId}/reject`, { reason: reason.trim() });
}

export async function approveSubject(type: SubjectType, id: string, note?: string): Promise<void> {
  await api.post(`/super-admin/verification/subjects/${type}/${id}/approve`, note?.trim() ? { note: note.trim() } : {});
}

export async function rejectSubject(type: SubjectType, id: string, reason: string): Promise<void> {
  await api.post(`/super-admin/verification/subjects/${type}/${id}/reject`, { reason: reason.trim() });
}
