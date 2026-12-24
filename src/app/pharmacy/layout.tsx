'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/shell/AppShell';
import { usePharmacyNav } from '@/components/shell/portalNav';
import PharmacyTopbar from '@/components/pharmacy/PharmacyTopbar';
import SupportBot from '@/components/shared/SupportBot';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import ApplicantShell from '@/components/verification/ApplicantShell';
import { mayViewVerificationWhileUnderReview } from '@/lib/applicantAccess';

export default function PharmacyLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [supportOpen, setSupportOpen] = useState(false);
  const nav = usePharmacyNav();

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'PHARMACY') { router.push('/login'); return; }
    // Applicants under review may reach their own document checklist, nothing else.
    if (mayViewVerificationWhileUnderReview(user, pathname)) return;
    if (user.pharmacyStatus === 'PENDING') { router.push('/pending-approval'); return; }
    if (user.pharmacyStatus === 'REJECTED') { router.push('/pharmacy-rejected'); return; }
    if (user.pharmacyStatus !== 'APPROVED') { router.push('/login'); return; }
  }, [user, loading, router, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <LoadingSpinner variant="gate" />
      </div>
    );
  }

  if (user && mayViewVerificationWhileUnderReview(user, pathname)) {
    return <ApplicantShell>{children}</ApplicantShell>;
  }

  if (!user || user.role !== 'PHARMACY' || user.pharmacyStatus !== 'APPROVED') return null;

  return (
    <AppShell
      nav={nav}
      contentClassName="mx-auto max-w-[1180px]"
      topbar={(openMenu) => <PharmacyTopbar onMenuClick={openMenu} onSupport={() => setSupportOpen(true)} />}
      extra={<SupportBot open={supportOpen} onOpen={() => setSupportOpen(true)} onClose={() => setSupportOpen(false)} hideTrigger />}
    >
      {children}
    </AppShell>
  );
}
