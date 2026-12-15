// src/app/branch/orders/page.tsx

'use client';

import { Suspense } from 'react';
import OrderWorkbench from '@/components/workbench/OrderWorkbench';

/**
 * The branch manager's version of the same workbench: one component, scoped to
 * the orders this branch can see, with no full-record route of its own yet.
 */
export default function BranchOrdersPage() {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-tile bg-canvas" />}>
      <OrderWorkbench title="Branch orders" listEndpoint="/orders/pharmacy-orders" scopeLabel="Branch · today" loadBranches={false} />
    </Suspense>
  );
}
