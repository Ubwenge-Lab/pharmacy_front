'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';
import PharmacySidebar from '@/components/pharmacy/PharmacySidebar';
import PharmacyTopbar from '@/components/pharmacy/PharmacyTopbar';
import SupportBot from '@/components/shared/SupportBot';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { cn } from '@/components/ui';

export default function PharmacyLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [supportOpen, setSupportOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push('/login'); return; }
    if (user.role !== 'PHARMACY') { router.push('/login'); return; }
    if (user.pharmacyStatus === 'PENDING') { router.push('/pending-approval'); return; }
    if (user.pharmacyStatus === 'REJECTED') { router.push('/pharmacy-rejected'); return; }
    if (user.pharmacyStatus !== 'APPROVED') { router.push('/login'); return; }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <LoadingSpinner />
      </div>
    );
  }

  if (!user || user.role !== 'PHARMACY' || user.pharmacyStatus !== 'APPROVED') return null;

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Mobile scrim */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <PharmacySidebar
        onOpenSupport={() => setSupportOpen(true)}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />

      <SupportBot open={supportOpen} onOpen={() => setSupportOpen(true)} onClose={() => setSupportOpen(false)} />

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-[margin] duration-200',
          collapsed ? 'lg:ml-[68px]' : 'lg:ml-[236px]',
        )}
      >
        <PharmacyTopbar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-auto px-4 pb-20 pt-4 lg:px-6 lg:pb-16 lg:pt-5">
          <div className="mx-auto max-w-[1180px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
