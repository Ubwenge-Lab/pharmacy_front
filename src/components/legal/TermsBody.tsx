'use client';

import { LegalShell, Section, Summary, L } from '@/components/legal/LegalShell';

/** Body of the terms of use page. Every sentence lives in the dictionaries (legalC.*); the English text is the reference. */
export default function TermsBody() {
  return (
    <LegalShell titleId="legalC.termsTitle" otherHref="/privacy" otherId="legalC.privLink">
      <p><L k="legalC.termsIntro" /></p>
      <Summary>
          <li><L k="legalC.termsSum1" /></li>
          <li><L k="legalC.termsSum2" /></li>
          <li><L k="legalC.termsSum3" /></li>
      </Summary>

      <Section id="service" n={1} headingId="legalC.termsH1">
        <p><L k="legalC.terms1P1" /></p>
      </Section>

      <Section id="medical" n={2} headingId="legalC.termsH2">
        <p><L k="legalC.terms2P1" /></p>
      </Section>

      <Section id="account" n={3} headingId="legalC.termsH3">
        <p><L k="legalC.terms3P1" /></p>
      </Section>

      <Section id="use" n={4} headingId="legalC.termsH4">
        <p><L k="legalC.terms4P1" /></p>
      </Section>

      <Section id="orders" n={5} headingId="legalC.termsH5">
        <p><L k="legalC.terms5P1" /></p>
      </Section>

      <Section id="liability" n={6} headingId="legalC.termsH6">
        <p><L k="legalC.terms6P1" /></p>
      </Section>

      <Section id="privacy" n={7} headingId="legalC.termsH7">
        <p><L k="legalC.terms7P1" /></p>
      </Section>

      <Section id="changes" n={8} headingId="legalC.termsH8">
        <p><L k="legalC.terms8P1" /></p>
      </Section>
    </LegalShell>
  );
}
