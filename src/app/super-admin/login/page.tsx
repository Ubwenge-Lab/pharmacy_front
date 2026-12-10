'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// The secret-key endpoint (POST /auth/super-admin/login) no longer exists on the backend.
// Super admins sign in with email and password on the normal login page.
export default function SuperAdminLoginPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/login');
  }, [router]);
  return null;
}
