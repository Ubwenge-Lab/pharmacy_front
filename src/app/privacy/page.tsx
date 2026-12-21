import type { Metadata } from 'next';
import LegalShell, { Placeholder, Tbc } from '@/components/legal/LegalShell';

export const metadata: Metadata = {
  title: 'Privacy policy (draft) — E-Vuze',
  description: 'How the E-Vuze patient app and web portal handle your information. Draft for owner review.',
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy" other={{ href: '/terms', label: 'Terms of use (draft)' }}>
      <p>
        This policy explains what the E-Vuze patient app and web portal do with your information. We wrote it in plain
        English from what the product actually does today. Effective date: <Tbc>effective date</Tbc>.
      </p>

      <h2 id="who">1. Who we are</h2>
      <p>
        E-Vuze is run by Ubwenge Lab in Kigali, Rwanda. In this policy, “we” and “us” mean E-Vuze / Ubwenge Lab. Legal
        entity name and registration details: <Tbc>legal entity</Tbc>. Contact: <Placeholder>contact email</Placeholder>.
      </p>

      <h2 id="collect">2. What we collect</h2>
      <ul>
        <li><b>Account details:</b> your email address, name and phone number.</li>
        <li>
          <b>Health-related information you give us:</b> photos or PDFs of prescriptions (“scans”), prescriptions, medicine
          orders, appointments, and registrations with hospitals.
        </li>
        <li>
          <b>Approximate location, only if you allow it:</b> when you share your location in the app or website, it is used
          to rank pharmacies by distance for that search. It is not stored on our servers.{' '}
          <Tbc>confirm that the signed-in location setting also does not keep a stored location</Tbc>
        </li>
        <li>
          <b>Technical logs:</b> our servers keep logs to find and fix problems. Personal information is redacted from
          them.
        </li>
        <li>
          <b>Crash and error reports:</b> sent without personal data so we can fix bugs.
        </li>
      </ul>
      <p>You can browse medicines and see doctor availability without an account. An account is needed to order, book or upload.</p>

      <h2 id="why">3. Why we use it</h2>
      <ul>
        <li>To create and secure your account and sign you in.</li>
        <li>To send your prescription requests and orders to the pharmacy you choose, and to book appointments with the hospital you choose.</li>
        <li>To show you your own records, order status and notifications.</li>
        <li>To keep the service working and secure, and to fix errors.</li>
      </ul>
      <p>
        If you upload a prescription image, it may be read by an automated service to suggest medicine names. A pharmacist
        or doctor still checks the typed items. Provider and handling details: <Tbc>automated prescription-reading provider</Tbc>.
      </p>
      <p>Legal basis for processing under Rwandan law: <Tbc>legal basis / data protection law reference</Tbc>.</p>

      <h2 id="who-sees">4. Who sees your information</h2>
      <ul>
        <li>
          <b>The pharmacy or hospital you choose.</b> Only staff of that organisation can see what you send them (for
          example an order, a prescription request or an appointment). Access is limited by role and by organisation.
        </li>
        <li>Doctors and clinic staff who treat you can see the prescriptions and records linked to your care at their hospital.</li>
        <li>Our hosting and technical service providers, who store or process data for us to run the service.</li>
        <li>We do not sell your information and we do not show ads.</li>
      </ul>

      <h2 id="stored">5. Where it is stored</h2>
      <p>
        Your information is stored with cloud hosting providers. Prescription scans are kept in private cloud object
        storage, not in the main database. Region and country of storage: <Tbc>hosting region details</Tbc>. Names of
        hosting providers to list here: <Tbc>provider list</Tbc>.
      </p>

      <h2 id="retention">6. How long we keep it</h2>
      <ul>
        <li>
          <b>Prescription scans</b> are deleted when you delete your account (you can also delete a single scan yourself).
          Images embedded directly in a prescription record are cleared at the same time.
        </li>
        <li>
          <b>Clinical and billing records</b> (prescriptions, orders, appointments, invoices) are kept after you delete your
          account, but anonymously: they are no longer tied to your name or contact details. Retention period:{' '}
          <Tbc>retention period</Tbc>.
        </li>
        <li>Duplicate-request protection keys and expired sign-in sessions are cleaned automatically every day.</li>
        <li>
          Copies in database backups and in requests already sent to service providers are outside the account-deletion
          step. How long backups are kept: <Tbc>backup retention</Tbc>.
        </li>
      </ul>

      <h2 id="rights">7. Your rights and choices</h2>
      <ul>
        <li><b>Download my data:</b> available in the app and in the web portal under your patient profile.</li>
        <li><b>Delete my account:</b> available in the app (Profile, Delete account) and in the web portal under your patient profile.</li>
        <li>You can delete your uploaded scans yourself, and you can turn off location sharing at any time in your device or browser settings.</li>
        <li>For correction or any other request, write to <Placeholder>contact email</Placeholder>. Rights recognised under Rwandan law: <Tbc>list of statutory rights</Tbc>.</li>
      </ul>

      <h2 id="security">8. How we protect it</h2>
      <ul>
        <li>Data is encrypted in transit (HTTPS).</li>
        <li>Passwords are stored hashed, not in readable form.</li>
        <li>Each device gets its own sign-in session. Signing out on one device does not sign out the others, and changing your password signs out every device.</li>
        <li>Scans are viewed through signed links that expire after five minutes. Storage is private.</li>
        <li>Access is limited by role and by organisation, and sign-in and other sensitive requests are rate limited.</li>
        <li>Logs have personal information redacted.</li>
      </ul>
      <p>No system is perfectly secure. If a breach affects you, we will notify you as required: <Tbc>breach notification duty and timeline</Tbc>.</p>

      <h2 id="children">9. Children</h2>
      <p>
        E-Vuze is for adults. It is not designed for children. A parent or guardian may manage care for a child in the
        way a hospital or pharmacy allows. Minimum age and guardian rules: <Tbc>age rules</Tbc>.
      </p>

      <h2 id="changes">10. Changes to this policy</h2>
      <p>
        When we change this policy we will update this page and its effective date. How we will tell you about material changes: <Tbc>notice method</Tbc>.
      </p>

      <h2 id="contact">11. Contact</h2>
      <p>
        Questions or requests: <Placeholder>contact email</Placeholder>. Supervisory authority details:{' '}
        <Tbc>data protection authority</Tbc>.
      </p>
    </LegalShell>
  );
}
