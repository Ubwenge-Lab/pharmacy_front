'use client';

import { useState } from 'react';
import AppShell from '@/components/shell/AppShell';
import { useHospitalNav } from '@/components/shell/portalNav';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { useHospitalNurseUser } from '@/lib/hospital';
import HospitalGuard from '@/components/guards/HospitalGuard';

export default function HospitalNurseLayout({ children }: { children: React.ReactNode }) {
  const { userName, roleLabel, hospitalName } = useHospitalNurseUser();

  const nav = useHospitalNav('nurse', { userName, roleLabel });

  return (
    <HospitalGuard allowedRole="NURSE">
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
