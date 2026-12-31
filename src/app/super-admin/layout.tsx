'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/shell/AppShell';
import { useSuperAdminNav } from '@/components/shell/portalNav';
import SuperAdminTopbar from '@/components/super-admin/SuperAdminTopbar';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import SupportBot from '@/components/shared/SupportBot';

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const nav = useSuperAdminNav();
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'SUPER_ADMIN')) {
      router.push('/login');
    }
  }, [user, loading, router]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-canvas">
      <LoadingSpinner variant="gate" />
    </div>
  );

  if (!user || user.role !== 'SUPER_ADMIN') return null;

  return (
    <div data-theme-scope>
      <AppShell
        nav={nav}
        contentClassName="mx-auto max-w-7xl"
        topbar={(openMenu) => <SuperAdminTopbar onMenuClick={openMenu} />}
        extra={<SupportBot open={supportOpen} onOpen={() => setSupportOpen(true)} onClose={() => setSupportOpen(false)} />}
      >
        {children}
      </AppShell>
    </div>
  );
}
