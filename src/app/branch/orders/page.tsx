// src/app/branch/orders/page.tsx

'use client';

import { Suspense } from 'react';
import OrderWorkbench from '@/components/workbench/OrderWorkbench';
import { useTranslation } from 'react-i18next';

/**
 * The branch manager's version of the same workbench: one component, scoped to
 * the orders this branch can see, with no full-record route of its own yet.
 */
export default function BranchOrdersPage() {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-tile bg-canvas" />}>
      <OrderWorkbench title={t('pOrders.branchOrders', 'Branch orders')} listEndpoint="/orders/pharmacy-orders" scopeLabel={t('pOrders.branchToday', 'Branch · today')} loadBranches={false} />
    </Suspense>
  );
}
