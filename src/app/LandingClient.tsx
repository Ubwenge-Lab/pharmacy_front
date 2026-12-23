// src/app/LandingClient.tsx

'use client';

import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { removeAuthTokens, clearUserCache } from '@/lib/auth';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { BrandMark } from '@/components/brand/BrandMark';
import { SUPPORT_EMAIL, BETA_REQUEST_URL } from '@/lib/constants';

/**
 * Public landing page.
 *
 * Same language as the auth screens: warm canvas, Fraunces for the headline,
 * hairlines instead of cards-on-cards, and the prescription record doing the
 * explaining. No stock photography, no invented customer counts or quotes.
 *
 * The record in the hero and the three views is illustrative copy, not live
 * data — the same card that appears on the sign-in panel, labelled as
 * illustrative in the preview window. One prescription (RX-4082) runs through
 * all three views so the "one record" claim is shown, not just stated.
 */

type ViewKey = 'patients' | 'pharmacy' | 'hospital';

interface RowItem {
  title: string;
  sub: string;
  tag: string;
  tone: 'ok' | 'plain' | 'warn';
  detail: string;
}

const VIEW_ORDER: ViewKey[] = ['patients', 'pharmacy', 'hospital'];

const VIEW_META: Record<ViewKey, { title: string; scope: string }> = {
  patients: { title: 'E-Vuze — Patient portal', scope: 'Personal record' },
  pharmacy: { title: 'E-Vuze — Pharmacy workbench', scope: 'Sample Dispensary' },
  hospital: { title: 'E-Vuze — Hospital portal', scope: 'Sample Hospital · Cardiology' },
};

const VIEW_LABEL: Record<ViewKey, { name: string; role: string; line: string }> = {
  patients: { name: 'Patients', role: 'Personal', line: 'Know what is ready before leaving home.' },
  pharmacy: { name: 'Pharmacy', role: 'Dispensary', line: 'Verify, dispense and move the shelf count.' },
  hospital: { name: 'Hospital', role: 'Ward & clinic', line: 'Prescribe, then see it come back dispensed.' },
};

const PANEL: Record<ViewKey, { heading: string; meta: string; link: string; href: string; foot: string }> = {
  patients: { heading: 'My prescriptions', meta: '3 recent · 2 active', link: 'Create a patient account', href: '/signup', foot: 'Free account' },
  pharmacy: { heading: 'Dispensary queue', meta: 'Today · 3 shown', link: 'Register a pharmacy', href: '/signup?type=pharmacy', foot: 'Sample Pharmacy' },
  hospital: { heading: 'Hand-offs from the ward', meta: 'Today · 3 shown', link: 'Register a hospital', href: '/signup?type=hospital', foot: 'Sample Hospital · Cardiology' },
};

const ROWS: Record<ViewKey, RowItem[]> = {
  patients: [
    { title: 'Amoxicillin 500mg', sub: 'RX-4082 · Sample Pharmacy', tag: 'Ready', tone: 'ok', detail: 'RX-4082 · Amoxicillin 500mg · 21 capsules · Ready at Sample Pharmacy · cash on collection' },
    { title: 'Metformin 500mg', sub: 'RX-4077 · Sample Clinic', tag: 'Verified', tone: 'plain', detail: 'RX-4077 · Metformin 500mg · 30 tablets · Verified at Sample Clinic · pack being prepared' },
    { title: 'Salbutamol inhaler', sub: 'RX-4061 · Second Sample Pharmacy', tag: 'Needs stock', tone: 'warn', detail: 'RX-4061 · Salbutamol inhaler · out of stock at Second Sample Pharmacy · 6 units at Sample Pharmacy' },
  ],
  pharmacy: [
    { title: 'RX-4082 · Patient A', sub: 'Amoxicillin 500mg · 21 caps · Lot AM-209', tag: 'Ready', tone: 'ok', detail: 'RX-4082 · Patient A · Amoxicillin 500mg · 21 capsules · lot AM-209' },
    { title: 'RX-4081 · Patient B', sub: 'Losartan 50mg · 30 tabs', tag: 'Verifying', tone: 'plain', detail: 'RX-4081 · Patient B · Losartan 50mg · 30 tablets · checking dose' },
    { title: 'RX-4079 · Patient C', sub: 'Insulin Glargine · 2 pens · cold chain', tag: 'Low stock', tone: 'warn', detail: 'RX-4079 · Patient C · Insulin Glargine · 2 pens · cold chain · low stock' },
  ],
  hospital: [
    { title: 'RX-4082 · Dr. A', sub: 'Sent to Sample Pharmacy', tag: 'Dispensed', tone: 'ok', detail: 'RX-4082 · Dr. A · Cardiology · sent to Sample Pharmacy · dispensed' },
    { title: 'RX-4077 · Dr. B', sub: 'Internal Medicine · insurance co-pay', tag: 'Verified', tone: 'plain', detail: 'RX-4077 · Dr. B · Internal Medicine · verified · insurance co-pay recorded' },
    { title: 'RX-4073 · Dr. C', sub: 'Paediatrics · awaiting guardian pickup', tag: 'Prescribed', tone: 'plain', detail: 'RX-4073 · Dr. C · Paediatrics · prescribed · awaiting guardian pickup' },
  ],
};

const INITIAL_DETAIL: Record<ViewKey, string> = {
  patients: ROWS.patients[0].detail,
  pharmacy: ROWS.pharmacy[0].detail,
  hospital: ROWS.hospital[0].detail,
};

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [view, setView] = useState<ViewKey>('patients');
  const [row, setRow] = useState<Record<ViewKey, number>>({ patients: 0, pharmacy: 0, hospital: 0 });
  const [detail, setDetail] = useState<Record<ViewKey, string>>(INITIAL_DETAIL);

  useEffect(() => {
    if (loading || !user) return;
    switch (user.role) {
      case 'PATIENT':
        router.push('/patient/dashboard');
        break;
      case 'PHARMACY':
        if (user.pharmacyStatus === 'APPROVED') router.push('/pharmacy/dashboard');
        else if (user.pharmacyStatus === 'PENDING') router.push('/pending-approval');
        else if (user.pharmacyStatus === 'REJECTED') router.push('/pharmacy-rejected');
        else {
          removeAuthTokens();
          clearUserCache();
          setTimeout(() => window.location.reload(), 100);
        }
        break;
      case 'SUPER_ADMIN':
        router.push('/super-admin/dashboard');
        break;
      case 'BRANCH_MANAGER':
        router.push('/branch/dashboard');
        break;
      case 'PHARMACIST':
      case 'CASHIER':
      case 'NURSE':
        router.push('/staff/dashboard');
        break;
      default:
        removeAuthTokens();
        clearUserCache();
        setTimeout(() => window.location.reload(), 100);
        break;
    }
  }, [user, loading, router]);

  useEffect(() => {
    checkAndSetDevMode();
  }, []);

  const patientEnabled = isPatientEnabled();

  function onRailKey(e: KeyboardEvent<HTMLButtonElement>, v: ViewKey) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = VIEW_ORDER.indexOf(v);
    const n = VIEW_ORDER[(i + (e.key === 'ArrowDown' ? 1 : VIEW_ORDER.length - 1)) % VIEW_ORDER.length];
    setView(n);
    document.getElementById(`lp-tab-${n}`)?.focus();
  }

  return (
    <div className="lp">
      <header className="lp-top">
        <div className="lp-wrap lp-nav">
          <Link className="lp-brand" href="/">
            <BrandMark plate className="lp-mark" />
            <b>E-Vuze</b>
            <span>Healthcare platform</span>
          </Link>

          <nav className="lp-links" aria-label="Primary">
            <a href="#views">The record</a>
            <a href="#flow">How it works</a>
            <a href="#trust">Trust</a>
          </nav>

          <div className="lp-actions">
            <span className="lp-lang">
              <LanguageSwitcher />
            </span>
            <Link className="lp-btn is-plain" href="/login">
              Sign in
            </Link>
            <Link className="lp-btn is-solid" href="/signup">
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 1 · Hero: inset deep panel */}
        <section className="lp-hero-sec lp-deep">
          <div className="lp-wrap">
            <div className="lp-hero-panel">
              <div className="lp-hero">
                <div>
                  <p className="lp-kicker">
                    <i aria-hidden="true" />
                    Kigali · Rwanda
                  </p>
                  <h1 className="lp-h1">
                    Every prescription, <em>in the right hands.</em>
                  </h1>
                  <p className="lp-lede">
                    Pharmacies, hospitals and patients share one record — stock, orders, ward and billing in the same place, so a
                    script never waits in the wrong queue.
                  </p>
                  <div className="lp-cta">
                    <Link className="lp-btn is-light is-big" href="/find" data-testid="cta-find-medicine">
                      Find medicine near you
                    </Link>
                    <Link className="lp-btn is-line-dark is-big" href="/signup">
                      Create an account
                    </Link>
                    <Link className="lp-btn is-line-dark is-big" href="/login">
                      Sign in
                    </Link>
                  </div>
                  <p className="lp-beta" data-testid="no-account-line">
                    No account needed to look.
                  </p>
                  <p className="lp-beta">
                    <a className="lp-link" href={BETA_REQUEST_URL} data-testid="cta-android-beta">
                      Get the Android beta
                    </a>{' '}
                    · private beta by invitation, request access by email.
                  </p>
                  <p className="lp-note">
                    <b>Staff accounts are verified</b> before they can prescribe, dispense or bill.
                  </p>
                </div>

                <div className="lp-record" aria-hidden>
                  <div className="lp-record-head">
                    <span>One shared record</span>
                    <span className="lp-chip">Ready for pickup</span>
                  </div>
                  <div className="lp-rec-body">
                    <p className="lp-rec-patient">Patient A · Sample Hospital</p>
                    <p className="lp-rec-drug">
                      Amoxicillin 500mg<span className="lp-nw">&nbsp;· 21 capsules</span>
                    </p>
                    <p className="lp-rec-meta">RX-4082 · Sample Pharmacy</p>
                    <div className="lp-steps">
                      <div className="lp-step is-done">
                        <span>Prescribed</span>
                      </div>
                      <div className="lp-step is-done">
                        <span>Verified</span>
                      </div>
                      <div className="lp-step is-active">
                        <span>Dispensed</span>
                      </div>
                    </div>
                    <div className="lp-rec-foot">
                      <span>Prescribed 14:06 · Dr. A</span>
                      <b>Today</b>
                    </div>
                  </div>
                  <div className="lp-rec-stock">
                    <div className="lp-rec-stock-top">
                      <span>Nearby stock</span>
                      <span>Dispensary count</span>
                    </div>
                    <div className="lp-stock-rows">
                      <div className="lp-stock-row">
                        <b>Sample Pharmacy</b>
                        <span className="ok lp-num">21 packs</span>
                      </div>
                      <div className="lp-stock-row">
                        <b>Sample Clinic</b>
                        <span className="low lp-num">4 packs</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lp-gov">
                <p>Kigali &amp; nationwide · Working towards Rwanda MOH and Rwanda FDA alignment · Hospital, pharmacy &amp; patient portals</p>
                <span>One facility · One scope</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2 · One record, three views: view rail + screen */}
        <section className="lp-wrap lp-section" id="views">
          <div className="lp-views-head">
            <div>
              <span className="lp-eyebrow">Interactive portal preview</span>
              <h2 className="lp-h2">
                One record, <em>three views.</em>
              </h2>
            </div>
            <p>
              Same prescription, RX-4082. Switch roles to see what the patient, the pharmacy and the hospital each see — and what
              each one did to it.
            </p>
          </div>

          <div className="lp-views-grid">
            <div className="lp-rail" role="tablist" aria-label="Which view" aria-orientation="vertical">
              {VIEW_ORDER.map((v) => (
                <button
                  key={v}
                  id={`lp-tab-${v}`}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  aria-controls={`lp-panel-${v}`}
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                  onKeyDown={(e) => onRailKey(e, v)}
                >
                  <span className="lp-r-role">
                    <b>{VIEW_LABEL[v].name}</b>
                    <span>{VIEW_LABEL[v].role}</span>
                  </span>
                  <span className="lp-r-line">{VIEW_LABEL[v].line}</span>
                </button>
              ))}
              <p className="lp-rail-cap">One login per role. One record underneath.</p>
            </div>

            <div className="lp-window">
              <div className="lp-win-bar">
                <div className="lp-wb-left">
                  <i aria-hidden="true" />
                  <b>{VIEW_META[view].title}</b>
                </div>
                <div className="lp-wb-right">
                  <span>{VIEW_META[view].scope}</span>
                  <span className="illus" aria-hidden="true">
                    Illustrative screens · figures not live
                  </span>
                </div>
              </div>

              {VIEW_ORDER.map((v) => (
                <div
                  key={v}
                  className={`lp-panel${view === v ? ' is-on' : ''}`}
                  id={`lp-panel-${v}`}
                  role="tabpanel"
                  aria-labelledby={`lp-tab-${v}`}
                >
                  <div className="lp-p-head">
                    <h3>{PANEL[v].heading}</h3>
                    <span>{PANEL[v].meta}</span>
                  </div>
                  <div className="lp-rows">
                    {ROWS[v].map((r, i) => (
                      <button
                        key={r.title}
                        type="button"
                        className="lp-row-btn"
                        aria-pressed={row[v] === i}
                        onClick={() => {
                          setRow((prev) => ({ ...prev, [v]: i }));
                          setDetail((prev) => ({ ...prev, [v]: r.detail }));
                        }}
                      >
                        <div>
                          <span className="t">{r.title}</span>
                          <span className="s">{r.sub}</span>
                        </div>
                        <span className={`lp-tag ${r.tone}`}>{r.tag}</span>
                      </button>
                    ))}
                  </div>
                  <div className="lp-detail">
                    <span className="dot" aria-hidden="true" />
                    <p>{detail[v]}</p>
                  </div>
                  <div className="lp-p-foot">
                    {v === 'patients' && !patientEnabled ? (
                      <span className="meta">Patient accounts are coming soon</span>
                    ) : (
                      <Link className="lp-link" href={PANEL[v].href}>
                        {PANEL[v].link} <span className="arw">→</span>
                      </Link>
                    )}
                    <span className="meta">{PANEL[v].foot}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3 · Flow on a wash panel */}
        <div className="lp-wrap lp-flow-wrap" id="flow">
          <section className="lp-flow-panel">
            <div className="lp-flow-head">
              <h2 className="lp-h2">
                How a script <em>moves.</em>
              </h2>
              <p>Four steps, one record. Every hand-off leaves a name and a time.</p>
            </div>
            <div className="lp-flow">
              <div>
                <span className="dot" aria-hidden="true" />
                <b>Prescribed</b>
                <p>A clinician writes it during the consultation, not on a slip.</p>
              </div>
              <div>
                <span className="dot" aria-hidden="true" />
                <b>Verified</b>
                <p>The pharmacy checks dose and stock before anything is dispensed.</p>
              </div>
              <div>
                <span className="dot" aria-hidden="true" />
                <b>Dispensed</b>
                <p>Stock moves, the sale is recorded, the patient gets a receipt.</p>
              </div>
              <div>
                <span className="dot" aria-hidden="true" />
                <b>Recorded</b>
                <p>The encounter closes back into the patient&apos;s history.</p>
              </div>
            </div>
          </section>
        </div>

        {/* 4 · Trust */}
        <section className="lp-wrap lp-trust" id="trust">
          <div className="lp-trust-grid">
            <div>
              <h2 className="lp-h2">
                Built for how Rwandan care <em>actually runs.</em>
              </h2>
              <p>
                One facility, one login, one scope. A pharmacist never reads a ward note; a receptionist never sees the
                dispensary ledger.
              </p>
            </div>
            <div className="lp-tiles">
              <div className="lp-tile">
                <span className="ico" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M7.5 2v11M2 7.5h11" />
                  </svg>
                </span>
                <b>Working towards Rwanda MOH and Rwanda FDA alignment</b>
                <span>Facility registration details are kept with each account</span>
              </div>
              <div className="lp-tile">
                <span className="ico" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <circle cx="7.5" cy="7.5" r="5.2" />
                    <circle cx="7.5" cy="7.5" r="1.6" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <b>Role-scoped access</b>
                <span>Staff see their facility, not the network</span>
              </div>
              <div className="lp-tile">
                <span className="ico" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.8 7.8l3 3 6.4-7" />
                  </svg>
                </span>
                <b>Email-verified accounts</b>
                <span>No account acts before the inbox is confirmed</span>
              </div>
              <div className="lp-tile">
                <span className="ico" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <circle cx="7.5" cy="8" r="5" />
                    <path d="M7.5 5.4V8l1.8 1.2M5.8 1.6h3.4" />
                  </svg>
                </span>
                <b>Every hand-off stamped</b>
                <span>Who prescribed, verified and dispensed</span>
              </div>
            </div>
          </div>
        </section>

        {/* 5 · Closing */}
        <div className="lp-wrap lp-close-wrap lp-deep">
          <section className="lp-close">
            <h2 className="lp-h2">
              Bring your facility onto <em>one record.</em>
            </h2>
            <p>Free to create an account. Staff are verified before their first dispense or consultation.</p>
            <div className="lp-cta">
              <Link className="lp-btn is-light is-big" href="/signup">
                Create an account
              </Link>
              <Link className="lp-btn is-line-dark is-big" href="/login">
                Sign in
              </Link>
            </div>
            <p className="fine">Kigali, Rwanda · Cash on collection for now</p>
          </section>
        </div>
      </main>

      <footer className="lp-wrap lp-footer">
        <Link className="lp-brand" href="/">
          <BrandMark plate className="lp-mark" />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <b>E-Vuze</b>
            <span style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--color-muted, #5B6670)' }}>
              Healthcare platform
            </span>
          </span>
        </Link>

        <div className="lp-cols">
          <div>
            <h4>Product</h4>
            <a href="#views">The record</a>
            <a href="#views">For pharmacy</a>
            <a href="#views">For hospital</a>
            <a href="#views">For patients</a>
          </div>
          <div>
            <h4>Company</h4>
            <Link href="/login">Sign in</Link>
            <Link href="/signup">Create account</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Contact</a>
          </div>
          <div>
            <h4>Legal</h4>
            <Link href="/privacy">Privacy policy</Link>
            <Link href="/terms">Terms of use</Link>
          </div>
        </div>

        <div className="lp-base">
          © 2026 E-Vuze
          <br />
          Kigali, Rwanda
        </div>
      </footer>
    </div>
  );
}
