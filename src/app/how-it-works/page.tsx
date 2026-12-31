import type { Metadata } from 'next';
import { canonicalFor } from '@/lib/siteMeta';
import HowItWorksClient from './HowItWorksClient';
import '../landing.css';

export const metadata: Metadata = {
  title: 'How E-Vuze works: step by step guides',
  description:
    'Short, step by step guides with real screens: find a medicine and reserve it, book a visit in person or by video, handle an order and the counter till, check a patient in and issue a prescription.',
  ...canonicalFor('/how-it-works'),
};

export default function Page() {
  return <HowItWorksClient />;
}
