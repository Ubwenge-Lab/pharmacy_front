import SystemAdminShell from '@/components/system-admin/SystemAdminShell';
import { adminMetadata, adminViewport } from '@/lib/adminPwa';

export const metadata = adminMetadata;
export const viewport = adminViewport;

export default function SystemAdminLayout({ children }: { children: React.ReactNode }) {
  return <SystemAdminShell>{children}</SystemAdminShell>;
}
