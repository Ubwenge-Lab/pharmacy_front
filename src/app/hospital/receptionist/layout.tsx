'use client';

import { useState } from 'react';
import AppShell from '@/components/shell/AppShell';
import { useHospitalNav } from '@/components/shell/portalNav';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { useHospitalReceptionistUser } from '@/lib/hospital';
import HospitalGuard from '@/components/guards/HospitalGuard';

export default function HospitalReceptionistLayout({ children }: { children: React.ReactNode }) {
  const { userName, roleLabel, hospitalName } = useHospitalReceptionistUser();

  const nav = useHospitalNav('receptionist', { userName, roleLabel });

  return (
    <HospitalGuard allowedRole="RECEPTIONIST">
      <AppShell
        nav={nav}
        topbar={(openMenu) => (
          <HospitalTopbar userName={userName} roleLabel={roleLabel} hospitalName={hospitalName} onMenuClick={openMenu} notificationsHref="/hospital/receptionist/notifications" />
        )}
      >
        {children}
      </AppShell>
    </HospitalGuard>
  );
}
