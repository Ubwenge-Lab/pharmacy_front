'use client';

/**
 * /branch/prescription-upload — Direct Prescription Upload (Uganda)
 * Allows pharmacists / cashiers to photograph or upload a physical
 * prescription on behalf of a walk-in patient, then submit it for
 * AI extraction and pharmacist review.
 */

import { useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  XMarkIcon,
  CameraIcon,
} from '@heroicons/react/24/outline';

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
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Patient search
  const [patientSearch, setPatientSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  // File
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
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
  if (f.size > 10 * 1024 * 1024) { toast.error('File must be under 10MB'); return; }
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
  if (!allowed.includes(f.type)) { toast.error('Only JPG, PNG, or PDF files accepted'); return; }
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
  if (!file) { toast.error('Please select a prescription file'); return; }
  if (!selectedPatient && !walkInMode) { toast.error('Please select a patient or enable walk-in mode'); return; }
  if (walkInMode && !walkInName.trim()) { toast.error('Please enter the patient name'); return; }

  setUploading(true);
  try {
  // Step 1: Upload file → get URL
  const formData = new FormData();
  formData.append('file', file);
  const uploadRes = await api.post('/upload/prescription', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
  });
  const { url, fileName, fileType } = uploadRes.data;

  // Step 2: Create prescription record on behalf of patient (or walk-in)
  const prescriptionRes = await api.post('/prescriptions/staff-direct-upload', {
  fileUrl: url,
  fileName,
  fileType,
  patientId: selectedPatient?.id,
  patientName: walkInMode ? walkInName.trim() : undefined,
  patientPhone: walkInMode ? walkInPhone.trim() : undefined,
  notes: notes || undefined,
  });

  setResult(prescriptionRes.data.prescription);
  toast.success('Prescription uploaded and queued for review!');
  } catch (e) {
  toast.error(getErrorMessage(e));
  } finally {
  setUploading(false);
  }
  };

  const reset = () => {
  setFile(null);
  setPreview(null);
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
  <div className="max-w-lg mx-auto py-12 px-4">
  <div className="bg-wash border border-action/30 rounded-tile p-8 text-center">
  <CheckCircleIcon className="w-14 h-14 text-action mx-auto mb-4" />
  <h2 className="text-xl font-bold text-action mb-2">Prescription Submitted</h2>
  <p className="text-action text-sm mb-1">
  File: <span className="font-medium">{result.fileName}</span>
  </p>
  <p className="text-action text-sm mb-1">
  Status: <span className="font-medium">{result.status}</span>
  </p>
  <p className="text-action text-xs mt-2">
  {result.aiProcessingStatus === 'PROCESSING' || result.aiProcessingStatus === 'PENDING'
  ? 'AI is extracting medications from the prescription. A pharmacist will review shortly.'
  : 'Prescription queued for pharmacist review.'}
  </p>
  <div className="mt-6 flex gap-3 justify-center">
  <button
  onClick={reset}
  className="px-6 py-2.5 bg-action text-white rounded-control font-medium text-sm hover:bg-action/90 transition-colors"
  >
  Upload Another
  </button>
  </div>
  </div>
  </div>
  );
  }

  // ── Main UI ───────────────────────────────────────────────────────────────

  return (
  <div className="max-w-2xl mx-auto py-6 px-4">
  {/* Header */}
  <div className="mb-6">
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink flex items-center gap-2">
  <DocumentTextIcon className="w-7 h-7 text-action" />
  Upload Physical Prescription
  </h1>
  <p className="text-sm text-muted mt-1">
  Scan or photograph a patient's physical prescription. AI will extract medications for pharmacist review.
  </p>
  </div>

  <div className="space-y-5">

  {/* Patient selection */}
  <div className="bg-tile rounded-tile border border-rule p-5">
  <div className="flex items-center justify-between mb-3">
  <h2 className="font-semibold text-ink">1. Select Patient</h2>
  <button
  onClick={() => { setWalkInMode(v => !v); setSelectedPatient(null); setPatientSearch(''); }}
  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${walkInMode ? 'bg-action text-white border-action' : 'text-muted border-rule-strong hover:border-action hover:text-action'}`}
  >
  {walkInMode ? 'Registered patient' : 'Walk-in patient'}
  </button>
  </div>

  {walkInMode ? (
  <div className="space-y-3">
  <input
  type="text"
  placeholder="Patient name (e.g., John Mugisha)"
  value={walkInName}
  onChange={e => setWalkInName(e.target.value)}
  className="w-full px-4 py-2.5 rounded-control border border-rule bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-action"
  />
  <input
  type="tel"
  placeholder="Phone (e.g., 2567XXXXXXXX) — optional"
  value={walkInPhone}
  onChange={e => setWalkInPhone(e.target.value)}
  className="w-full px-4 py-2.5 rounded-control border border-rule bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-action"
  />
  <p className="text-xs text-muted">
  A guest patient record is created automatically — no registration needed.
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
  placeholder="Search by name, phone, or MRN..."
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
  <p className="text-xs text-muted mt-2">No patients found. Register the patient first if needed.</p>
  )}
  </div>
  )}
  </div>

  {/* File upload */}
  <div className="bg-tile rounded-tile border border-rule p-5">
  <h2 className="font-semibold text-ink mb-3">2. Upload Prescription</h2>

  {file ? (
  <div className="flex items-start gap-4">
  {preview ? (
  <img src={preview} alt="Prescription preview" className="w-28 h-28 object-cover rounded-control border border-rule" />
  ) : (
  <div className="w-28 h-28 bg-canvas rounded-control flex items-center justify-center">
  <DocumentTextIcon className="w-10 h-10 text-muted" />
  </div>
  )}
  <div className="flex-1 min-w-0">
  <p className="font-medium text-ink truncate">{file.name}</p>
  <p className="text-xs text-muted mt-0.5">{(file.size / 1024).toFixed(1)} KB · {file.type}</p>
  <button
  onClick={() => { setFile(null); setPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
  className="mt-3 text-xs text-accent hover:text-accent flex items-center gap-1"
  >
  <XMarkIcon className="w-4 h-4" /> Remove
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
  <ArrowUpTrayIcon className="w-8 h-8 text-muted/60" />
  <CameraIcon className="w-8 h-8 text-muted/60" />
  </div>
  <p className="text-sm font-medium text-muted">
  Click to upload or drag & drop
  </p>
  <p className="text-xs text-muted mt-1">JPG, PNG, or PDF · Max 10MB</p>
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
  <div className="bg-tile rounded-tile border border-rule p-5">
  <h2 className="font-semibold text-ink mb-3">3. Notes <span className="text-muted font-normal text-sm">(optional)</span></h2>
  <textarea
  rows={3}
  placeholder="E.g., patient presents with fever, doctor's name, date of prescription..."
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
  <ArrowPathIcon className="w-5 h-5 animate-spin" /> Uploading...
  </>
  ) : (
  <>
  <ArrowUpTrayIcon className="w-5 h-5" /> Submit Prescription
  </>
  )}
  </button>
  </div>
  </div>
  );
}
