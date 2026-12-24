'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/shell/AppShell';
import { useBranchNav } from '@/components/shell/portalNav';
import BranchTopbar from '@/components/branch/BranchTopbar';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import SupportBot from '@/components/shared/SupportBot';
import ApplicantShell from '@/components/verification/ApplicantShell';
import { mayViewVerificationWhileUnderReview } from '@/lib/applicantAccess';

const STANDALONE_PAGES = ['/branch/pending-approval', '/branch/change-password'];
// Mirrored in src/middleware.tsx — keep both in sync
const BRANCH_PORTAL_ROLES = ['BRANCH_MANAGER', 'PHARMACIST', 'CASHIER', 'NURSE'];

export default function BranchLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const nav = useBranchNav();
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
  if (loading) return;
  if (!user || !BRANCH_PORTAL_ROLES.includes(user.role)) { router.push('/login'); return; }
  const isStandalone = STANDALONE_PAGES.some(p => pathname.startsWith(p)) || mayViewVerificationWhileUnderReview(user, pathname);
  if (user.requiresPasswordChange && !STANDALONE_PAGES.some(p => pathname.startsWith(p))) {
  router.push('/branch/change-password');
  return;
  }
  const branchStatus = user.branchStatus;
  if ((branchStatus === 'INVITED' || branchStatus === 'PENDING') && !isStandalone) {
  router.push('/branch/pending-approval');
  }
  }, [user, loading, router, pathname]);

  if (loading) {
  return (
  <div className="min-h-screen flex items-center justify-center">
  <LoadingSpinner variant="gate" />
  </div>
  );
  }

  if (!user || !BRANCH_PORTAL_ROLES.includes(user.role)) return null;

  if (mayViewVerificationWhileUnderReview(user, pathname)) return <ApplicantShell>{children}</ApplicantShell>;
  const isStandalone = STANDALONE_PAGES.some(p => pathname.startsWith(p));
  if (isStandalone) return <>{children}</>;

  return (
    <AppShell
      nav={nav}
      topbar={(openMenu) => <BranchTopbar onMenuClick={openMenu} />}
      extra={<SupportBot open={supportOpen} onClose={() => setSupportOpen(false)} />}
    >
      {children}
    </AppShell>
  );
}
