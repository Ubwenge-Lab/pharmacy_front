import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from '@/lib/i18n/en';
import type { Checklist, ChecklistSlot, DocStatus, VerificationDocument } from '@/lib/verification';

/** Real English strings, so tests read what the user reads. */
export async function initI18n() {
  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources: { en: { translation: en } },
      lng: 'en',
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
    });
  }
}

export const doc = (over: Partial<VerificationDocument> = {}): VerificationDocument => ({
  id: 'd1',
  docType: 'SECTOR_LICENCE',
  status: 'PENDING_REVIEW',
  contentType: 'application/pdf',
  sizeBytes: 2048,
  issuer: null,
  referenceNumber: null,
  expiresAt: null,
  rejectionReason: null,
  reviewedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

export const slot = (docType: ChecklistSlot['docType'], required: boolean, document: VerificationDocument | null = null): ChecklistSlot => ({
  docType,
  required,
  document,
});

export const checklist = (over: Partial<Checklist> = {}): Checklist => ({
  subjectType: 'PHARMACY',
  subjectId: 'ph1',
  subjectName: 'Kigali Care Pharmacy',
  operatingStatus: 'PENDING',
  verificationStatus: 'UNVERIFIED',
  verificationReason: null,
  inheritsFromPharmacy: false,
  storageConfigured: true,
  maxFileBytes: 5 * 1024 * 1024,
  allowedContentTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  slots: [
    slot('RDB_FULL_REGISTRATION', true),
    slot('SECTOR_LICENCE', true),
    slot('OWNER_ID_OR_PASSPORT', true),
    slot('NCSA_DATA_PROTECTION_CERT', false),
    slot('RDB_CERTIFICATE', false),
  ],
  otherDocuments: [],
  ...over,
});

export const httpError = (status: number, message = 'raw server text') =>
  Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message } } });

export const statuses: DocStatus[] = ['PENDING_REVIEW', 'ACCEPTED', 'REJECTED', 'EXPIRED'];
