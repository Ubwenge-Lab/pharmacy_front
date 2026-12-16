// src/app/page.tsx

'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { removeAuthTokens, clearUserCache } from '@/lib/auth';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { SUPPORT_EMAIL } from '@/lib/constants';

/**
 * Public landing page.
 *
 * Same language as the auth screens: warm canvas, Fraunces for the headline,
 * hairlines instead of cards-on-cards, and the prescription record doing the
 * explaining. No stock photography, no invented customer counts or quotes.
 *
 * The record shown in the hero is illustrative copy, not live data — the same
 * card that appears on the sign-in panel.
 */
export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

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

  return (
    <div className="lp">
      <header>
        <div className="lp-wrap lp-nav">
          <Link className="lp-brand" href="/">
            <span className="lp-mark">E</span>
            <b>E-Vuze</b>
            <span>Healthcare platform</span>
          </Link>

          <nav className="lp-links">
            <a href="#record">The record</a>
            <a href="#views">For pharmacies</a>
            <a href="#views">For hospitals</a>
            <a href="#flow">How it works</a>
          </nav>

          <div className="lp-actions">
            <LanguageSwitcher />
            <Link className="lp-btn" href="/login">
              Sign in
            </Link>
            <Link className="lp-btn is-solid" href="/signup">
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="lp-wrap">
        <section className="lp-hero" id="record">
          <div>
            <p className="lp-kicker">Kigali · Rwanda</p>
            <h1 className="lp-h1">
              Every prescription,
              <br />
              in the right hands.
            </h1>
            <p className="lp-lede">
              Pharmacies, hospitals and patients on one record — stock, orders, ward and billing in the same place, so a script
              never waits in the wrong queue.
            </p>
            <div className="lp-cta">
              <Link className="lp-btn is-solid" href="/signup">
                Create an account
              </Link>
              <Link className="lp-btn" href="/login">
                Sign in
              </Link>
            </div>
            <p className="lp-note">
              <b>Staff accounts are verified</b> before they can prescribe, dispense or bill.
            </p>
          </div>

          <div>
            <div className="lp-record" aria-hidden>
              <div className="lp-record-head">
                <span>One shared record</span>
                <span className="lp-chip">Ready for pickup</span>
              </div>
              <b>Amoxicillin 500mg · 21 capsules</b>
              <p className="lp-meta">RX-4082 · CHUK Cardiology — Kacyiru Pharmacy</p>
              <div className="lp-steps">
                <div className="lp-step is-done">
                  <i />
                  <span>1. Prescribed</span>
                </div>
                <div className="lp-step is-done">
                  <i />
                  <span>2. Verified</span>
                </div>
                <div className="lp-step">
                  <i />
                  <span>3. Dispensed</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section" id="views">
          <div className="lp-head">
            <h2 className="lp-h2">One record, three views.</h2>
            <p>Each role sees only what it needs. The record underneath is the same.</p>
          </div>

          <div className="lp-views">
            <article className="lp-view">
              <span className="lp-tag">Patients</span>
              <h3>Your medication, in order.</h3>
              <ul>
                <li>Order and track prescriptions from a phone</li>
                <li>See which nearby pharmacy has stock</li>
                <li>One history instead of a folder of receipts</li>
              </ul>
              {patientEnabled && <Link href="/signup">Create a patient account →</Link>}
            </article>

            <article className="lp-view">
              <span className="lp-tag">Pharmacy</span>
              <h3>Stock that answers back.</h3>
              <ul>
                <li>Branch stock, orders and transfers in one place</li>
                <li>Point of sale that leaves a real receipt</li>
                <li>Orders arrive with the prescription attached</li>
              </ul>
              <Link href="/signup?type=pharmacy">Register a pharmacy →</Link>
            </article>

            <article className="lp-view">
              <span className="lp-tag">Hospital</span>
              <h3>The ward, without the paper.</h3>
              <ul>
                <li>Patient record, admissions and vitals</li>
                <li>Consultations that write back to the chart</li>
                <li>Billing and insurance on the same encounter</li>
              </ul>
              <Link href="/signup?type=hospital">Register a hospital →</Link>
            </article>
          </div>
        </section>

        <section className="lp-section" id="flow">
          <div className="lp-head">
            <h2 className="lp-h2">How a script moves.</h2>
            <p>Four steps, one record. Every hand-off leaves a name and a time.</p>
          </div>

          <div className="lp-flow">
            <div>
              <em>01</em>
              <b>Prescribed</b>
              <p>A clinician writes it during the consultation, not on a slip.</p>
            </div>
            <div>
              <em>02</em>
              <b>Verified</b>
              <p>The pharmacy checks dose and stock before anything is dispensed.</p>
            </div>
            <div>
              <em>03</em>
              <b>Dispensed</b>
              <p>Stock moves, the sale is recorded, the patient gets a receipt.</p>
            </div>
            <div>
              <em>04</em>
              <b>Recorded</b>
              <p>The encounter closes back into the patient&apos;s history.</p>
            </div>
          </div>
        </section>

        <section className="lp-trust">
          <div>
            <h2 className="lp-h2">Built for how Rwandan care actually runs.</h2>
            <p>
              One facility, one login, one scope. A pharmacist never reads a ward note; a receptionist never sees the
              dispensary ledger.
            </p>
          </div>
          <ul>
            <li>
              <b>MOH &amp; Rwanda FDA aligned</b>
              Registration and licensing reflected in the flow
            </li>
            <li>
              <b>Role-scoped access</b>
              Staff see their facility, not the network
            </li>
            <li>
              <b>Email-verified accounts</b>
              No account acts before the inbox is confirmed
            </li>
            <li>
              <b>Every hand-off stamped</b>
              Who prescribed, verified and dispensed
            </li>
          </ul>
        </section>

        <footer className="lp-footer">
          <Link className="lp-brand" href="/">
            <span className="lp-mark">E</span>
            <span>
              <b>E-Vuze</b>
              <br />
              <span style={{ fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-muted, #5B6670)' }}>
                Healthcare platform
              </span>
            </span>
          </Link>

          <div className="lp-cols">
            <div>
              <h4>Product</h4>
              <a href="#record">The record</a>
              <a href="#views">For pharmacies</a>
              <a href="#views">For hospitals</a>
              <a href="#views">For patients</a>
            </div>
            <div>
              <h4>Company</h4>
              <Link href="/login">Sign in</Link>
              <Link href="/signup">Create account</Link>
              <a href={`mailto:${SUPPORT_EMAIL}`}>Contact</a>
            </div>
          </div>

          <div className="lp-base">
            © 2026 E-Vuze
            <br />
            Kigali, Rwanda
          </div>
        </footer>
      </main>
    </div>
  );
}
