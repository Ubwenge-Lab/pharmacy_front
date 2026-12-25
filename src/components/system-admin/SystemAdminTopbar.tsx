'use client';

import AdminTopbar from '@/components/shell/AdminTopbar';

/** The system admin top bar is the shared admin bar; kept as a named entry so the layout stays readable. */
export default function SystemAdminTopbar({ onMenuClick }: { onMenuClick?: () => void }) {
  return <AdminTopbar portal="system" onMenuClick={onMenuClick} />;
}
