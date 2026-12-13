// src/app/patient/layout.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import PatientSidebar from '@/components/patient/PatientSidebar';
import PatientTopbar from '@/components/patient/PatientTopbar';

/**
 * Patient frame — the same shell as the other portals: 236px labelled rail that
 * collapses to 64px and is remembered, a top bar that shows the person rather
 * than the login email, and a content column that fills the viewport.
 *
 * It previously used its own 216px rail and a 1120px content cap, which is why
 * the patient area read as a different product from the hospital and staff
 * portals.
 */

const COLLAPSE_KEY = 'evuze.patient.rail';

export default function PatientLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'PATIENT')) router.push('/login');
  }, [user, loading, router]);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1');
  }, []);

  const toggleCollapse = () => {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });
  };

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-canvas">
        <LoadingSpinner />
      </div>
    );
  }

  if (!user || user.role !== 'PATIENT') return null;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <PatientSidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className={`app-main flex min-h-screen flex-col ${collapsed ? 'is-collapsed' : ''}`}>
        <PatientTopbar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-4 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
