import type { Metadata } from 'next';
import { canonicalFor } from '@/lib/siteMeta';
import FindClient from './FindClient';

export const metadata: Metadata = {
  title: 'Find medicine near you — E-Vuze',
  description:
    'Check which pharmacies in Kigali have your medicine in stock and what it costs. No account needed to look.',
  robots: { index: true, follow: true },
  ...canonicalFor('/find'),
};

export default function FindPage() {
  return <FindClient />;
}
