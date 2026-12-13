// src/app/pharmacy/orders/page.tsx

'use client';

import { Suspense } from 'react';
import OrderWorkbench from '@/components/workbench/OrderWorkbench';

export default function PharmacyOrdersPage() {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-tile bg-canvas" />}>
      <OrderWorkbench
        title="Order Overview"
        listEndpoint="/orders/pharmacy-orders"
        fullRecordHref={(id) => `/pharmacy/orders/${id}`}
      />
    </Suspense>
  );
}
