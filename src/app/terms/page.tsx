import type { Metadata } from 'next';
import LegalShell, { Placeholder, Tbc } from '@/components/legal/LegalShell';

export const metadata: Metadata = {
  title: 'Terms of use (draft) — E-Vuze',
  description: 'Short draft terms of use for the E-Vuze patient app and web portal. Draft for owner review.',
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <LegalShell title="Terms of use" other={{ href: '/privacy', label: 'Privacy policy (draft)' }}>
      <p>
        This is a short draft of the rules for using E-Vuze. It is a placeholder for legal review, not final terms.
        Effective date: <Tbc>effective date</Tbc>.
      </p>

      <h2 id="service">1. The service</h2>
      <p>
        E-Vuze connects patients with pharmacies and hospitals: you can find medicines, send prescription requests,
        place orders and book appointments. E-Vuze is run by Ubwenge Lab, Kigali, Rwanda (legal entity:{' '}
        <Tbc>legal entity</Tbc>).
      </p>

      <h2 id="medical">2. Not medical advice</h2>
      <p>
        E-Vuze is not a medical device and does not diagnose or treat. Prescriptions are reviewed by the pharmacy or
        hospital you choose. In an emergency, contact emergency services or go to the nearest facility.
      </p>

      <h2 id="account">3. Your account</h2>
      <p>
        Give accurate details, keep your password private, and tell us if you think someone else has used your account.
        You can delete your account in the app or web portal.
      </p>

      <h2 id="use">4. Acceptable use</h2>
      <p>
        Do not upload content that is not yours or not a real prescription, do not try to access other people’s data, and
        do not disrupt the service.
      </p>

      <h2 id="orders">5. Orders and payments</h2>
      <p>
        Orders are fulfilled by the pharmacy you choose, which sets availability and prices. Payment and refund terms:{' '}
        <Tbc>payment and refund terms</Tbc>.
      </p>

      <h2 id="liability">6. Liability, governing law and disputes</h2>
      <p>
        <Tbc>liability limits, governing law and dispute resolution</Tbc>
      </p>

      <h2 id="privacy">7. Privacy</h2>
      <p>
        How we handle your information is described in the <a href="/privacy">privacy policy</a>.
      </p>

      <h2 id="changes">8. Changes and contact</h2>
      <p>
        We may update these terms and will update this page when we do. Contact: <Placeholder>contact email</Placeholder>.
      </p>
    </LegalShell>
  );
}
