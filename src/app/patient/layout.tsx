'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import SupportBot from '@/components/shared/SupportBot';
import { PatientNav, PatientTopbar } from '@/components/patient/PatientShell';

/**
 * Patient frame. Composed here rather than in the page so all eleven screens
 * share one gutter, one width cap and one set of nav.
 *
 * Widths: phones run edge-to-edge with 16px gutters (the screen is the card).
 * From lg the rail takes 216px and content is capped at 1120px so order and
 * cart tables do not stretch to 1900px on a wide monitor.
 */
export default function PatientLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'PATIENT')) {
      router.push('/login');
    }
  }, [user, loading, router]);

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
      <div className="lg:flex">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[216px] border-r border-rule bg-tile lg:block">
          <PatientNav variant="rail" />
        </aside>

        <div className="min-w-0 flex-1 lg:pl-[216px]">
          <PatientTopbar />
          <main className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-4 lg:px-8 lg:pb-12 lg:pt-7">{children}</main>
        </div>
      </div>

      <PatientNav variant="tabs" />
      <SupportBot />
    </div>
  );
}
