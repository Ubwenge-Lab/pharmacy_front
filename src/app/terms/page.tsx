import type { Metadata } from 'next';
import TermsBody from '@/components/legal/TermsBody';

// i18n-fallback: server metadata, English only (the reference text).
export const metadata: Metadata = {
  title: 'Terms of use (draft) — E-Vuze',
  description: 'Short draft terms of use for the E-Vuze patient app and web portal. Draft for owner review.',
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <TermsBody />;
}
