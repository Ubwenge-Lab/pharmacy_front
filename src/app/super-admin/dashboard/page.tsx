'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { OverviewBento, type OverviewAnalytics, type PendingItem } from '@/components/super-admin/OverviewBento';

/**
 * The dashboard is an overview, not a workspace: it shows the state of the platform and
 * sends you to the queue where the work happens. The old page duplicated the approval
 * flow here - two modals, approve and reject handlers, and a location check - which meant
 * two places could perform the same irreversible action.
 */

interface PendingPharmacy {
  id: string;
  name?: string;
  createdAt?: string;
  representativeName?: string;
}

interface PendingBranch {
  id: string;
  name?: string;
  address?: string;
}

export default function SuperAdminDashboardPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [analytics, setAnalytics] = useState<OverviewAnalytics | null>(null);
  const [pendingPharmacies, setPendingPharmacies] = useState<PendingPharmacy[]>([]);
  const [pendingBranches, setPendingBranches] = useState<PendingBranch[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsRes, pharmaciesRes, branchesRes] = await Promise.all([
        api.get('/super-admin/analytics'),
        api.get('/super-admin/pharmacies/pending').catch(() => ({ data: [] })),
        api.get('/super-admin/branches/pending').catch(() => ({ data: [] })),
      ]);

      setAnalytics(analyticsRes.data);

      const pharmRaw = Array.isArray(pharmaciesRes.data) ? pharmaciesRes.data : pharmaciesRes.data?.data;
      const branchRaw = Array.isArray(branchesRes.data) ? branchesRes.data : branchesRes.data?.data;
      setPendingPharmacies(Array.isArray(pharmRaw) ? pharmRaw : []);
      setPendingBranches(Array.isArray(branchRaw) ? branchRaw : []);
    } catch {
      toast.error('Could not load the overview');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="py-16 text-center text-[11.5px] text-muted">Loading overview…</p>;
  }

  if (!analytics) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-4">
        <p className="text-[12px] text-alert">The overview could not be loaded.</p>
        <button
          onClick={load}
          className="mt-2 text-[11.5px] font-semibold text-action underline underline-offset-2"
        >
          Try again
        </button>
      </div>
    );
  }

  const items: PendingItem[] = [
    ...pendingPharmacies.map((p) => ({
      id: p.id,
      name: p.name || 'Unnamed pharmacy',
      subtitle: p.createdAt
        ? `Submitted ${new Date(p.createdAt).toLocaleDateString()}`
        : p.representativeName,
    })),
    ...pendingBranches.map((b) => ({
      id: `br-${b.id}`,
      name: b.name || 'Unnamed branch',
      subtitle: b.address || 'Branch awaiting approval',
    })),
  ];

  const firstName = (user?.email ?? '').split('@')[0]?.split(/[._-]/)[0] ?? 'there';
  const displayName = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : 'there';

  return (
    <OverviewBento
      analytics={analytics}
      userName={displayName}
      pendingPharmacies={items.filter((i) => !i.id.startsWith('br-'))}
      pendingBranches={items.filter((i) => i.id.startsWith('br-')).map((i) => ({ ...i, id: i.id.replace('br-', '') }))}
      onReviewPharmacy={(id) => router.push(`/super-admin/pharmacies/${id}`)}
      onReviewBranch={() => router.push('/super-admin/pharmacies')}
    />
  );
}
