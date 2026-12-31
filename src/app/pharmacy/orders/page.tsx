// src/app/pharmacy/orders/page.tsx

'use client';

import { Suspense } from 'react';
import OrderWorkbench from '@/components/workbench/OrderWorkbench';
import { useTranslation } from 'react-i18next';

export default function PharmacyOrdersPage() {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-tile bg-canvas" />}>
      <OrderWorkbench
        title={t('pOrders.orderOverview', 'Order Overview')}
        listEndpoint="/orders/pharmacy-orders"
        fullRecordHref={(id) => `/pharmacy/orders/${id}`}
      />
    </Suspense>
  );
}
