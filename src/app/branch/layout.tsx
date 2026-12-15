'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import BranchSidebar from '@/components/branch/BranchSidebar';
import BranchTopbar from '@/components/branch/BranchTopbar';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import SupportBot from '@/components/shared/SupportBot';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';

const STANDALONE_PAGES = ['/branch/pending-approval', '/branch/change-password'];
// Mirrored in src/middleware.tsx — keep both in sync
const BRANCH_PORTAL_ROLES = ['BRANCH_MANAGER', 'PHARMACIST', 'CASHIER', 'NURSE'];

export default function BranchLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();

  useEffect(() => {
  if (loading) return;
  if (!user || !BRANCH_PORTAL_ROLES.includes(user.role)) { router.push('/login'); return; }
  const isStandalone = STANDALONE_PAGES.some(p => pathname.startsWith(p));
  if (user.requiresPasswordChange && !isStandalone) {
  router.push('/branch/change-password');
  return;
  }
  const branchStatus = user.branchStatus;
  if ((branchStatus === 'INVITED' || branchStatus === 'PENDING') && !isStandalone) {
  router.push('/branch/pending-approval');
  }
  }, [user, loading, router, pathname]);

  if (loading) {
  return (
  <div className="min-h-screen flex items-center justify-center">
  <LoadingSpinner />
  </div>
  );
  }

  if (!user || !BRANCH_PORTAL_ROLES.includes(user.role)) return null;

  const isStandalone = STANDALONE_PAGES.some(p => pathname.startsWith(p));
  if (isStandalone) return <>{children}</>;

  return (
  <div className="min-h-screen bg-canvas">
  {sidebarOpen && (
  <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
  )}
  <BranchSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onOpenSupport={() => setSupportOpen(true)} collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
  <div className={`app-main min-w-0 transition-[margin] duration-[160ms] ease-out ${collapsed ? 'is-collapsed' : ''}`}>
  <BranchTopbar onMenuClick={() => setSidebarOpen(true)} />
  <main className="px-4 py-3 lg:px-6 lg:py-4">{children}</main>
  </div>
  <SupportBot open={supportOpen} onClose={() => setSupportOpen(false)} />
  </div>
  );
}
