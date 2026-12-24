// frontend/src/app/branch/pending-approval/page.tsx
// This page handles the INVITED/PENDING branch status flow:
// Branch manager changes temp password -> uploads pharmacy license -> awaits super admin approval

'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { CloudArrowUpIcon, ClockIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

import { BranchStatus } from '@/types';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import UploadDocumentsCta from '@/components/verification/UploadDocumentsCta';
import { applicantVerificationHref } from '@/lib/applicantAccess';

export default function BranchPendingApprovalPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [branchStatus, setBranchStatus] = useState<BranchStatus>('INVITED');

  // Read branchStatus from user object (set during login)
  useEffect(() => {
  if (user?.branchStatus) {
  setBranchStatus(user.branchStatus);
  }
  }, [user]);

  const handleUpload = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!file) {
  toast.error(t('form.pleaseSelectFile'));
  return;
  }
  setUploading(true);
  try {
  // Step 1: Upload file to S3 via POST /upload/license (multipart)
  const formData = new FormData();
  formData.append('file', file);
  const uploadRes = await api.post('/upload/license', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
  });
  const { url } = uploadRes.data;

  // Step 2: Link license URL to branch via PUT /auth/branch/upload-license
  await api.put('/auth/branch/upload-license', { pharmacyLicense: url });

  toast.success(t('success.licenseUploaded'));
  setBranchStatus('PENDING');
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally {
  setUploading(false);
  }
  };

  const isPending = branchStatus === 'PENDING';

  return (
  <div className="min-h-screen bg-canvas  flex items-center justify-center p-4">
  <div className="w-full max-w-md">
  <div className="bg-tile rounded-tile shadow-sm p-8 relative">
  <div className="absolute top-6 right-6">
  <LanguageSwitcher />
  </div>
  {/* Status icon */}
  <div className="text-center mb-8">
  <div className={`w-16 h-16 rounded-tile flex items-center justify-center mx-auto mb-4 ${
  isPending ? 'bg-accent-wash' : 'bg-wash'
  }`}>
  {isPending
  ? <ClockIcon className="w-8 h-8 text-alert" />
  : <CloudArrowUpIcon className="w-8 h-8 text-action" />
  }
  </div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink">
  {isPending ? t('pendingApproval.underReview') : t('pendingApproval.uploadBranchLicense')}
  </h1>
  <p className="text-sm text-muted mt-2">
  {isPending
  ? t('pendingApproval.submittedDescription')
  : t('pendingApproval.uploadDescription')
  }
  </p>
  </div>

  {user?.role === 'BRANCH_MANAGER' && <UploadDocumentsCta href={applicantVerificationHref(user) ?? '/branch/verification'} />}

  {isPending ? (
  // Waiting state
  <div className="bg-accent-wash border border-accent/30 rounded-control p-4 text-center">
  <p className="text-alert font-medium text-sm">
  {t('pendingApproval.approvalTime')}
  </p>
  <p className="text-alert text-xs mt-1">
  {t('pendingApproval.notifyOnApproval')}
  </p>
  </div>
  ) : (
  // Upload form
  <form onSubmit={handleUpload} className="space-y-4">
  <div>
  <label className="block text-xs font-semibold text-ink mb-2">
  {t('pendingApproval.licenseLabel')}
  </label>
  <div
  className={`border-2 border-dashed rounded-control p-6 text-center cursor-pointer transition-all ${
  file
  ? 'border-action/30 bg-wash'
  : 'border-rule-strong hover:border-action/30 hover:bg-wash'
  }`}
  onClick={() => document.getElementById('license-input')?.click()}
  >
  <CloudArrowUpIcon className={`w-8 h-8 mx-auto mb-2 ${file ? 'text-action' : 'text-muted'}`} />
  {file ? (
  <>
  <p className="text-sm font-medium text-action">{file.name}</p>
  <p className="text-xs text-action mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
  </>
  ) : (
  <>
  <p className="text-sm text-muted">{t('pendingApproval.clickToSelectFile')}</p>
  <p className="text-xs text-muted mt-1">{t('pendingApproval.fileTypes')}</p>
  </>
  )}
  </div>
  <input
  id="license-input"
  type="file"
  accept=".pdf,.png,.jpg,.jpeg"
  className="hidden"
  onChange={e => setFile(e.target.files?.[0] || null)}
  />
  </div>

  <button
  type="submit"
  disabled={!file || uploading}
  className="ev-fill flex min-h-12 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-action py-3 font-semibold text-white disabled:opacity-50"
  >
  {uploading ? (
  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {t('pendingApproval.uploading')}</>
  ) : (
  <><CheckCircleIcon className="w-5 h-5" /> {t('pendingApproval.submitLicense')}</>
  )}
  </button>
  </form>
  )}

  <button
  onClick={logout}
  className="mt-4 min-h-12 w-full text-[14px] font-semibold text-muted transition-colors hover:text-ink"
  >
  {t('common.logout')}
  </button>
  </div>
  </div>
  </div>
);
}