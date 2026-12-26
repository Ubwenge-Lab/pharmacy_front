import type { Metadata } from 'next';
import PrivacyBody from '@/components/legal/PrivacyBody';

// i18n-fallback: server metadata, English only (the reference text).
export const metadata: Metadata = {
  title: 'Privacy policy (draft) — E-Vuze',
  description: 'How the E-Vuze patient app and web portal handle your information. Draft for owner review.',
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return <PrivacyBody />;
}
