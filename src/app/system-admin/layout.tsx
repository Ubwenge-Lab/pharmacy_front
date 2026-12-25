'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/shell/AppShell';
import { useSystemAdminNav } from '@/components/shell/portalNav';
import SystemAdminTopbar from '@/components/system-admin/SystemAdminTopbar';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

export default function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const nav = useSystemAdminNav();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'SYSTEM_ADMIN')) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <LoadingSpinner variant="gate" />
    </div>
  );

  if (!user || user.role !== 'SYSTEM_ADMIN') return null;

  return (
    <div data-theme-scope>
      <AppShell nav={nav} contentClassName="mx-auto max-w-7xl" topbar={(openMenu) => <SystemAdminTopbar onMenuClick={openMenu} />}>
        {children}
      </AppShell>
    </div>
  );
}
