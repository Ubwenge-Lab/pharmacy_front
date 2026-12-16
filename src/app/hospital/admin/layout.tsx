'use client';

import { useState } from 'react';
import AppShell from '@/components/shell/AppShell';
import { useHospitalNav } from '@/components/shell/portalNav';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { useHospitalAdminUser } from '@/lib/hospital';
import HospitalGuard from '@/components/guards/HospitalGuard';

export default function HospitalAdminLayout({ children }: { children: React.ReactNode }) {
  const { userName, roleLabel, hospitalName } = useHospitalAdminUser();

  const nav = useHospitalNav('admin', { userName, roleLabel });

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
