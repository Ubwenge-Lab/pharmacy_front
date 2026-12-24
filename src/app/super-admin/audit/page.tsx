'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import AuditTable from '@/components/super-admin/AuditTable';

type TabCategory = 'ALL' | 'AUTH' | 'SYSTEM' | 'PHARMACY';

export default function AuditPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabCategory>('ALL');

  const tabs = [
    { id: 'ALL', label: t('superAdmin.audit.tabs.all', 'Everything') },
    { id: 'AUTH', label: t('superAdmin.audit.tabs.auth', 'Sign-ins') },
    { id: 'SYSTEM', label: t('superAdmin.audit.tabs.system', 'System') },
    { id: 'PHARMACY', label: t('superAdmin.audit.tabs.pharmacy', 'Pharmacies') },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform"
        title={t('superAdmin.audit.pageTitle', 'Audit trail')}
        lede={t('superAdmin.audit.pageSubtitle', 'Every privileged action, who took it, and whether it worked.')}
      />

      <Tabs items={tabs} value={activeTab} onChange={(id) => setActiveTab(id as TabCategory)} />

      <AuditTable category={activeTab} />
    </div>
  );
}
