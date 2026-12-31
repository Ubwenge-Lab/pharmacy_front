'use client';

import AdminTopbar from '@/components/shell/AdminTopbar';

/** The super admin top bar is the shared admin bar; kept as a named entry so the layout stays readable. */
export default function SuperAdminTopbar({ onMenuClick }: { onMenuClick?: () => void }) {
  return <AdminTopbar portal="super" onMenuClick={onMenuClick} />;
}
