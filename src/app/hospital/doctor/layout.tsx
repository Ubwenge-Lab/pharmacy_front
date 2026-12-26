// src/app/hospital/doctor/layout.tsx
'use client';

import { useState, useEffect } from 'react';
import AppShell from '@/components/shell/AppShell';
import { useHospitalNav } from '@/components/shell/portalNav';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { api } from '@/lib/api';
import { getCachedUser, isAuthenticated } from '@/lib/auth';
import HospitalGuard from '@/components/guards/HospitalGuard';
import { useTranslation } from 'react-i18next';

// Doctor name and specialisation come from GET /api/doctors/dashboard.
// The login response caches { id, email, role, hospitalId, hospitalName }
// but no firstName/lastName, so we fetch them here.

interface DoctorDashboardMeta {
  doctorName: string | null;
  specialization: string;
  hospitalName: string | null;
}

export default function HospitalDoctorLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [apiName, setUserName] = useState('');
  const [apiRole, setRoleLabel] = useState('');
  const userName = apiName || t('hospital.doctor', 'Doctor');
  const roleLabel = apiRole || t('hospital.doctor', 'Doctor');
  const [hospitalName, setHospitalName] = useState('');

  useEffect(() => {
  if (!isAuthenticated()) return;

  // hospitalName is available immediately from the cached login response
  const cached = getCachedUser() as any;
  if (cached?.hospitalName) setHospitalName(cached.hospitalName);

  // Fetch doctor name and specialisation from the new dashboard endpoint
  api.get<DoctorDashboardMeta>('/doctors/dashboard')
  .then((res) => {
  if (res.data.doctorName) setUserName(res.data.doctorName);
  if (res.data.specialization) setRoleLabel(res.data.specialization);
  if (res.data.hospitalName) setHospitalName(res.data.hospitalName);
  })
  .catch(() => {
  // Silently fall back to defaults — layout must always render
  });
  }, []);

  const nav = useHospitalNav('doctor', { userName, roleLabel });

  return (
    <HospitalGuard allowedRole="DOCTOR">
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
