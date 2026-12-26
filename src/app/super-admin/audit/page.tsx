import { redirect } from 'next/navigation';

// The platform-wide audit-log browser now lives in the System admin portal (/system-admin/audit-logs).
// Anyone who still has the old address (bookmark, old link) lands on the dashboard of the portal they are in.
export default function SuperAdminAuditMoved() {
  redirect('/super-admin/dashboard');
}
