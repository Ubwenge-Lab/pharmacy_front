// src/app/branch/pending-approval/page.tsx
// Branch manager flow (INVITED -> PENDING): the manager sends the branch for review, then uploads the
// licence through the verification page. No file is sent from this page any more.

'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { ClockIcon, CheckCircleIcon, DocumentArrowUpIcon } from '@heroicons/react/24/outline';

import { BranchStatus } from '@/types';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import NextSteps from '@/components/verification/NextSteps';
import UploadedProgress from '@/components/verification/UploadedProgress';
import { slotsFromResponse, VERIFICATION_PAGE, type SignupVerification } from '@/lib/signupVerification';

export default function BranchPendingApprovalPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [branchStatus, setBranchStatus] = useState<BranchStatus>('INVITED');
  const [slots, setSlots] = useState<SignupVerification>(slotsFromResponse(null, 'BRANCH'));

  // Read branchStatus from user object (set during login)
  useEffect(() => {
    if (user?.branchStatus) setBranchStatus(user.branchStatus);
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      // No document is sent here: the licence is uploaded on the verification page.
      const res = await api.put('/auth/branch/upload-license', {});
      const { required, optional } = slotsFromResponse(res?.data, 'BRANCH');
      setSlots({ required, optional });
      toast.success(t('pendingApproval.submitted', 'Your branch was sent for review.'));
      setBranchStatus('PENDING');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const isPending = branchStatus === 'PENDING';
  const verificationHref = VERIFICATION_PAGE.BRANCH;

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-tile rounded-tile shadow-sm p-6 sm:p-8 relative">
          <div className="absolute top-6 right-6">
            <LanguageSwitcher />
          </div>
          <div className="text-center mb-6">
            <div className={`w-16 h-16 rounded-tile flex items-center justify-center mx-auto mb-4 ${isPending ? 'bg-accent-wash' : 'bg-wash'}`}>
              {isPending ? <ClockIcon className="w-8 h-8 text-alert" /> : <DocumentArrowUpIcon className="w-8 h-8 text-action" />}
            </div>
            <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink">
              {isPending ? t('pendingApproval.underReview') : t('pendingApproval.uploadBranchLicense')}
            </h1>
            <p className="text-sm text-muted mt-2">
              {isPending ? t('pendingApproval.submittedDescription') : t('pendingApproval.uploadDescription')}
            </p>
          </div>

          {isPending ? (
            <>
              <UploadedProgress className="mb-4 rounded-tile border border-rule bg-canvas p-3" />
              <NextSteps slots={slots} uploadHref={verificationHref} signedIn />
              <div className="mt-4 bg-accent-wash border border-accent/30 rounded-control p-4 text-center">
                <p className="text-alert font-medium text-sm">{t('pendingApproval.approvalTime')}</p>
                <p className="text-alert text-sm mt-1">{t('pendingApproval.notifyOnApproval')}</p>
              </div>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <NextSteps slots={slots} uploadHref={verificationHref} signedIn />
              <button
                type="submit"
                disabled={submitting}
                className="ev-fill flex min-h-12 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-action py-3 font-semibold text-white disabled:opacity-50"
              >
                <CheckCircleIcon className="w-5 h-5" aria-hidden />
                {submitting ? t('pendingApproval.uploading') : t('pendingApproval.submitForReview', 'Send my branch for review')}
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
