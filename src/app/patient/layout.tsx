// src/app/patient/layout.tsx
'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { withNext } from '@/lib/safeNext';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import AppShell from '@/components/shell/AppShell';
import { usePatientNav } from '@/components/shell/portalNav';
import ConsentCodeListener from '@/components/patient/ConsentCodeListener';
import PatientTopbar from '@/components/patient/PatientTopbar';

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const nav = usePatientNav();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      // Signed out: go to sign-in and come back here afterwards (withNext only keeps safe in-app paths).
      router.replace(withNext('/login', `${pathname || '/patient/dashboard'}${window.location.search}`));
    } else if (user.role !== 'PATIENT') {
      router.push('/login');
    }
  }, [user, loading, router, pathname]);

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-canvas">
        <LoadingSpinner variant="gate" />
      </div>
    );
  }

  if (!user || user.role !== 'PATIENT') return null;

  return (
    <>
      <AppShell nav={nav} topbar={(openMenu) => <PatientTopbar onMenuClick={openMenu} />}>{children}</AppShell>
      <ConsentCodeListener />
    </>
  );
}
