'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs } from '@/components/ui';
import AuditTable from '@/components/super-admin/AuditTable';

type TabCategory = 'ALL' | 'AUTH' | 'SYSTEM' | 'PHARMACY';

export default function AuditPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabCategory>('ALL');

  const tabs = [
    { id: 'ALL', label: t('superAdmin.audit.tabs.all') || 'Everything' },
    { id: 'AUTH', label: t('superAdmin.audit.tabs.auth') || 'Sign-ins' },
    { id: 'SYSTEM', label: t('superAdmin.audit.tabs.system') || 'System' },
    { id: 'PHARMACY', label: t('superAdmin.audit.tabs.pharmacy') || 'Pharmacies' },
  ];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
          {t('superAdmin.audit.pageTitle') || 'Audit trail'}
        </h1>
        <p className="mt-0.5 text-[11.5px] text-muted">
          {t('superAdmin.audit.pageSubtitle') || 'Every privileged action, who took it, and whether it worked.'}
        </p>
      </div>

      <Tabs items={tabs} value={activeTab} onChange={(id) => setActiveTab(id as TabCategory)} />

      <AuditTable category={activeTab} />
    </div>
  );
}
