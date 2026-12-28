// src/app/signup/page.tsx
'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { rememberNext, safeNextPath, verifyEmailUrl, withNext } from '@/lib/safeNext';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import AuthShell from '@/components/auth/AuthShell';
import PasswordField from '@/components/auth/PasswordField';
import NextSteps from '@/components/verification/NextSteps';
import { slotsFromResponse, VERIFICATION_PAGE, type SignupVerification } from '@/lib/signupVerification';
import { useTranslation, Trans } from 'react-i18next';

/**
 * Create an account.
 *
 * The first thing on the page is who the account is for (patient, pharmacy owner, hospital or
 * clinic owner); the fields below follow that choice. Facility
 * accounts are created PENDING and a super administrator must approve them before
 * any access; staff (doctors, nurses, reception, pharmacists, cashiers) never
 * self-register — their facility's administrator creates them.
 *
 *   /signup                    patient selected
 *   /signup?type=pharmacy      facility owner path, pharmacy selected
 *   /signup?type=hospital      facility owner path, hospital selected
 *   /hospital/register         redirects to /signup?type=hospital
 */

type Facility = 'PHARMACY' | 'HOSPITAL';
type Role = 'PATIENT' | Facility;
type View = 'patient' | 'facility-form' | 'submitted';

const KIGALI: [number, number] = [-1.9441, 30.0619];

// i18n-fallback: English defaults, translated through t() where rendered.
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
  const { t } = useTranslation();
  const router = useRouter();
  const next = safeNextPath(useSearchParams()?.get('next'));
  const patientEnabled = isPatientEnabled();

  const [view, setView] = useState<View>(patientEnabled ? 'patient' : 'facility-form');
  const [facility, setFacility] = useState<Facility>('PHARMACY');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [nextSlots, setNextSlots] = useState<SignupVerification>(slotsFromResponse(null, 'PHARMACY'));
  const [centre, setCentre] = useState<{ lat: number; lng: number; label: string }>({
    lat: KIGALI[0],
    lng: KIGALI[1],
    label: 'kigali',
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
  const passwordError = (value: string) => (touched.password && value.length < 8 ? t('signC.min8', 'Use at least 8 characters.') : null);
  const confirmError = (value: string, confirm: string) =>
    touched.confirm && confirm && value !== confirm ? t('signC.noMatch2', 'The two passwords do not match.') : null;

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
      toast.error(t('signC.noGeo', 'This browser cannot share a location. The Kigali centre is used instead.'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCentre({ lat: position.coords.latitude, lng: position.coords.longitude, label: 'mine' });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error(t('signC.geoDeclined', 'Location declined. The Kigali centre is used instead.'));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  /** A failed request shows once, above the button, and takes focus: no toast on top of it. */
  const [formError, setFormError] = useState<string | null>(null);
  const showFormError = (message: string) => {
    setFormError(message);
    requestAnimationFrame(() => document.getElementById('signup-form-error')?.focus());
  };
  const errorBanner = formError && (
    <p id="signup-form-error" tabIndex={-1} role="alert" className="auth-err">
      {formError}
    </p>
  );

  // Facility form sections: the first is open; the others open on request, on "Continue", or when a field in them needs fixing.
  const [open, setOpen] = useState<boolean[]>([true, false, false]);
  const facilityForm = useRef<HTMLFormElement | null>(null);
  const toggleSection = (index: number) => setOpen((current) => current.map((value, i) => (i === index ? !value : value)));
  const goNext = (index: number) => {
    setOpen((current) => current.map((value, i) => (i === index + 1 ? true : value)));
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-sec="${index + 1}"] input:not([readonly])`)?.focus());
  };
  /** Open the section that holds `element` and put the cursor there. */
  const revealAndFocus = (element: HTMLElement | null) => {
    if (!element) return;
    const index = Number(element.closest('[data-sec]')?.getAttribute('data-sec'));
    if (Number.isInteger(index)) setOpen((current) => current.map((value, i) => (i === index ? true : value)));
    requestAnimationFrame(() => requestAnimationFrame(() => element.focus()));
  };

  /** Show the inline messages and put the cursor on the first field that needs fixing. */
  const flagInvalid = () => {
    touch('password');
    touch('confirm');
    requestAnimationFrame(() => revealAndFocus(document.querySelector<HTMLElement>('input[aria-invalid="true"]')));
  };

  const submitPatient = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (patient.password !== patient.confirmPassword) {
      return flagInvalid();
    }
    if (patient.password.length < 8) {
      return flagInvalid();
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register/patient', patient);
      toast.success(res.data.message || t('signC.accountCreated', 'Account created. Check your email.'));
      rememberNext(next);
      router.push(verifyEmailUrl(patient.email, next));
    } catch (error: unknown) {
      showFormError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const submitFacility = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    // The form has noValidate (a required field inside a collapsed section cannot be focused by the browser),
    // so check the required fields here and open the section of the first one that is empty or wrong.
    const bad = [...(facilityForm.current?.elements ?? [])].find((el) => (el as HTMLInputElement).willValidate && !(el as HTMLInputElement).validity.valid) as HTMLInputElement | undefined;
    if (bad) {
      revealAndFocus(bad);
      requestAnimationFrame(() => requestAnimationFrame(() => bad.reportValidity()));
      return;
    }
    if (org.password !== org.confirmPassword) {
      return flagInvalid();
    }
    if (org.password.length < 8) {
      return flagInvalid();
    }
    if (!org.dateOfIncorporation) {
      return void toast.error(t('signC.dateRequired', 'The date your business was incorporated is required.'));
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
        // Plain reference numbers only (optional). The documents themselves are uploaded after sign-in.
        ...(org.rdbCertificate.trim() ? { rdbCertificate: org.rdbCertificate.trim() } : {}),
        ...(org.businessRegistration.trim() ? { businessRegistration: org.businessRegistration.trim() } : {}),
        latitude: centre.lat,
        longitude: centre.lng,
      };
      const licence = org.license.trim();
      const res =
        facility === 'PHARMACY'
          ? await api.post('/auth/register/pharmacy', { ...common, pharmacyName: org.name, ...(licence ? { pharmacyLicense: licence } : {}) })
          : await api.post('/auth/register/hospital', { ...common, hospitalName: org.name, ...(licence ? { hospitalLicense: licence } : {}) });
      const { required, optional } = slotsFromResponse(res?.data, facility);
      setNextSlots({ required, optional });
      setSubmittedEmail(org.email);
      setView('submitted');
    } catch (error: unknown) {
      showFormError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const fcopy = (fac: Facility) => ({
    title: t(`signC.facTitle_${fac}`, FACILITY_COPY[fac].title),
    line: t(`signC.facLine_${fac}`, FACILITY_COPY[fac].line),
    noun: t(`signC.facNoun_${fac}`, FACILITY_COPY[fac].noun),
    scope: t(`signC.facScope_${fac}`, FACILITY_COPY[fac].scope),
    line2: t(`signC.facLine2_${fac}`, FACILITY_COPY[fac].line2),
  });
  const f = fcopy(facility);
  const chooseRole = (role: Role) => {
    if (role === 'PATIENT') return setView('patient');
    setFacility(role);
    setView('facility-form');
  };
  const setOrgField = (key: keyof typeof org) => (value: string) => setOrg((current) => ({ ...current, [key]: value }));

  const signInFoot = (
    <div className="auth-card-foot">
      {t('signC.haveAccount', 'Already have an account?')} <Link href={withNext('/login', next)}>{t('auth.signIn', 'Sign in')}</Link>
    </div>
  );

  return (
    <AuthShell wide variant={view === 'submitted' ? 'review' : 'default'}>
      {view !== 'submitted' && (
        <RolePicker
          roles={patientEnabled ? ['PATIENT', 'PHARMACY', 'HOSPITAL'] : ['PHARMACY', 'HOSPITAL']}
          value={view === 'patient' ? 'PATIENT' : facility}
          onChange={chooseRole}
          copy={(role) => (role === 'PATIENT' ? { title: t('signup.patientTab', 'Patient'), line: t('signC.rolePatientLine', 'Order medicine and message your doctor') } : { title: fcopy(role).title, line: fcopy(role).line })}
          label={t('signC.whoFor', 'Who is this account for?')}
          note={t('signC.staffShort', 'Doctors, nurses, receptionists, pharmacists and cashiers do not sign up here.')}
        />
      )}
      {view === 'patient' && (
        <form onSubmit={submitPatient}>
          <h1>{t('signC.createYour', 'Create your account')}</h1>
          <p className="auth-sub">{t('signC.patientSub', 'For patients. It takes a minute, and we will email you a 5-digit code to confirm your address.')}</p>

          <div className="auth-grid2 auth-grid2--keep">
            <Field label={t('signC.firstName', 'First name')} autoComplete="given-name" value={patient.firstName} onChange={(v) => setPatient({ ...patient, firstName: v })} required />
            <Field label={t('signC.lastName', 'Last name')} autoComplete="family-name" value={patient.lastName} onChange={(v) => setPatient({ ...patient, lastName: v })} required />
          </div>
          <Field label={t('signC.email', 'Email')} type="email" autoComplete="email" value={patient.email} onChange={(v) => setPatient({ ...patient, email: v })} required />
          <Field label={t('signC.phone', 'Phone')} type="tel" autoComplete="tel" value={patient.phone} onChange={(v) => setPatient({ ...patient, phone: v })} required />
          <PasswordField label={t('signC.password', 'Password')} meter value={patient.password} onChange={(v) => setPatient({ ...patient, password: v })} required error={passwordError(patient.password)} onBlur={() => touch('password')} />
          <PasswordField label={t('signC.confirmPassword', 'Confirm password')} value={patient.confirmPassword} onChange={(v) => setPatient({ ...patient, confirmPassword: v })} required error={confirmError(patient.password, patient.confirmPassword)} onBlur={() => touch('confirm')} />

          {errorBanner}
          <button type="submit" disabled={loading} className="auth-btn">
            {loading ? t('signC.creating', 'Creating account…') : t('signC.create', 'Create account')}
          </button>
          <p className="auth-below" style={{ marginTop: 10 }}>
            {t('signC.agree', "By creating an account you agree to E-Vuze's terms of use and privacy policy.")}
          </p>

          {signInFoot}

        </form>
      )}

      {view === 'facility-form' && (
        <form onSubmit={submitFacility} noValidate ref={facilityForm}>
          <h1>{t('signC.facDetails', 'Facility details.')}</h1>
          <p className="auth-sub">
            {t('signC.facSub', 'These are checked against the register before the account can operate. Staff accounts are created later by your administrator.')}
          </p>

          <FormSection n={1} total={3} title={t('signC.secName', 'Name and address')} open={open[0]} onToggle={() => toggleSection(0)} onNext={() => goNext(0)}>
            <Field label={facility === 'PHARMACY' ? t('signC.pharmacyName', 'Pharmacy name') : t('signC.hospitalName', 'Hospital name')} value={org.name} onChange={setOrgField('name')} required />
            <Field label={t('signC.representative', 'Representative')} value={org.representativeName} onChange={setOrgField('representativeName')} required />
            <Field label={t('signC.address', 'Address')} value={org.address} onChange={setOrgField('address')} required />
            <Field label={t('signC.dateIncorporated', 'Date incorporated')} type="date" value={org.dateOfIncorporation} onChange={setOrgField('dateOfIncorporation')} required />
          </FormSection>

          <FormSection n={2} total={3} title={t('signC.secAccount', 'Your account')} open={open[1]} onToggle={() => toggleSection(1)} onNext={() => goNext(1)}>
            <div className="auth-grid2">
              <Field label={t('signC.email', 'Email')} type="email" autoComplete="email" value={org.email} onChange={setOrgField('email')} required />
              <Field label={t('signC.phone', 'Phone')} type="tel" autoComplete="tel" value={org.phone} onChange={setOrgField('phone')} required />
            </div>
            <div className="auth-grid2">
              <PasswordField label={t('signC.password', 'Password')} meter value={org.password} onChange={setOrgField('password')} required error={passwordError(org.password)} onBlur={() => touch('password')} />
              <PasswordField label={t('signC.confirmPassword', 'Confirm password')} value={org.confirmPassword} onChange={setOrgField('confirmPassword')} required error={confirmError(org.password, org.confirmPassword)} onBlur={() => touch('confirm')} />
            </div>
          </FormSection>

          <FormSection n={3} total={3} title={t('signC.secNumbers', 'Numbers and location')} open={open[2]} onToggle={() => toggleSection(2)}>
            <div className="auth-grid2">
              <Field label={t('signC.rdbNumber', 'RDB number')} value={org.rdbCertificate} onChange={setOrgField('rdbCertificate')} placeholder={t('signC.optional', 'Optional')} />
              <Field label={facility === 'PHARMACY' ? t('signC.pharmacyLicence', 'Pharmacy licence number') : t('signC.hospitalLicence', 'Hospital licence number')} value={org.license} onChange={setOrgField('license')} placeholder={t('signC.optional', 'Optional')} />
            </div>
            <Field label={t('signC.bizReg', 'Business registration number')} value={org.businessRegistration} onChange={setOrgField('businessRegistration')} placeholder={t('signC.optional', 'Optional')} />
            <p className="auth-hint" style={{ marginTop: -4, marginBottom: 12 }}>
              {t('signC.numbersOptional', 'Numbers are optional. You upload the documents themselves after you verify your email and sign in.')}
            </p>
            <div className="auth-field">
              <div className="auth-lab">
                <label htmlFor="facility-location">{t('signC.location', 'Location')}</label>
                <button type="button" className="auth-linkbtn" onClick={useMyLocation} disabled={locating}>
                  {locating ? t('signC.locating', 'Locating…') : t('signC.useMyLocation', 'Use my location')}
                </button>
              </div>
              <input id="facility-location" className="auth-input" readOnly value={`${centre.lat.toFixed(4)}, ${centre.lng.toFixed(4)} · ${t(`signC.loc_${centre.label}`, centre.label)}`} />
              <p className="auth-hint">{t('signC.locHint', 'Used to place the facility on the map. You can refine it later in settings.')}</p>
            </div>
          </FormSection>

          {errorBanner}
          <button type="submit" disabled={loading} className="auth-btn">
            {loading ? t('signC.submitting', 'Submitting…') : t('signC.submitReview', 'Submit for review')}
          </button>
          <p className="auth-below">
            <Trans i18nKey="signC.reviewTime" defaults="Review usually takes 24 to 48 hours. We will email <b>{{email}}</b>." values={{ email: org.email || t('signC.yourAddress', 'your address') }} components={{ b: <b /> }} />
          </p>
          {signInFoot}
        </form>
      )}

      {view === 'submitted' && (
        <div role="status">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', borderRadius: 999, padding: '3px 8px', background: '#F6EFDD', color: '#6B5216', fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {t('signC.pendingReview', 'Pending review')}
            </span>
          </div>
          <h1 style={{ fontSize: 26 }}>{t('signC.underReview', 'Application under review')}</h1>
          <p className="auth-sub">
            <Trans i18nKey="signC.received" defaults="Your {{noun}} registration was received from <b>{{email}}</b>. It cannot be used until an administrator approves it." values={{ noun: f.noun, email: submittedEmail }} components={{ b: <b /> }} />
          </p>

          <NextSteps
            slots={nextSlots}
            uploadHref={VERIFICATION_PAGE[facility]}
            verifyHref={verifyEmailUrl(submittedEmail, next)}
            loginHref={withNext('/login', next)}
          />

          <div className="auth-note">
            {t('signC.staffNote', 'Doctors, nurses, receptionists, pharmacists and cashiers do not register here. Once approved, you create their accounts from your own dashboard.')}
          </div>
        </div>
      )}
    </AuthShell>
  );
}

/** A numbered, collapsible group of fields. Content stays mounted when collapsed, so nothing typed is lost. */
function FormSection({ n, total, title, open, onToggle, onNext, children }: { n: number; total: number; title: string; open: boolean; onToggle: () => void; onNext?: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  const id = `sec-${n}`;
  return (
    <section className={`auth-sec${open ? ' is-open' : ''}`} data-sec={n - 1}>
      <h2 className="auth-sec-h">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span className="auth-sec-n" aria-hidden>{n}</span>
          <span className="auth-sec-t">
            <b>{title}</b>
            <span>{t('signC.stepOf', { defaultValue: 'Step {{n}} of {{total}}', n, total })}</span>
          </span>
          <span className="auth-sec-chev" aria-hidden>{open ? '−' : '+'}</span>
        </button>
      </h2>
      <div id={id} hidden={!open} className="auth-sec-body">
        {children}
        {onNext && (
          <button type="button" className="auth-btn is-ghost" onClick={onNext}>
            {t('signC.next', 'Continue')}
          </button>
        )}
      </div>
    </section>
  );
}

/** Radio cards: arrow keys move the choice, the whole card is the target. */
function RolePicker({ roles, value, onChange, copy, label, note }: { roles: Role[]; value: Role; onChange: (role: Role) => void; copy: (role: Role) => { title: string; line: string }; label: string; note: string }) {
  const move = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = roles[(roles.indexOf(value) + step + roles.length) % roles.length];
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`role-${next}`)?.focus());
  };
  return (
    <div style={{ marginBottom: 20 }}>
      <p id="role-label" className="auth-role-label">{label}</p>
      <div role="radiogroup" aria-labelledby="role-label" onKeyDown={move}>
        {roles.map((role) => (
          <button key={role} id={`role-${role}`} type="button" role="radio" aria-checked={value === role} tabIndex={value === role ? 0 : -1} onClick={() => onChange(role)} className={`auth-role${value === role ? ' is-on' : ''}`}>
            <span className="dot" aria-hidden />
            <span className="body">
              <b>{copy(role).title}</b>
              <span>{copy(role).line}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="auth-hint">{note}</p>
    </div>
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
  const { t } = useTranslation();
  const id = `f-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  const [touched, setTouched] = useState(false);
  const message =
    touched && required && !value.trim()
      ? t('signC.required', { defaultValue: '{{label}} is required.', label })
      : touched && type === 'email' && value && !EMAIL_RE.test(value)
        ? t('signC.validEmail', 'Enter a valid email address.')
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
