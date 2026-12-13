'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import StaffSidebar from '@/components/staff/StaffSidebar';
import StaffTopbar from '@/components/staff/StaffTopbar';
import SupportBot from '@/components/shared/SupportBot';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import './shell.css';

const STAFF_ROLES = ['PHARMACIST', 'CASHIER', 'NURSE'];
const STANDALONE_PAGES = ['/staff/change-password'];
const COLLAPSE_KEY = 'staff.sidebar.collapsed';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });

  // persistence is a side effect of the state, not part of computing it
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* private mode — the choice just will not survive a reload */
    }
  }, [collapsed]);

  const toggleCollapsed = () => setCollapsed((prev) => !prev);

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
        <LoadingSpinner />
      </div>
    );
  }

  if (!user || !STAFF_ROLES.includes(user.role)) return null;

  const isStandalone = STANDALONE_PAGES.some((p) => pathname.startsWith(p));
  if (isStandalone) return <>{children}</>;

  return (
    <div className="min-h-screen bg-canvas">
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      <StaffSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
      />

      <SupportBot open={supportOpen} onOpen={() => setSupportOpen(true)} onClose={() => setSupportOpen(false)} />

      <div className={`staff-main min-w-0 transition-[margin] duration-300 ${collapsed ? 'is-collapsed' : ''}`}>
        <StaffTopbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="px-4 py-3 lg:px-6 lg:py-4">{children}</main>
      </div>
    </div>
  );
}
