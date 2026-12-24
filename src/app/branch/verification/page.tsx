'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import VerificationChecklist from '@/components/verification/VerificationChecklist';

// Only the branch manager holds the branch's documents (the API answers 404 to counter staff).
export default function BranchVerificationPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const allowed = user?.role === 'BRANCH_MANAGER';

  useEffect(() => {
    if (!loading && !allowed) router.replace('/branch/pos');
  }, [loading, allowed, router]);

  if (loading || !allowed) return null;
  return <VerificationChecklist />;
}
