'use client';

import { useState } from 'react';
import HospitalSidebar from '@/components/hospital/HospitalSidebar';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';
import HospitalTopbar from '@/components/hospital/HospitalTopbar';
import { useHospitalAdminUser } from '@/lib/hospital';
import HospitalGuard from '@/components/guards/HospitalGuard';

export default function HospitalAdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { collapsed, toggle: toggleCollapsed } = useSidebarCollapsed();
  const { userName, roleLabel, hospitalName } = useHospitalAdminUser();

  return (
  <HospitalGuard allowedRole="HOSPITAL_ADMIN">
  <div className="flex min-h-screen bg-canvas">
  {sidebarOpen && (
  <div
  className="fixed inset-0 bg-black/50 z-30 lg:hidden"
  onClick={() => setSidebarOpen(false)}
  />
  )}
  <HospitalSidebar
  portalType="admin"
  open={sidebarOpen}
  onClose={() => setSidebarOpen(false)}
  collapsed={collapsed}
  onToggleCollapse={toggleCollapsed}
  />
  <div className={`app-main min-w-0 flex-1 ${collapsed ? 'is-collapsed' : ''}`}>
  <HospitalTopbar
  userName={userName}
  roleLabel={roleLabel}
  hospitalName={hospitalName}
  onMenuClick={() => setSidebarOpen(true)}
  />
  <main className="p-4 lg:p-6">{children}</main>
  </div>
  </div>
  </HospitalGuard>
  );
}
