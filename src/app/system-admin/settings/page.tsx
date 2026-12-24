'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Cog6ToothIcon } from '@heroicons/react/24/outline';
import LoadingSpinner from '@/components/shared/LoadingSpinner';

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

  if (loading) return <LoadingSpinner />;

  return (
  <div className="space-y-6">
  <div className="flex items-center gap-3 mb-6">
  <div className="p-2 bg-canvas rounded-control">
  <Cog6ToothIcon className="w-6 h-6 text-muted" />
  </div>
  <div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink">Platform Settings</h1>
  <p className="text-sm text-muted">
  Manage global configuration and customer care information.
  </p>
  </div>
  </div>

  <div className="bg-tile rounded-tile p-6 shadow-sm border border-rule max-w-2xl">
  <h2 className="text-lg font-semibold text-ink mb-4">Customer Care Info</h2>
  <form onSubmit={handleSubmit} className="space-y-4">
  <div>
  <label className="block text-sm font-medium text-ink mb-1">
  Support Team Name
  </label>
  <input
  type="text"
  name="supportName"
  value={formData.supportName}
  onChange={handleChange}
  placeholder="e.g. Evuze Customer Care"
  className="w-full px-4 py-2 bg-canvas border border-rule rounded-control focus:ring-2 focus:ring-action/30 outline-none transition-all"
  />
  </div>
  <div>
  <label className="block text-sm font-medium text-ink mb-1">
  Support Email
  </label>
  <input
  type="email"
  name="supportEmail"
  value={formData.supportEmail}
  onChange={handleChange}
  placeholder="e.g. support@evuze.rw"
  className="w-full px-4 py-2 bg-canvas border border-rule rounded-control focus:ring-2 focus:ring-action/30 outline-none transition-all"
  />
  </div>
  <div>
  <label className="block text-sm font-medium text-ink mb-1">
  Support Phone Number
  </label>
  <input
  type="text"
  name="supportPhone"
  value={formData.supportPhone}
  onChange={handleChange}
  placeholder="e.g. +256 800 000 000"
  className="w-full px-4 py-2 bg-canvas border border-rule rounded-control focus:ring-2 focus:ring-action/30 outline-none transition-all"
  />
  </div>
 
  <div className="pt-4 flex justify-end">
  <button
  type="submit"
  disabled={saving}
  className="px-6 py-2 bg-action hover:bg-action-press text-white font-medium rounded-control transition-colors shadow-sm shadow-action/20 disabled:opacity-50"
  >
  {saving ? 'Saving...' : 'Save Settings'}
  </button>
  </div>
  </form>
  </div>
  </div>
  );
}
