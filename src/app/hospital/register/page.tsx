'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import LocationPicker from '@/components/shared/LocationPicker';
import {
  EnvelopeIcon, LockClosedIcon, UserIcon, PhoneIcon,
  BuildingOffice2Icon, EyeIcon, EyeSlashIcon, MapPinIcon,
  ClockIcon, UserGroupIcon, ShieldCheckIcon,
} from '@heroicons/react/24/outline';

export default function HospitalRegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [form, setForm] = useState({
  email: '', password: '', confirmPassword: '',
  hospitalName: '', representativeName: '', phone: '',
  address: '', dateOfIncorporation: '',
  rdbCertificate: '', hospitalLicense: '', businessRegistration: '',
  latitude: undefined as number | undefined,
  longitude: undefined as number | undefined,
  });

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (form.password !== form.confirmPassword) {
  toast.error('Passwords do not match'); return;
  }
  if (form.password.length < 8) {
  toast.error('Password must be at least 8 characters'); return;
  }
  if (form.latitude === undefined || form.longitude === undefined) {
  toast.error('Please pin your hospital location on the map before submitting.');
  return;
  }

  setLoading(true);
  try {
  const res = await api.post('/auth/register/hospital', form);
  toast.success(res.data.message || 'Hospital application submitted for review.');
  router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally {
  setLoading(false);
  }
  };

  const inputCls = 'w-full pl-11 pr-4 py-2.5 border border-rule rounded-control focus:border-action outline-none transition-all text-ink text-sm';
  const labelCls = 'block text-xs font-semibold text-ink mb-1';

  const sidebarFeatures = [
  { icon: MapPinIcon, title: 'Reach more patients', desc: 'Get listed across the E-Vuze healthcare network.' },
  { icon: ClockIcon, title: 'Save administrative time', desc: 'Manage staff, appointments, and inventory in one place.' },
  { icon: UserGroupIcon, title: 'Connect care teams', desc: 'Doctors, nurses, and admins working from one portal.' },
  { icon: ShieldCheckIcon, title: 'Secure & compliant', desc: 'Patient data handled with the same standards as our pharmacy network.' },
  ];

  return (
  <div className="min-h-screen flex relative">
  {/* LEFT PANEL */}
  <div className="hidden lg:flex lg:w-5/12 bg-action-press p-10 flex-col justify-between text-white">
  <div>
  <div className="mb-8">
  <h1 className="font-display text-[24px] tracking-[-0.02em] mb-1">E-Vuze</h1>
  <p className="text-white/70 text-sm">Healthcare Platform</p>
  </div>
  <div className="mb-8">
  <h2 className="font-display text-[24px] tracking-[-0.02em] mb-3">Register your hospital</h2>
  <p className="text-white/70 text-sm leading-relaxed">
  Join the E-Vuze network and give your doctors, nurses, and admin staff a single platform to manage care.
  </p>
  </div>
  <div className="space-y-4">
  {sidebarFeatures.map(({ icon: Icon, title, desc }) => (
  <div key={title} className="flex items-start gap-3">
  <Icon className="w-5 h-5 shrink-0 mt-0.5 text-white/70" />
  <div>
  <h3 className="font-semibold text-sm mb-0.5">{title}</h3>
  <p className="text-white/70 text-xs">{desc}</p>
  </div>
  </div>
  ))}
  </div>
  </div>
  <p className="text-white/70 text-xs">© {new Date().getFullYear()} E-Vuze</p>
  </div>

  {/* RIGHT PANEL */}
  <div className="w-full lg:w-7/12 flex flex-col bg-canvas h-screen overflow-hidden">
  <div className="px-8 pt-6 pb-3 bg-canvas shrink-0">
  <h2 className="font-display text-[19px] tracking-[-0.01em] text-ink">Hospital Registration</h2>
  <p className="text-muted text-sm mt-1">Submit your hospital&apos;s details for review and onboarding.</p>
  </div>

  <div className="flex-1 overflow-y-auto px-8 pb-8">
  <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
  <div className="bg-wash border border-action/30 rounded-control p-3 text-xs text-action">
  ℹ Your application will be reviewed by our team before your hospital admin account is activated.
  </div>

  <div>
  <label className={labelCls}>Hospital Name</label>
  <div className="relative">
  <BuildingOffice2Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" required value={form.hospitalName}
  onChange={e => setForm({ ...form, hospitalName: e.target.value })}
  className={inputCls} placeholder="e.g. King Faisal Hospital" />
  </div>
  </div>

  <div>
  <label className={labelCls}>Representative Name</label>
  <div className="relative">
  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" required value={form.representativeName}
  onChange={e => setForm({ ...form, representativeName: e.target.value })}
  className={inputCls} placeholder="Full name of the hospital admin" />
  </div>
  </div>

  <div className="grid grid-cols-2 gap-4">
  <div>
  <label className={labelCls}>Email</label>
  <div className="relative">
  <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="email" required value={form.email}
  onChange={e => setForm({ ...form, email: e.target.value })}
  className={inputCls} placeholder="admin@hospital.com" />
  </div>
  </div>
  <div>
  <label className={labelCls}>Phone</label>
  <div className="relative">
  <PhoneIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="tel" required value={form.phone}
  onChange={e => setForm({ ...form, phone: e.target.value })}
  className={inputCls} placeholder="+250 7XX XXX XXX" />
  </div>
  </div>
  </div>

  <div className="grid grid-cols-2 gap-4">
  <div>
  <label className={labelCls}>Date of Incorporation</label>
  <input type="date" value={form.dateOfIncorporation}
  max={new Date().toISOString().split('T')[0]}
  onChange={e => setForm({ ...form, dateOfIncorporation: e.target.value })}
  className={inputCls.replace('pl-11', 'pl-3')} />
  </div>
  <div>
  <label className={labelCls}>Address</label>
  <div className="relative">
  <MapPinIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" required value={form.address}
  onChange={e => setForm({ ...form, address: e.target.value })}
  className={inputCls} placeholder="Hospital street address" />
  </div>
  </div>
  </div>

  {/* Map picker — required */}
  <LocationPicker
  latitude={form.latitude}
  longitude={form.longitude}
  onChange={(lat, lng) => setForm(f => ({ ...f, latitude: lat, longitude: lng }))}
  required={true}
  label="Pin Hospital Location on Map"
  height="280px"
  />

  {/* Optional documents */}
  <div className="space-y-4">
  <div>
  <label className={labelCls}>RDB Certificate Number <span className="text-muted">(optional)</span></label>
  <div className="relative">
  <ShieldCheckIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" value={form.rdbCertificate}
  onChange={e => setForm({ ...form, rdbCertificate: e.target.value })}
  className={inputCls} placeholder="RDB-XXXXXXXX" />
  </div>
  </div>
  <div>
  <label className={labelCls}>Hospital License Number <span className="text-muted">(optional)</span></label>
  <div className="relative">
  <ShieldCheckIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" value={form.hospitalLicense}
  onChange={e => setForm({ ...form, hospitalLicense: e.target.value })}
  className={inputCls} placeholder="License number" />
  </div>
  </div>
  <div>
  <label className={labelCls}>Business Registration Number <span className="text-muted">(optional)</span></label>
  <div className="relative">
  <BuildingOffice2Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" value={form.businessRegistration}
  onChange={e => setForm({ ...form, businessRegistration: e.target.value })}
  className={inputCls} placeholder="Business registration number" />
  </div>
  </div>
  </div>

  <div>
  <label className={labelCls}>Password</label>
  <div className="relative">
  <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type={showPassword ? 'text' : 'password'} required minLength={8}
  value={form.password}
  onChange={e => setForm({ ...form, password: e.target.value })}
  className={`${inputCls} pr-10`} placeholder="Minimum 8 characters" />
  <button type="button" onClick={() => setShowPassword(!showPassword)}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
  {showPassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
  </button>
  </div>
  </div>

  <div>
  <label className={labelCls}>Confirm Password</label>
  <div className="relative">
  <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type={showConfirm ? 'text' : 'password'} required
  value={form.confirmPassword}
  onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
  className={`${inputCls} pr-10`} placeholder="Repeat password" />
  <button type="button" onClick={() => setShowConfirm(!showConfirm)}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
  {showConfirm ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
  </button>
  </div>
  </div>

  <button type="submit" disabled={loading}
  className="w-full bg-wash hover:bg-wash text-white py-3 rounded-control font-semibold text-sm transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
  {loading
  ? <span className="flex items-center justify-center gap-2"><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Submitting…</span>
  : 'Submit Application'}
  </button>

  <p className="text-center text-sm text-muted">
  Already registered?{' '}
  <Link href="/login" className="text-white/70 font-semibold hover:underline">Sign in</Link>
  </p>
  </form>
  </div>
  </div>
  </div>
  );
}
