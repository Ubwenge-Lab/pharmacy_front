'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AppShell from '@/components/shell/AppShell';
import { useStaffNav } from '@/components/shell/portalNav';
import StaffTopbar from '@/components/staff/StaffTopbar';
import SupportBot from '@/components/shared/SupportBot';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

const STAFF_ROLES = ['PHARMACIST', 'CASHIER', 'NURSE'];
const STANDALONE_PAGES = ['/staff/change-password'];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const nav = useStaffNav();
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || !STAFF_ROLES.includes(user.role)) {
      router.push('/login');
      return;
    }
    const isStandalone = STANDALONE_PAGES.some((p) => pathname.startsWith(p));
    if (user.requiresPasswordChange && !isStandalone) {
      router.push('/staff/change-password');
    }
  }, [user, loading, router, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingSpinner variant="gate" />
      </div>
    );
  }

  if (!user || !STAFF_ROLES.includes(user.role)) return null;

  const isStandalone = STANDALONE_PAGES.some((p) => pathname.startsWith(p));
  if (isStandalone) return <>{children}</>;

  return (
    <AppShell
      nav={nav}
      topbar={(openMenu) => <StaffTopbar onMenuClick={openMenu} />}
      extra={<SupportBot open={supportOpen} onOpen={() => setSupportOpen(true)} onClose={() => setSupportOpen(false)} />}
    >
      {children}
    </AppShell>
  );
}
