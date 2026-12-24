'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { counterGate } from '@/lib/cashierAccess';

/** Role gate for /cashier plus the safe-area frame. UX only; the API enforces roles. */
export default function CashierGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const gate = loading ? null : counterGate(user);

  useEffect(() => {
    if (gate?.kind === 'redirect') router.replace(gate.to);
  }, [gate, router]);

  if (loading || !gate || gate.kind !== 'allow') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <LoadingSpinner variant="gate" />
      </div>
    );
  }

  return <div className="counter-safe">{children}</div>;
}
