// src/app/signup/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import AuthShell from '@/components/auth/AuthShell';
import PasswordField from '@/components/auth/PasswordField';

/**
 * Create an account — role first, then the fields that role actually has.
 *
 * One route, three payloads (/auth/register/patient|pharmacy|hospital). The
 * role decides which field set appears; nothing is collected "just in case".
 *
 * Location defaults to Kigali centre and can be refined with the device. It is
 * never required to create an account — a pharmacy can register from a desk and
 * pin its branch later in settings.
 */

type Role = 'PATIENT' | 'PHARMACY' | 'HOSPITAL';

const KIGALI: [number, number] = [-1.9441, 30.0619];

const ROLE_COPY: Record<Role, { title: string; line: string; tag: string; scope: string; scopeTag: string }> = {
  PATIENT: {
    title: 'Patient',
    line: 'Order medicine, see your prescriptions',
    tag: 'Personal',
    scope: 'Patient portal access',
    scopeTag: 'PERSONAL',
  },
  PHARMACY: {
    title: 'Pharmacy',
    line: 'Owner, pharmacist or branch manager',
    tag: 'Pharmacy',
    scope: 'Pharmacy workspace',
    scopeTag: 'PHARMACY',
  },
  HOSPITAL: {
    title: 'Hospital or clinic',
    line: 'Doctors, nurses, reception, records',
    tag: 'Staff',
    scope: 'Hospital workspace',
    scopeTag: 'STAFF',
  },
};

export default function SignupPage() {
  const router = useRouter();
  const patientEnabled = isPatientEnabled();

  const [role, setRole] = useState<Role>(patientEnabled ? 'PATIENT' : 'PHARMACY');
  const [step, setStep] = useState<'role' | 'details'>('role');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [centre, setCentre] = useState<{ lat: number; lng: number; label: string }>({
    lat: KIGALI[0],
    lng: KIGALI[1],
    label: 'Kigali centre',
  });

  useEffect(() => {
    checkAndSetDevMode();
  }, []);

  // Inline validation: a message only appears once the user has left the field.
  const [touched, setTouched] = useState<{ password?: boolean; confirm?: boolean }>({});
  const touch = (key: 'password' | 'confirm') => setTouched((current) => ({ ...current, [key]: true }));
  const passwordError = (value: string) => (touched.password && value.length < 8 ? 'Use at least 8 characters.' : null);
  const confirmError = (value: string, confirm: string) =>
    touched.confirm && confirm && value !== confirm ? 'The two passwords do not match.' : null;

  const [patient, setPatient] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    dateOfBirth: '',
    gender: 'MALE',
  });

  const [pharmacy, setPharmacy] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    pharmacyName: '',
    representativeName: '',
    phone: '',
    address: '',
    dateOfIncorporation: '',
    rdbCertificate: '',
    pharmacyLicense: '',
    businessRegistration: '',
  });

  const [hospital, setHospital] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    hospitalName: '',
    representativeName: '',
    phone: '',
    address: '',
    dateOfIncorporation: '',
    rdbCertificate: '',
    hospitalLicense: '',
    businessRegistration: '',
  });

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('This browser cannot share a location. The Kigali centre is used instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCentre({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: 'your current location',
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error('Location declined. The Kigali centre is used instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (role === 'PATIENT') {
        if (patient.password !== patient.confirmPassword) {
          toast.error('Passwords do not match.');
          return;
        }
        if (patient.password.length < 8) {
          toast.error('Use at least 8 characters.');
          return;
        }
        const res = await api.post('/auth/register/patient', {
          ...patient,
          latitude: centre.lat,
          longitude: centre.lng,
        });
        toast.success(res.data.message || 'Account created. Check your email.');
        router.push(`/verify-email?email=${encodeURIComponent(patient.email)}`);
        return;
      }

      const form = role === 'PHARMACY' ? pharmacy : hospital;
      if (form.password !== form.confirmPassword) {
        toast.error('Passwords do not match.');
        return;
      }
      if (!form.rdbCertificate || !form.businessRegistration || !(role === 'PHARMACY' ? pharmacy.pharmacyLicense : hospital.hospitalLicense)) {
        toast.error('Registration, licence and RDB certificate are required for review.');
        return;
      }

      const payload = { ...form, latitude: centre.lat, longitude: centre.lng };
      const res =
        role === 'PHARMACY'
          ? await api.post('/auth/register/pharmacy', payload)
          : await api.post('/auth/register/hospital', payload);

      toast.success(res.data.message || 'Application submitted for review.');
      router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const email = role === 'PATIENT' ? patient.email : role === 'PHARMACY' ? pharmacy.email : hospital.email;

  return (
    <AuthShell
      wide
      tab="signup"
      kicker="Create an account"
      headline={
        <>
          Start with who
          <br />
          you are.
        </>
      }
      lede="Your role decides what you can see. A pharmacy never reads a ward note; a patient never sees the dispensary."
      scope={{
        label: 'Selected access scope',
        tag: ROLE_COPY[role].scopeTag,
        title: ROLE_COPY[role].scope,
        line:
          role === 'PATIENT'
            ? 'Order prescriptions, track deliveries, and review your own consultation summaries.'
            : role === 'PHARMACY'
              ? 'Stock, orders, branches and point of sale for one pharmacy.'
              : 'Patients, ward, consultations and billing for one facility.',
        steps: ['Choose role', 'Account details', 'Email verification'],
        active: step === 'role' ? 0 : 1,
      }}
      footLeft="Staff accounts are verified before first use"
      footRight={step === 'role' ? 'Step 1 of 3' : 'Step 2 of 3'}
    >
      {step === 'role' ? (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
            <h1 style={{ marginBottom: 2 }}>Who are you?</h1>
            <span className="auth-steppill">Step 1 of 2</span>
          </div>
          <p className="auth-sub">Choose the one that matches your work. An administrator can change it later.</p>

          <div style={{ marginBottom: 20 }}>
            {(['HOSPITAL', 'PHARMACY', ...(patientEnabled ? (['PATIENT'] as Role[]) : [])] as Role[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRole(option)}
                className={`auth-role${role === option ? ' is-on' : ''}`}
              >
                <span className="dot" aria-hidden />
                <span className="body">
                  <b>{ROLE_COPY[option].title}</b>
                  <span>{ROLE_COPY[option].line}</span>
                </span>
                <span className="tag">{ROLE_COPY[option].tag}</span>
              </button>
            ))}
          </div>

          <button type="button" className="auth-btn" onClick={() => setStep('details')}>
            Continue as {ROLE_COPY[role].title === 'Hospital or clinic' ? 'Hospital' : role === 'PHARMACY' ? 'Pharmacy' : 'Patient'}
          </button>

          <div className="auth-card-foot">
            Already have an account? <Link href="/login">Sign in</Link>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
            <p className="auth-kicker" style={{ margin: 0, color: 'var(--color-muted, #5B6670)' }}>
              {ROLE_COPY[role].tag} · step 2 of 2
            </p>
            <button
              type="button"
              onClick={() => setStep('role')}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', fontSize: 13, color: 'var(--color-action, #1F5D4C)', fontWeight: 600, cursor: 'pointer' }}
            >
              Change role
            </button>
          </div>

          <h1>{role === 'PATIENT' ? 'Your details.' : 'Facility details.'}</h1>
          <p className="auth-sub">
            {role === 'PATIENT'
              ? 'Match the name on your ID — it appears on your prescriptions.'
              : 'These details are checked against the register before the account can operate.'}
          </p>

          {role === 'PATIENT' ? (
            <>
              <div className="auth-grid2">
                <Field label="First name" value={patient.firstName} onChange={(v) => setPatient({ ...patient, firstName: v })} required />
                <Field label="Last name" value={patient.lastName} onChange={(v) => setPatient({ ...patient, lastName: v })} required />
              </div>
              <Field label="Email" type="email" value={patient.email} onChange={(v) => setPatient({ ...patient, email: v })} required />
              <div className="auth-grid2">
                <Field label="Phone" value={patient.phone} onChange={(v) => setPatient({ ...patient, phone: v })} required />
                <Field label="Date of birth" type="date" value={patient.dateOfBirth} onChange={(v) => setPatient({ ...patient, dateOfBirth: v })} />
              </div>
              <div className="auth-field">
                <div className="auth-lab">
                  <label htmlFor="gender">Sex</label>
                </div>
                <select id="gender" value={patient.gender} onChange={(e) => setPatient({ ...patient, gender: e.target.value })} className="auth-input">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <Field label="Address" value={patient.address} onChange={(v) => setPatient({ ...patient, address: v })} />
              <div className="auth-grid2">
                <PasswordField label="Password" meter value={patient.password} onChange={(v) => setPatient({ ...patient, password: v })} required error={passwordError(patient.password)} onBlur={() => touch('password')} />
                <PasswordField label="Confirm password" value={patient.confirmPassword} onChange={(v) => setPatient({ ...patient, confirmPassword: v })} required error={confirmError(patient.password, patient.confirmPassword)} onBlur={() => touch('confirm')} />
              </div>
            </>
          ) : (
            <>
              <Field
                label={role === 'PHARMACY' ? 'Pharmacy name' : 'Hospital name'}
                value={role === 'PHARMACY' ? pharmacy.pharmacyName : hospital.hospitalName}
                onChange={(v) =>
                  role === 'PHARMACY' ? setPharmacy({ ...pharmacy, pharmacyName: v }) : setHospital({ ...hospital, hospitalName: v })
                }
                required
              />
              <Field
                label="Representative"
                value={role === 'PHARMACY' ? pharmacy.representativeName : hospital.representativeName}
                onChange={(v) =>
                  role === 'PHARMACY' ? setPharmacy({ ...pharmacy, representativeName: v }) : setHospital({ ...hospital, representativeName: v })
                }
                required
              />
              <div className="auth-grid2">
                <Field
                  label="Email"
                  type="email"
                  value={role === 'PHARMACY' ? pharmacy.email : hospital.email}
                  onChange={(v) => (role === 'PHARMACY' ? setPharmacy({ ...pharmacy, email: v }) : setHospital({ ...hospital, email: v }))}
                  required
                />
                <Field
                  label="Phone"
                  value={role === 'PHARMACY' ? pharmacy.phone : hospital.phone}
                  onChange={(v) => (role === 'PHARMACY' ? setPharmacy({ ...pharmacy, phone: v }) : setHospital({ ...hospital, phone: v }))}
                  required
                />
              </div>
              <Field
                label="Address"
                value={role === 'PHARMACY' ? pharmacy.address : hospital.address}
                onChange={(v) => (role === 'PHARMACY' ? setPharmacy({ ...pharmacy, address: v }) : setHospital({ ...hospital, address: v }))}
                required
              />
              <div className="auth-grid2">
                <Field
                  label="Date incorporated"
                  type="date"
                  value={role === 'PHARMACY' ? pharmacy.dateOfIncorporation : hospital.dateOfIncorporation}
                  onChange={(v) =>
                    role === 'PHARMACY'
                      ? setPharmacy({ ...pharmacy, dateOfIncorporation: v })
                      : setHospital({ ...hospital, dateOfIncorporation: v })
                  }
                />
                <Field
                  label="RDB certificate"
                  value={role === 'PHARMACY' ? pharmacy.rdbCertificate : hospital.rdbCertificate}
                  onChange={(v) =>
                    role === 'PHARMACY' ? setPharmacy({ ...pharmacy, rdbCertificate: v }) : setHospital({ ...hospital, rdbCertificate: v })
                  }
                  placeholder="RDB number or URL"
                  required
                />
              </div>
              <div className="auth-grid2">
                <Field
                  label={role === 'PHARMACY' ? 'Pharmacy licence' : 'Hospital licence'}
                  value={role === 'PHARMACY' ? pharmacy.pharmacyLicense : hospital.hospitalLicense}
                  onChange={(v) =>
                    role === 'PHARMACY'
                      ? setPharmacy({ ...pharmacy, pharmacyLicense: v })
                      : setHospital({ ...hospital, hospitalLicense: v })
                  }
                  placeholder="Licence number"
                  required
                />
                <Field
                  label="Business registration"
                  value={role === 'PHARMACY' ? pharmacy.businessRegistration : hospital.businessRegistration}
                  onChange={(v) =>
                    role === 'PHARMACY'
                      ? setPharmacy({ ...pharmacy, businessRegistration: v })
                      : setHospital({ ...hospital, businessRegistration: v })
                  }
                  placeholder="Registration number"
                  required
                />
              </div>
              <div className="auth-grid2">
                <PasswordField
                  label="Password"
                  meter
                  value={role === 'PHARMACY' ? pharmacy.password : hospital.password}
                  onChange={(v) => (role === 'PHARMACY' ? setPharmacy({ ...pharmacy, password: v }) : setHospital({ ...hospital, password: v }))}
                  required
                  error={passwordError(role === 'PHARMACY' ? pharmacy.password : hospital.password)}
                  onBlur={() => touch('password')}
                />
                <PasswordField
                  label="Confirm password"
                  value={role === 'PHARMACY' ? pharmacy.confirmPassword : hospital.confirmPassword}
                  onChange={(v) =>
                    role === 'PHARMACY' ? setPharmacy({ ...pharmacy, confirmPassword: v }) : setHospital({ ...hospital, confirmPassword: v })
                  }
                  required
                  error={confirmError(
                    role === 'PHARMACY' ? pharmacy.password : hospital.password,
                    role === 'PHARMACY' ? pharmacy.confirmPassword : hospital.confirmPassword,
                  )}
                  onBlur={() => touch('confirm')}
                />
              </div>
            </>
          )}

          <div className="auth-field" style={{ marginTop: 4 }}>
            <div className="auth-lab">
              <label>Location</label>
              <button type="button" onClick={useMyLocation} disabled={locating} style={{ background: 'none', border: 0, padding: 0, font: 'inherit', fontSize: 13, fontWeight: 600, color: 'var(--color-action, #1F5D4C)', cursor: 'pointer' }}>
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            <input className="auth-input" value={`${centre.lat.toFixed(4)}, ${centre.lng.toFixed(4)} · ${centre.label}`} readOnly />
            <p className="auth-hint">
              Used to place you on the map. You can refine it later in settings.
            </p>
          </div>

          <button type="submit" disabled={loading} className="auth-btn">
            {loading ? 'Submitting…' : role === 'PATIENT' ? 'Create account' : 'Submit for review'}
          </button>

          <p className="auth-below">
            {role === 'PATIENT' ? 'We will email a code to' : 'Review usually takes 24–48 hours. We will email'} <b>{email || 'your address'}</b>.
          </p>
        </form>
      )}
    </AuthShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  const [touched, setTouched] = useState(false);
  const message =
    touched && required && !value.trim()
      ? `${label} is required.`
      : touched && type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? 'Enter a valid email address.'
        : null;
  return (
    <div className="auth-field">
      <div className="auth-lab">
        <label htmlFor={id}>{label}</label>
      </div>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setTouched(true)}
        placeholder={placeholder}
        required={required}
        aria-invalid={message ? true : undefined}
        aria-describedby={message ? `${id}-err` : undefined}
        className="auth-input"
      />
      {message && (
        <p id={`${id}-err`} role="alert" className="auth-fieldmsg">
          {message}
        </p>
      )}
    </div>
  );
}
