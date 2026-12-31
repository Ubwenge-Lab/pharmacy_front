'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ApplicantShell from '@/components/verification/ApplicantShell';
import { mayViewVerificationWhileUnderReview } from '@/lib/applicantAccess';
import AppShell from '@/components/shell/AppShell';
import { useHospitalNav } from '@/components/shell/portalNav';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { useHospitalAdminUser } from '@/lib/hospital';
import HospitalGuard from '@/components/guards/HospitalGuard';

export default function HospitalAdminLayout({ children }: { children: React.ReactNode }) {
  const { userName, roleLabel, hospitalName } = useHospitalAdminUser();
  const { user, loading } = useAuth();
  const pathname = usePathname();

  const nav = useHospitalNav('admin', { userName, roleLabel });

  // A hospital still under review may reach its own document checklist, nothing else.
  if (!loading && mayViewVerificationWhileUnderReview(user, pathname)) {
    return <ApplicantShell>{children}</ApplicantShell>;
  }

  return (
    <HospitalGuard allowedRole="HOSPITAL_ADMIN">
      <AppShell
        nav={nav}
        topbar={(openMenu) => (
          <HospitalTopbar userName={userName} roleLabel={roleLabel} hospitalName={hospitalName} onMenuClick={openMenu} />
        )}
      >
        {children}
      </AppShell>
    </HospitalGuard>
  );
}
