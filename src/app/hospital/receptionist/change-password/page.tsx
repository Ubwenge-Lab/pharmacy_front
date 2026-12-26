//src/app/hospital/receptionist/change-password/page.tsx

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/shell/PageHeader';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';
import { Panel } from '@/components/ui';

export default function HospitalReceptionistChangePasswordPage() {
  const { t } = useTranslation();
  // Remounting the form clears it after a successful change.
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 lg:p-6">
      <PageHeader
        eyebrow={t('hosB.accountSecurity', 'Account security')}
        title={t('hospital.changePasswordTitle', 'Change password')}
        lede={t('hospital.changePasswordSubtitle', 'Your other devices are signed out when it changes.')}
      />
      <Panel className="p-4">
        <PasswordChangeForm
          key={formKey}
          submitLabel={t('hospital.updatePassword', 'Update password')}
          onDone={() => setFormKey((k) => k + 1)}
          onCancel={() => setFormKey((k) => k + 1)}
        />
      </Panel>
    </div>
  );
}
