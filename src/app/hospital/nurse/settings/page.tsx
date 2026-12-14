'use client';

import { useState, useRef, useEffect } from 'react';
import { Settings, CheckCircle, Pencil, Camera } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { notifySuccess, notifyError } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';

const NAVY  = 'var(--color-action-press)';
const TEAL  = 'var(--color-action)';
const GRADIENT = 'var(--color-action)';

type Tab = 'profile' | 'department' | 'changePassword';

const inputCls =
 'w-full border border-rule rounded-control px-4 text-sm text-ink outline-none ' +
 'focus:ring-2 disabled:bg-tile disabled:text-muted transition-all ' +
 'min-h-11';

const labelCls = 'block text-xs font-bold text-muted uppercase tracking-widest mb-2';

interface NurseProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  specialty: string;
  licenseNumber: string;
  workingHours: string;
  hospitalName: string;
  status: string;
}

const DEFAULT_PROFILE: NurseProfile = {
  name: '', email: '', phone: '', role: 'Registered Nurse',
  specialty: '', licenseNumber: '', workingHours: '', hospitalName: '', status: 'APPROVED',
};

export default function NurseSettingsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [activeTab,  setActiveTab]  = useState<Tab>('profile');
  const [editingProfile, setEditingProfile] = useState(false);
  const [profile,  setProfile]  = useState<NurseProfile>(DEFAULT_PROFILE);
  const [profileForm,  setProfileForm]  = useState({ fullName: '', email: '', phone: '', specialization: '' });
  const [passwordForm,  setPasswordForm]  = useState({ current: '', newPass: '', confirm: '' });
  const [avatarUrl,  setAvatarUrl]  = useState<string | null>(null);
  const [saving,  setSaving]  = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
  if (!hospitalId) return;
  api.get<any>(`/hospitals/${hospitalId}/nurse/profile`)
  .then((res) => {
  const d = res.data ?? {};
  const p: NurseProfile = {
  name:  d.name ?? '',
  email:  d.email ?? '',
  phone:  d.phone ?? '',
  role:  d.role ?? 'Registered Nurse',
  specialty:  d.specialty ?? d.specialization ?? '',
  licenseNumber:d.licenseNumber ?? '',
  workingHours: d.workingHours ?? '',
  hospitalName: d.hospitalName ?? '',
  status:  d.status ?? 'APPROVED',
  };
  setProfile(p);
  setProfileForm({ fullName: p.name, email: p.email, phone: p.phone, specialization: p.specialty });
  })
  .catch(() => {});
  }, [hospitalId]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (file) setAvatarUrl(URL.createObjectURL(file));
  };

  const handleSaveProfile = async () => {
  setSaving(true);
  try {
  await api.patch(`/hospitals/${hospitalId}/nurse/profile`, {
  name:  profileForm.fullName,
  email: profileForm.email,
  phone: profileForm.phone,
  specialty: profileForm.specialization,
  });
  setProfile((p) => ({ ...p, name: profileForm.fullName, email: profileForm.email, phone: profileForm.phone, specialty: profileForm.specialization }));
  setEditingProfile(false);
  notifySuccess('Profile saved');
  } catch (err) {
  notifyError(err, 'Profile could not be saved');
  } finally {
  setSaving(false);
  }
  };

  const initials = profile.name
  ? profile.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
  : '?';

  const tabs: { key: Tab; label: string }[] = [
  { key: 'profile',  label: t('hospital.profile') },
  { key: 'department',  label: t('hospital.department') },
  { key: 'changePassword', label: t('hospital.changePassword') },
  ];

  return (
  <div className="space-y-8">
  {/* Hero header */}
  <div className="rounded-tile px-6 sm:px-10 py-8 sm:py-10 flex items-center justify-between" style={{ background: 'var(--color-wash)' }}>
  <div>
  <h1 className="text-3xl sm:font-display text-[30px] tracking-[-0.02em]" style={{ color: NAVY }}>{t('hospital.settings')}</h1>
  <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--color-action)' }}>{t('hospital.settingsSubtitle')}</p>
  </div>
  <div className="relative opacity-20 shrink-0" style={{ color: NAVY }}>
  <Settings size={72} />
  <div className="absolute -bottom-1 -right-1 bg-tile rounded-full p-1">
  <Pencil size={20} style={{ color: NAVY }} />
  </div>
  </div>
  </div>

  {/* Tabs */}
  <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
  {tabs.map((tab) => (
  <button key={tab.key} onClick={() => setActiveTab(tab.key)}
  className="shrink-0 whitespace-nowrap px-5 py-2 rounded-full text-sm font-semibold transition-all min-h-[38px]"
  style={activeTab === tab.key ? { background: GRADIENT, color: '#fff' } : { background: '#fff', color: 'var(--color-muted)', border: '1px solid #d1d5db' }}>
  {tab.label}
  </button>
  ))}
  </div>

  {/* Body */}
  <div className="flex flex-col lg:flex-row gap-6 items-start">
  {/* Nurse card */}
  <div className="w-full lg:w-72 lg:shrink-0 bg-tile rounded-tile border border-rule shadow-sm p-6 sm:p-7 flex flex-col items-center text-center">
  <div className="relative mb-4">
  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-white text-2xl sm:font-display text-[24px] tracking-[-0.02em] overflow-hidden"
  style={{ background: GRADIENT }}>
  {avatarUrl ? (
  <img src={avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
  ) : initials}
  </div>
  <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Change profile photo"
  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-tile shadow-sm border border-rule flex items-center justify-center hover:bg-canvas transition-colors">
  <Camera size={15} style={{ color: NAVY }} />
  </button>
  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
  </div>
  <p className="font-bold text-base sm:text-lg" style={{ color: NAVY }}>{profile.name || '—'}</p>
  <p className="text-sm text-muted mt-0.5">{profile.role}</p>
  <div className="w-full border-t border-rule my-5" />
  <div className="w-full text-left space-y-4">
  {[
  { label: t('common.email'), value: profile.email, extra: 'break-all', teal: false },
  { label: t('common.phone'), value: profile.phone, extra: '', teal: false },
  { label: t('hospital.hospital'), value: profile.hospitalName, extra: '', teal: true },
  ].map(({ label, value, extra, teal }) => (
  <div key={label}>
  <p className="text-xs font-bold text-muted uppercase tracking-widest mb-0.5">{label}</p>
  <p className={`text-sm ${extra} ${teal ? 'font-semibold' : 'text-ink'}`} style={teal ? { color: TEAL } : {}}>
  {value || '—'}
  </p>
  </div>
  ))}
  </div>
  </div>

  {/* Tab content */}
  <div className="flex-1 w-full space-y-6">
  {/* Profile Tab */}
  {activeTab === 'profile' && (
  <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 sm:p-8">
  <div className="flex items-center justify-between mb-6">
  <h2 className="text-base font-bold" style={{ color: NAVY }}>{t('hospital.profileInfo')}</h2>
  <button onClick={() => setEditingProfile(!editingProfile)}
  className="flex items-center gap-2 px-4 py-2.5 rounded-control text-sm font-semibold text-white transition-all hover:opacity-90 min-h-11"
  style={{ background: GRADIENT }}>
  <Pencil size={14} />
  {editingProfile ? t('hospital.cancel') : t('hospital.editProfile')}
  </button>
  </div>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
  {([
  { label: t('hospital.fullName'),  key: 'fullName'  as const },
  { label: t('common.email'),  key: 'email'  as const },
  { label: t('common.phone'),  key: 'phone'  as const },
  { label: t('hospital.specialization'), key: 'specialization' as const },
  ] as const).map(({ label, key }) => (
  <div key={key}>
  <label className={labelCls}>{label}</label>
  <input type="text" value={profileForm[key]} disabled={!editingProfile}
  onChange={(e) => setProfileForm((p) => ({ ...p, [key]: e.target.value }))}
  className={inputCls} style={{ '--tw-ring-color': TEAL } as React.CSSProperties} />
  </div>
  ))}
  </div>
  {editingProfile && (
  <div className="mt-6 flex justify-end">
  <button onClick={handleSaveProfile} disabled={saving}
  className="w-full sm:w-auto px-8 min-h-11 rounded-control text-white text-sm font-semibold hover:opacity-90 transition-all disabled:opacity-60"
  style={{ background: GRADIENT }}>
  {saving ? t('common.saving') : t('hospital.saveChanges')}
  </button>
  </div>
  )}
  </div>
  )}

  {/* Department Tab */}
  {activeTab === 'department' && (
  <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 sm:p-8">
  <div className="flex items-center justify-between mb-6">
  <h2 className="text-base font-bold" style={{ color: NAVY }}>{t('hospital.departmentDetails')}</h2>
  <span className="flex items-center gap-1.5 text-sm font-semibold text-action">
  <CheckCircle size={15} />
  {t('hospital.approvedStatus')}
  </span>
  </div>
  <div className="space-y-5">
  {[
  { label: t('hospital.specialization'), value: profile.specialty },
  { label: t('hospital.licenseNumber'),  value: profile.licenseNumber },
  { label: t('hospital.hospital'),  value: profile.hospitalName },
  { label: t('hospital.workingHours'),  value: profile.workingHours },
  ].map(({ label, value }) => (
  <div key={label} className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-6 text-sm">
  <span className="sm:w-40 text-muted font-medium shrink-0">{label}</span>
  <span className="font-semibold text-ink">{value || '—'}</span>
  </div>
  ))}
  </div>
  </div>
  )}

  {/* Change Password Tab */}
  {activeTab === 'changePassword' && (
  <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 sm:p-8">
  <h2 className="text-base font-bold mb-6" style={{ color: NAVY }}>{t('hospital.changePassword')}</h2>
  <div className="space-y-5">
  {([
  { label: t('hospital.currentPassword'),  key: 'current' as const },
  { label: t('hospital.newPassword'),  key: 'newPass' as const },
  { label: t('hospital.confirmNewPassword'), key: 'confirm' as const },
  ] as const).map(({ label, key }) => (
  <div key={key}>
  <label className={labelCls}>{label}</label>
  <input type="password" value={passwordForm[key]}
  onChange={(e) => setPasswordForm((p) => ({ ...p, [key]: e.target.value }))}
  className={inputCls} style={{ '--tw-ring-color': TEAL } as React.CSSProperties} />
  </div>
  ))}
  </div>
  <div className="mt-7">
  <button className="w-full sm:w-auto sm:px-10 min-h-11 rounded-control text-white text-sm font-semibold hover:opacity-90 transition-all" style={{ background: GRADIENT }}>
  {t('hospital.confirm')}
  </button>
  </div>
  </div>
  )}
  </div>
  </div>
  </div>
  );
}
