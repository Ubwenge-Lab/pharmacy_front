'use client';

/**
 * /branch/prescription-upload — Direct Prescription Upload (Uganda)
 * Allows pharmacists / cashiers to photograph or upload a physical
 * prescription on behalf of a walk-in patient, then submit it for
 * AI extraction and pharmacist review.
 */

import PageHeader from '@/components/shell/PageHeader';
import { useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { uploadFile, discardUpload, uploadErrorText, type UploadedFile } from '@/lib/uploads';
import { UploadPreview } from '@/components/shared/UploadPreview';
import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  XMarkIcon,
  CameraIcon,
} from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  mrn?: string;
}

interface PrescriptionResult {
  id: string;
  status: string;
  aiProcessingStatus: string;
  fileName: string;
  createdAt: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DirectPrescriptionUploadPage() {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Patient search
  const [patientSearch, setPatientSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // File
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState<PrescriptionResult | null>(null);

  // Walk-in mode (no registered patient — client demand)
  const [walkInMode, setWalkInMode] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');

  // ── Patient search ────────────────────────────────────────────────────────

  const searchPatients = useCallback(async (q: string) => {
  if (q.length < 2) { setSearchResults([]); return; }
  setSearching(true);
  try {
  const res = await api.get('/patients/search', { params: { q } });
  setSearchResults(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
  } catch {
  setSearchResults([]);
  } finally {
  setSearching(false);
  }
  }, []);

  const handleSearchChange = (val: string) => {
  setPatientSearch(val);
  searchPatients(val);
  };

  const selectPatient = (p: Patient) => {
  setSelectedPatient(p);
  setPatientSearch('');
  setSearchResults([]);
  };

  // ── File handling ─────────────────────────────────────────────────────────

  const handleFile = (f: File) => {
  if (f.size > 10 * 1024 * 1024) { toast.error(t('bPg.fileMustBeUnder10mb', 'File must be under 10MB')); return; }
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (!allowed.includes(f.type)) { toast.error(t('bPg.onlyJpgPngOrPdf', 'Only JPG, PNG, or PDF files accepted')); return; }
  setFile(f);
  if (f.type.startsWith('image/')) {
  const reader = new FileReader();
  reader.onload = e => setPreview(e.target?.result as string);
  reader.readAsDataURL(f);
  } else {
  setPreview(null); // PDF — no preview
  }
  };

  const handleDrop = (e: React.DragEvent) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) handleFile(f);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
  const f = e.target.files?.[0];
  if (f) handleFile(f);
  };

  // ── Submit ────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
  if (!file) { toast.error(t('bPg.pleaseSelectAPrescriptionFile', 'Please select a prescription file')); return; }
  if (!selectedPatient && !walkInMode) { toast.error(t('bPg.pleaseSelectAPatientOr', 'Please select a patient or enable walk-in mode')); return; }
  if (walkInMode && !walkInName.trim()) { toast.error(t('bPg.pleaseEnterThePatientName', 'Please enter the patient name')); return; }

  setUploading(true);
  let uploaded: UploadedFile | null = null;
  try {
  // Step 1: Upload file → reference (or a data URI when storage is off)
  uploaded = await uploadFile('prescription', file);
  setUploadedFile(uploaded);
  const { ref, fileName, fileType } = uploaded;

  // Step 2: Create prescription record on behalf of patient (or walk-in)
  const prescriptionRes = await api.post('/prescriptions/staff-direct-upload', {
  fileUrl: ref,
  fileName: fileName ?? file.name,
  fileType: fileType ?? file.type,
  patientId: selectedPatient?.id,
  patientName: walkInMode ? walkInName.trim() : undefined,
  patientPhone: walkInMode ? walkInPhone.trim() : undefined,
  notes: notes || undefined,
  });

  setResult(prescriptionRes.data.prescription);
  toast.success(t('bPg.prescriptionUploadedAndQueuedFor', 'Prescription uploaded and queued for review!'));
  } catch (e) {
  if (uploaded) { void discardUpload(uploaded.ref); setUploadedFile(null); }
  toast.error(uploadErrorText(e, t, getErrorMessage));
  } finally {
  setUploading(false);
  }
  };

  const reset = () => {
  setFile(null);
  setPreview(null);
  setUploadedFile(null);
  setSelectedPatient(null);
  setNotes('');
  setResult(null);
  setPatientSearch('');
  setSearchResults([]);
  setWalkInMode(false);
  setWalkInName('');
  setWalkInPhone('');
  if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Success state ─────────────────────────────────────────────────────────

  if (result) {
  return (
  <div className="mx-auto max-w-lg py-6">
  <div className="rounded-tile border border-rule bg-tile p-6 text-center">
  <CheckCircleIcon className="mx-auto mb-3 h-9 w-9 text-action" />
  <h2 className="mb-2 font-display text-[19px] text-ink">{t('bPg.prescriptionSubmitted', 'Prescription submitted')}</h2>
  <p className="mb-1 text-[14px] text-ink">
  {t('bPg.file', 'File:')} <span className="font-medium">{result.fileName}</span>
  </p>
  {uploadedFile && <div className="my-3 flex justify-center"><UploadPreview upload={uploadedFile} /></div>}
  <p className="mb-1 text-[14px] text-ink">
  {t('bPg.status', 'Status:')} <span className="font-medium">{result.status}</span>
  </p>
  <p className="mt-2 text-[12px] text-muted">
  {result.aiProcessingStatus === 'PROCESSING' || result.aiProcessingStatus === 'PENDING'
  ? t('bPg.aiIsExtractingMedicationsFrom', 'AI is extracting medications from the prescription. A pharmacist will review shortly.')
  : t('bPg.prescriptionQueuedForPharmacistReview', 'Prescription queued for pharmacist review.')}
  </p>
  <div className="mt-6 flex gap-3 justify-center">
  <button
  onClick={reset}
  className="px-6 py-2.5 bg-action text-white rounded-control font-medium text-sm hover:bg-action/90 transition-colors"
  >
  {t('bPg.uploadAnother', 'Upload Another')}
  </button>
  </div>
  </div>
  </div>
  );
  }

  // ── Main UI ───────────────────────────────────────────────────────────────

  return (
  <div className="mx-auto max-w-2xl space-y-3">
  <PageHeader
  eyebrow={t('bPg.branchPrescriptions', 'Branch - prescriptions')}
  title={t('bPg.uploadPhysicalPrescription', 'Upload physical prescription')}
  lede={t('bPg.scanOrPhotographThePatient', 'Scan or photograph the patient\'s prescription. AI extracts the medications for pharmacist review.')}
  />

  <div className="space-y-3">

  {/* Patient selection */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <div className="flex items-center justify-between mb-3">
  <h2 className="font-display text-[15px] text-ink">{t('bPg.n1SelectPatient', '1. Select Patient')}</h2>
  <button
  onClick={() => { setWalkInMode(v => !v); setSelectedPatient(null); setPatientSearch(''); }}
  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${walkInMode ? 'bg-action text-white border-action' : 'text-muted border-rule-strong hover:border-action hover:text-action'}`}
  >
  {walkInMode ? t('bPg.registeredPatient', 'Registered patient') : t('bPg.walkInPatient', 'Walk-in patient')}
  </button>
  </div>

  {walkInMode ? (
  <div className="space-y-3">
  <input
  type="text"
  placeholder={t('bPg.patientNameEGJohn', 'Patient name (e.g., John Mugisha)')}
  value={walkInName}
  onChange={e => setWalkInName(e.target.value)}
  className="w-full min-h-10 px-3 py-2 rounded-control border border-rule bg-tile text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-action"
  />
  <input
  type="tel"
  placeholder={t('bPg.phoneEG2567xxxxxxxxOptional', 'Phone (e.g., 2567XXXXXXXX) - optional')}
  value={walkInPhone}
  onChange={e => setWalkInPhone(e.target.value)}
  className="w-full min-h-10 px-3 py-2 rounded-control border border-rule bg-tile text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-action"
  />
  <p className="text-xs text-muted">
  {t('bPg.aGuestPatientRecordIs', 'A guest patient record is created automatically - no registration needed.')}
  </p>
  </div>
  ) : selectedPatient ? (
  <div className="flex items-center justify-between bg-action/10 border border-action/30 rounded-control px-4 py-3">
  <div>
  <p className="font-medium text-ink">
  {selectedPatient.firstName} {selectedPatient.lastName}
  </p>
  <p className="text-xs text-muted">{selectedPatient.phone}{selectedPatient.mrn ? ` · MRN: ${selectedPatient.mrn}` : ''}</p>
  </div>
  <button onClick={() => setSelectedPatient(null)}
  className="p-1.5 rounded-full hover:bg-rule transition-colors">
  <XMarkIcon className="w-4 h-4 text-muted" />
  </button>
  </div>
  ) : (
  <div className="relative">
  <div className="relative">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  {searching && <ArrowPathIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted animate-spin" />}
  <input
  type="text"
  placeholder={t('bPg.searchByNamePhoneOr', 'Search by name, phone, or MRN...')}
  value={patientSearch}
  onChange={e => handleSearchChange(e.target.value)}
  className="w-full pl-9 pr-4 py-2.5 rounded-control border border-rule bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-action"
  />
  </div>
  {searchResults.length > 0 && (
  <div className="absolute z-10 w-full mt-1 bg-tile border border-rule rounded-control shadow-sm overflow-hidden">
  {searchResults.slice(0, 6).map(p => (
  <button
  key={p.id}
  onClick={() => selectPatient(p)}
  className="w-full text-left px-4 py-3 hover:bg-canvas border-b border-rule last:border-0 transition-colors"
  >
  <p className="text-sm font-medium text-ink">{p.firstName} {p.lastName}</p>
  <p className="text-xs text-muted">{p.phone}{p.mrn ? ` · MRN: ${p.mrn}` : ''}</p>
  </button>
  ))}
  </div>
  )}
  {patientSearch.length >= 2 && searchResults.length === 0 && !searching && (
  <p className="text-xs text-muted mt-2">{t('bPg.noPatientsFoundRegisterThe', 'No patients found. Register the patient first if needed.')}</p>
  )}
  </div>
  )}
  </div>

  {/* File upload */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="font-semibold text-ink mb-3">{t('bPg.n2UploadPrescription', '2. Upload Prescription')}</h2>

  {file ? (
  <div className="flex items-start gap-4">
  {preview ? (
  <img src={preview} alt={t('bPg.prescriptionPreview', 'Prescription preview')} className="w-28 h-28 object-cover rounded-control border border-rule" />
  ) : (
  <div className="w-28 h-28 bg-canvas rounded-control flex items-center justify-center">
  <DocumentTextIcon className="w-10 h-10 text-muted" />
  </div>
  )}
  <div className="flex-1 min-w-0">
  <p className="font-medium text-ink truncate">{file.name}</p>
  <p className="text-xs text-muted mt-0.5">{t('bPg.vKbType', { defaultValue: '{{v}} KB · {{type}}', v: (file.size / 1024).toFixed(1), type: file.type })}</p>
  <button
  onClick={() => { setFile(null); setPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
  className="mt-3 text-xs text-alert hover:text-alert flex items-center gap-1"
  >
  <XMarkIcon className="w-4 h-4" /> {t('bPg.remove', 'Remove')}
  </button>
  </div>
  </div>
  ) : (
  <div
  onDrop={handleDrop}
  onDragOver={e => e.preventDefault()}
  onClick={() => fileInputRef.current?.click()}
  className="border-2 border-dashed border-rule rounded-control p-8 text-center cursor-pointer hover:border-action hover:bg-action/5 transition-colors"
  >
  <div className="flex justify-center gap-3 mb-3">
  <ArrowUpTrayIcon className="w-8 h-8 text-muted" />
  <CameraIcon className="w-8 h-8 text-muted" />
  </div>
  <p className="text-sm font-medium text-muted">
  {t('bPg.clickToUploadOrDrag', 'Click to upload or drag & drop')}
  </p>
  <p className="text-xs text-muted mt-1">{t('bPg.jpgPngOrPdfMax', 'JPG, PNG, or PDF · Max 10MB')}</p>
  </div>
  )}

  <input
  ref={fileInputRef}
  type="file"
  accept="image/jpeg,image/jpg,image/png,application/pdf"
  onChange={handleFileInput}
  className="hidden"
  />
  </div>

  {/* Notes */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="font-semibold text-ink mb-3">{t('bPg.n3Notes', '3. Notes')} <span className="text-muted font-normal text-sm">{t('bPg.optional', '(optional)')}</span></h2>
  <textarea
  rows={3}
  placeholder={t('bPg.eGPatientPresentsWith', 'E.g., patient presents with fever, doctor\'s name, date of prescription...')}
  value={notes}
  onChange={e => setNotes(e.target.value)}
  className="w-full px-4 py-3 rounded-control border border-rule bg-canvas text-sm text-ink resize-none focus:outline-none focus:ring-2 focus:ring-action"
  />
  </div>

  {/* Submit */}
  <button
  onClick={handleSubmit}
  disabled={uploading || !file || (!selectedPatient && !walkInMode) || (walkInMode && !walkInName.trim())}
  className="w-full py-4 rounded-control bg-action hover:bg-action/90 text-white font-semibold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
  >
  {uploading ? (
  <>
  <ArrowPathIcon className="w-5 h-5 animate-spin" /> {t('bPg.uploading', 'Uploading...')}
  </>
  ) : (
  <>
  <ArrowUpTrayIcon className="w-5 h-5" /> {t('bPg.submitPrescription', 'Submit Prescription')}
  </>
  )}
  </button>
  </div>
  </div>
  );
}
