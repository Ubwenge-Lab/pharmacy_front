'use client';

import PageHeader from '@/components/shell/PageHeader';
import { EmptyState } from '@/components/ui';

/**
 * Hospital stock has no backend endpoint yet (pharmacy stock lives under
 * /medications/pharmacy/my-medications and is not hospital-scoped). The old
 * page showed hard-coded demo items and a fake quantity edit; both are gone
 * rather than presented as live data.
 */
export default function HospitalAdminInventoryPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow="Hospital admin - inventory"
        title="Inventory"
        lede="Hospital stock of drugs, supplies and equipment, with reorder limits and expiry."
        facts={[
          { label: 'Items tracked', value: 'Not recorded' },
          { label: 'Low stock', value: 'Not recorded' },
          { label: 'Expiring', value: 'Not recorded' },
        ]}
      />

      <div className="overflow-hidden rounded-tile border border-rule bg-tile p-4">
        <EmptyState
          title="No hospital stock is recorded yet."
          description="Hospital-level inventory is not connected to a data source, so no quantities, reorder limits or expiry dates are shown. Pharmacy stock is managed from the pharmacy inventory page."
        />
      </div>
    </div>
  );
}
