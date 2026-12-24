'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Button, Field, Input, Skeleton } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';

export default function SystemAdminSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
  supportEmail: '',
  supportPhone: '',
  supportName: '',
  });

  useEffect(() => {
  const fetchSettings = async () => {
  try {
  const { data } = await api.get('/support/tickets/settings');
  if (data) {
  setFormData({
  supportEmail: data.supportEmail || '',
  supportPhone: data.supportPhone || '',
  supportName: data.supportName || '',
  });
  }
  } catch (error) {
  toast.error('Failed to load settings');
  } finally {
  setLoading(false);
  }
  };
  fetchSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setSaving(true);
  try {
  await api.put('/super-admin/settings', formData);
  toast.success('Settings saved successfully');
  } catch (error) {
  toast.error('Failed to save settings');
  } finally {
  setSaving(false);
  }
  };

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading settings">
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-72 w-full max-w-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Account"
        title="Platform settings"
        lede="Manage global configuration and customer care information."
      />

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-4 rounded-tile border border-rule bg-tile p-5">
        <h2 className="font-display text-[18px] text-ink">Customer care info</h2>
        <Field id="supportName" label="Support team name">
          <Input id="supportName" type="text" name="supportName" value={formData.supportName} onChange={handleChange} placeholder="e.g. E-Vuze Customer Care" autoComplete="organization" />
        </Field>
        <Field id="supportEmail" label="Support email">
          <Input id="supportEmail" type="email" name="supportEmail" value={formData.supportEmail} onChange={handleChange} placeholder="e.g. support@evuze.rw" autoComplete="email" />
        </Field>
        <Field id="supportPhone" label="Support phone number">
          <Input id="supportPhone" type="tel" name="supportPhone" value={formData.supportPhone} onChange={handleChange} placeholder="e.g. +250 788 000 000" autoComplete="tel" />
        </Field>
        <div className="flex justify-end pt-2">
          <Button type="submit" loading={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}
