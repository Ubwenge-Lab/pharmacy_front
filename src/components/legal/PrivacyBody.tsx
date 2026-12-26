'use client';

import { LegalShell, Section, Summary, L } from '@/components/legal/LegalShell';

/** Body of the privacy policy page. Every sentence lives in the dictionaries (legalC.*); the English text is the reference. */
export default function PrivacyBody() {
  return (
    <LegalShell titleId="legalC.privTitle" otherHref="/terms" otherId="legalC.termsLink">
      <p><L k="legalC.privIntro" /></p>
      <Summary>
          <li><L k="legalC.privSum1" /></li>
          <li><L k="legalC.privSum2" /></li>
          <li><L k="legalC.privSum3" /></li>
          <li><L k="legalC.privSum4" /></li>
      </Summary>

      <Section id="who" n={1} headingId="legalC.privH1" pending>
        <p><L k="legalC.priv1P1" /></p>
      </Section>

      <Section id="collect" n={2} headingId="legalC.privH2" pending>
        <ul>
          <li><L k="legalC.priv2L1_1" /></li>
          <li><L k="legalC.priv2L1_2" /></li>
          <li><L k="legalC.priv2L1_3" /></li>
          <li><L k="legalC.priv2L1_4" /></li>
          <li><L k="legalC.priv2L1_5" /></li>
        </ul>
        <p><L k="legalC.priv2P2" /></p>
      </Section>

      <Section id="why" n={3} headingId="legalC.privH3" pending>
        <ul>
          <li><L k="legalC.priv3L1_1" /></li>
          <li><L k="legalC.priv3L1_2" /></li>
          <li><L k="legalC.priv3L1_3" /></li>
          <li><L k="legalC.priv3L1_4" /></li>
        </ul>
        <p><L k="legalC.priv3P2" /></p>
        <p><L k="legalC.priv3P3" /></p>
      </Section>

      <Section id="who-sees" n={4} headingId="legalC.privH4" pending>
        <ul>
          <li><L k="legalC.priv4L1_1" /></li>
          <li><L k="legalC.priv4L1_2" /></li>
          <li><L k="legalC.priv4L1_3" /></li>
          <li><L k="legalC.priv4L1_4" /></li>
        </ul>
      </Section>

      <Section id="stored" n={5} headingId="legalC.privH5" pending>
        <p><L k="legalC.priv5P1" /></p>
      </Section>

      <Section id="retention" n={6} headingId="legalC.privH6" pending>
        <ul>
          <li><L k="legalC.priv6L1_1" /></li>
          <li><L k="legalC.priv6L1_2" /></li>
          <li><L k="legalC.priv6L1_3" /></li>
          <li><L k="legalC.priv6L1_4" /></li>
        </ul>
      </Section>

      <Section id="rights" n={7} headingId="legalC.privH7" pending>
        <ul>
          <li><L k="legalC.priv7L1_1" /></li>
          <li><L k="legalC.priv7L1_2" /></li>
          <li><L k="legalC.priv7L1_3" /></li>
          <li><L k="legalC.priv7L1_4" /></li>
        </ul>
      </Section>

      <Section id="security" n={8} headingId="legalC.privH8" pending>
        <ul>
          <li><L k="legalC.priv8L1_1" /></li>
          <li><L k="legalC.priv8L1_2" /></li>
          <li><L k="legalC.priv8L1_3" /></li>
          <li><L k="legalC.priv8L1_4" /></li>
          <li><L k="legalC.priv8L1_5" /></li>
          <li><L k="legalC.priv8L1_6" /></li>
        </ul>
        <p><L k="legalC.priv8P2" /></p>
      </Section>

      <Section id="children" n={9} headingId="legalC.privH9" pending>
        <p><L k="legalC.priv9P1" /></p>
      </Section>

      <Section id="changes" n={10} headingId="legalC.privH10" pending>
        <p><L k="legalC.priv10P1" /></p>
      </Section>

      <Section id="contact" n={11} headingId="legalC.privH11" pending>
        <p><L k="legalC.priv11P1" /></p>
      </Section>
    </LegalShell>
  );
}
