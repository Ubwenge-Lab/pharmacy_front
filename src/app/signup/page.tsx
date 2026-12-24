// src/app/signup/page.tsx
'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { rememberNext, safeNextPath, verifyEmailUrl, withNext } from '@/lib/safeNext';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import AuthShell from '@/components/auth/AuthShell';
import PasswordField from '@/components/auth/PasswordField';

/**
 * Create an account.
 *
 * Patients are the default: a short form, no role question. Facility owners take a
 * separate, clearly labelled path ("Register a pharmacy or hospital"). Facility
 * accounts are created PENDING and a super administrator must approve them before
 * any access; staff (doctors, nurses, reception, pharmacists, cashiers) never
 * self-register — their facility's administrator creates them.
 *
 *   /signup                    patient form
 *   /signup?type=pharmacy      facility owner path, pharmacy selected
 *   /signup?type=hospital      facility owner path, hospital selected
 *   /hospital/register         redirects to /signup?type=hospital
 */

type Facility = 'PHARMACY' | 'HOSPITAL';
type View = 'patient' | 'facility-pick' | 'facility-form' | 'submitted';

const KIGALI: [number, number] = [-1.9441, 30.0619];

const FACILITY_COPY: Record<Facility, { title: string; line: string; noun: string; scope: string; line2: string }> = {
  PHARMACY: {
    title: 'Pharmacy owner',
    line: 'Register your pharmacy and its branches',
    noun: 'pharmacy',
    scope: 'Pharmacy workspace',
    line2: 'Stock, orders, branches and point of sale for one pharmacy.',
  },
  HOSPITAL: {
    title: 'Hospital or clinic owner',
    line: 'Register your hospital or clinic',
    noun: 'hospital',
    scope: 'Hospital workspace',
    line2: 'Patients, ward, consultations and billing for one facility.',
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function SignupInner() {
  const router = useRouter();
  const next = safeNextPath(useSearchParams()?.get('next'));
  const patientEnabled = isPatientEnabled();

  const [view, setView] = useState<View>(patientEnabled ? 'patient' : 'facility-pick');
  const [facility, setFacility] = useState<Facility>('PHARMACY');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [centre, setCentre] = useState<{ lat: number; lng: number; label: string }>({
    lat: KIGALI[0],
    lng: KIGALI[1],
    label: 'Kigali centre',
  });

  useEffect(() => {
    checkAndSetDevMode();
    const type = new URLSearchParams(window.location.search).get('type');
    if (type === 'pharmacy' || type === 'hospital') {
      setFacility(type === 'pharmacy' ? 'PHARMACY' : 'HOSPITAL');
      setView('facility-form');
    }
  }, []);

  const [touched, setTouched] = useState<{ password?: boolean; confirm?: boolean }>({});
  const touch = (key: 'password' | 'confirm') => setTouched((current) => ({ ...current, [key]: true }));
  const passwordError = (value: string) => (touched.password && value.length < 8 ? 'Use at least 8 characters.' : null);
  const confirmError = (value: string, confirm: string) =>
    touched.confirm && confirm && value !== confirm ? 'The two passwords do not match.' : null;

  const [patient, setPatient] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [org, setOrg] = useState({
    name: '',
    representativeName: '',
    email: '',
    phone: '',
    address: '',
    dateOfIncorporation: '',
    rdbCertificate: '',
    license: '',
    businessRegistration: '',
    password: '',
    confirmPassword: '',
  });

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('This browser cannot share a location. The Kigali centre is used instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCentre({ lat: position.coords.latitude, lng: position.coords.longitude, label: 'your current location' });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error('Location declined. The Kigali centre is used instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  /** Show the inline messages and put the cursor on the first field that needs fixing. */
  const flagInvalid = () => {
    touch('password');
    touch('confirm');
    requestAnimationFrame(() => document.querySelector<HTMLElement>('input[aria-invalid="true"]')?.focus());
  };

  const submitPatient = async (event: React.FormEvent) => {
    event.preventDefault();
    if (patient.password !== patient.confirmPassword) {
      flagInvalid();
      return void toast.error('Passwords do not match.');
    }
    if (patient.password.length < 8) {
      flagInvalid();
      return void toast.error('Use at least 8 characters.');
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register/patient', patient);
      toast.success(res.data.message || 'Account created. Check your email.');
      rememberNext(next);
      router.push(verifyEmailUrl(patient.email, next));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const submitFacility = async (event: React.FormEvent) => {
    event.preventDefault();
    if (org.password !== org.confirmPassword) {
      flagInvalid();
      return void toast.error('Passwords do not match.');
    }
    if (org.password.length < 8) {
      flagInvalid();
      return void toast.error('Use at least 8 characters.');
    }
    if (!org.rdbCertificate || !org.businessRegistration || !org.license || !org.dateOfIncorporation) {
      return void toast.error('Registration, licence, RDB certificate and incorporation date are required for review.');
    }
    setLoading(true);
    try {
      const common = {
        email: org.email,
        password: org.password,
        confirmPassword: org.confirmPassword,
        representativeName: org.representativeName,
        phone: org.phone,
        address: org.address,
        dateOfIncorporation: org.dateOfIncorporation,
        rdbCertificate: org.rdbCertificate,
        businessRegistration: org.businessRegistration,
        latitude: centre.lat,
        longitude: centre.lng,
      };
      if (facility === 'PHARMACY') {
        await api.post('/auth/register/pharmacy', { ...common, pharmacyName: org.name, pharmacyLicense: org.license });
      } else {
        await api.post('/auth/register/hospital', { ...common, hospitalName: org.name, hospitalLicense: org.license });
      }
      setSubmittedEmail(org.email);
      setView('submitted');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const f = FACILITY_COPY[facility];
  const setOrgField = (key: keyof typeof org) => (value: string) => setOrg((current) => ({ ...current, [key]: value }));

  const shell =
    view === 'patient'
      ? {
          kicker: 'Create an account',
          headline: (
            <>
              Your care,
              <br />
              in one place.
            </>
          ),
          lede: 'Order medicine, keep your prescriptions and message your doctor.',
          scope: undefined,
          footLeft: 'Patient accounts start with an email code',
          footRight: 'Patient',
        }
      : {
          kicker: view === 'submitted' ? 'Under review' : 'Register a facility',
          headline:
            view === 'submitted' ? (
              <>
                Nothing is lost
                <br />
                while you wait.
              </>
            ) : (
              <>
                Facilities are
                <br />
                reviewed first.
              </>
            ),
          lede:
            view === 'submitted'
              ? 'Your facility details sit with an administrator. You will get an email the moment there is a decision.'
              : 'A facility account cannot be used until an administrator has checked it against the register. Staff accounts are created by the facility, never here.',
          scope:
            view === 'facility-form' || view === 'submitted'
              ? {
                  label: 'Facility registration',
                  tag: 'REVIEWED',
                  title: f.scope,
                  line: f.line2,
                  steps: ['Facility details', 'Email code', 'Administrator review'],
                  active: view === 'submitted' ? 2 : 0,
                }
              : undefined,
          footLeft: 'Facility accounts are reviewed before first use',
          footRight: 'Facility owner',
        };

  const signInFoot = (
    <div className="auth-card-foot">
      Already have an account? <Link href={withNext('/login', next)}>Sign in</Link>
    </div>
  );

  return (
    <AuthShell wide {...shell}>
      {view === 'patient' && (
        <form onSubmit={submitPatient}>
          <h1>Create your account</h1>
          <p className="auth-sub">For patients. It takes a minute, and we will email you a 5-digit code to confirm your address.</p>

          <div className="auth-grid2">
            <Field label="First name" autoComplete="given-name" value={patient.firstName} onChange={(v) => setPatient({ ...patient, firstName: v })} required />
            <Field label="Last name" autoComplete="family-name" value={patient.lastName} onChange={(v) => setPatient({ ...patient, lastName: v })} required />
          </div>
          <Field label="Email" type="email" autoComplete="email" value={patient.email} onChange={(v) => setPatient({ ...patient, email: v })} required />
          <Field label="Phone" type="tel" autoComplete="tel" value={patient.phone} onChange={(v) => setPatient({ ...patient, phone: v })} required />
          <PasswordField label="Password" meter value={patient.password} onChange={(v) => setPatient({ ...patient, password: v })} required error={passwordError(patient.password)} onBlur={() => touch('password')} />
          <PasswordField label="Confirm password" value={patient.confirmPassword} onChange={(v) => setPatient({ ...patient, confirmPassword: v })} required error={confirmError(patient.password, patient.confirmPassword)} onBlur={() => touch('confirm')} />

          <button type="submit" disabled={loading} className="auth-btn">
            {loading ? 'Creating account…' : 'Create account'}
          </button>
          <p className="auth-below" style={{ marginTop: 10 }}>
            By creating an account you agree to E-Vuze&apos;s terms of use and privacy policy.
          </p>

          {signInFoot}

          <div className="auth-note">
            <b>Facility owners:</b>{' '}
            <button type="button" className="auth-linkbtn" onClick={() => setView('facility-pick')}>
              Register a pharmacy or hospital
            </button>
          </div>
        </form>
      )}

      {view === 'facility-pick' && (
        <>
          <h1>Register a pharmacy or hospital</h1>
          <p className="auth-sub">For facility owners and administrators.</p>

          <div style={{ marginBottom: 14 }} role="radiogroup" aria-label="Facility type">
            {(['PHARMACY', 'HOSPITAL'] as Facility[]).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={facility === option}
                onClick={() => setFacility(option)}
                className={`auth-role${facility === option ? ' is-on' : ''}`}
              >
                <span className="dot" aria-hidden />
                <span className="body">
                  <b>{FACILITY_COPY[option].title}</b>
                  <span>{FACILITY_COPY[option].line}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="auth-note" style={{ marginTop: 0, marginBottom: 16 }}>
            Facility accounts are reviewed and approved before first use. Doctors, nurses, receptionists, pharmacists and cashiers do
            not sign up here: their facility&apos;s administrator creates their accounts.
          </div>

          <button type="button" className="auth-btn" onClick={() => setView('facility-form')}>
            Continue
          </button>
          {patientEnabled && (
            <button type="button" className="auth-linkbtn" style={{ display: 'block', margin: '12px auto 0' }} onClick={() => setView('patient')}>
              Back to patient sign-up
            </button>
          )}
          {signInFoot}
        </>
      )}

      {view === 'facility-form' && (
        <form onSubmit={submitFacility}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 4 }}>
            <p className="auth-kicker" style={{ margin: 0, color: 'var(--color-muted, #5B6670)' }}>
              {f.title}
            </p>
            <button type="button" className="auth-linkbtn" onClick={() => setView('facility-pick')}>
              Change
            </button>
          </div>
          <h1>Facility details.</h1>
          <p className="auth-sub">
            These are checked against the register before the account can operate. Staff accounts are created later by your administrator.
          </p>

          <Field label={`${f.noun === 'pharmacy' ? 'Pharmacy' : 'Hospital'} name`} value={org.name} onChange={setOrgField('name')} required />
          <Field label="Representative" value={org.representativeName} onChange={setOrgField('representativeName')} required />
          <div className="auth-grid2">
            <Field label="Email" type="email" autoComplete="email" value={org.email} onChange={setOrgField('email')} required />
            <Field label="Phone" type="tel" autoComplete="tel" value={org.phone} onChange={setOrgField('phone')} required />
          </div>
          <Field label="Address" value={org.address} onChange={setOrgField('address')} required />
          <div className="auth-grid2">
            <Field label="Date incorporated" type="date" value={org.dateOfIncorporation} onChange={setOrgField('dateOfIncorporation')} required />
            <Field label="RDB certificate" value={org.rdbCertificate} onChange={setOrgField('rdbCertificate')} placeholder="RDB number or URL" required />
          </div>
          <div className="auth-grid2">
            <Field label={`${f.noun === 'pharmacy' ? 'Pharmacy' : 'Hospital'} licence`} value={org.license} onChange={setOrgField('license')} placeholder="Licence number" required />
            <Field label="Business registration" value={org.businessRegistration} onChange={setOrgField('businessRegistration')} placeholder="Registration number" required />
          </div>
          <div className="auth-grid2">
            <PasswordField label="Password" meter value={org.password} onChange={setOrgField('password')} required error={passwordError(org.password)} onBlur={() => touch('password')} />
            <PasswordField label="Confirm password" value={org.confirmPassword} onChange={setOrgField('confirmPassword')} required error={confirmError(org.password, org.confirmPassword)} onBlur={() => touch('confirm')} />
          </div>

          <div className="auth-field" style={{ marginTop: 4 }}>
            <div className="auth-lab">
              <label htmlFor="facility-location">Location</label>
              <button type="button" className="auth-linkbtn" onClick={useMyLocation} disabled={locating}>
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            <input id="facility-location" className="auth-input" readOnly value={`${centre.lat.toFixed(4)}, ${centre.lng.toFixed(4)} · ${centre.label}`} />
            <p className="auth-hint">Used to place the facility on the map. You can refine it later in settings.</p>
          </div>

          <button type="submit" disabled={loading} className="auth-btn">
            {loading ? 'Submitting…' : 'Submit for review'}
          </button>
          <p className="auth-below">
            Review usually takes 24–48 hours. We will email <b>{org.email || 'your address'}</b>.
          </p>
          {signInFoot}
        </form>
      )}

      {view === 'submitted' && (
        <div role="status">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', borderRadius: 999, padding: '3px 8px', background: '#F6EFDD', color: 'var(--color-amber, #8A6A1F)', fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Pending review
            </span>
          </div>
          <h1 style={{ fontSize: 26 }}>Application under review</h1>
          <p className="auth-sub">
            Your {f.noun} registration was received from <b>{submittedEmail}</b>. It cannot be used until an administrator approves it.
          </p>

          <ul style={{ margin: '0 0 14px', padding: 0, listStyle: 'none' }}>
            {[
              ['Submitted', 'Facility details received', true],
              ['Confirm your email', 'Enter the 5-digit code we sent you', false],
              ['Administrator decision', 'Usually within 24–48 hours', false],
            ].map(([title, note, done]) => (
              <li key={title as string} style={{ display: 'flex', gap: 8, padding: '7px 0', borderTop: '1px solid var(--color-rule, #E6E1D6)', fontSize: 14 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: done ? 'var(--color-action, #1F5D4C)' : 'var(--color-rule, #E6E1D6)', marginTop: 4, flex: '0 0 auto' }} aria-hidden />
                <span style={{ flex: 1 }}>
                  <b style={{ display: 'block', fontWeight: 600 }}>{title as string}</b>
                  <span style={{ display: 'block', fontSize: 12.5, color: 'var(--color-muted, #5B6670)' }}>{note as string}</span>
                </span>
              </li>
            ))}
          </ul>

          <Link href={verifyEmailUrl(submittedEmail, next)} className="auth-btn" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none' }}>
            Enter verification code
          </Link>
          <div className="auth-card-foot">
            <Link href={withNext('/login', next)}>Sign in</Link>
          </div>
          <div className="auth-note">
            Doctors, nurses, receptionists, pharmacists and cashiers do not register here. Once approved, you create their accounts from your own dashboard.
          </div>
        </div>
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
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  const id = `f-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  const [touched, setTouched] = useState(false);
  const message =
    touched && required && !value.trim()
      ? `${label} is required.`
      : touched && type === 'email' && value && !EMAIL_RE.test(value)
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
        autoComplete={autoComplete}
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

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupInner />
    </Suspense>
  );
}
