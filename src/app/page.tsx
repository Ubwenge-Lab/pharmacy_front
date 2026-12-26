import type { Metadata } from 'next';
import { canonicalFor } from '@/lib/siteMeta';
import LandingClient from './LandingClient';
import './landing.css';

export const metadata: Metadata = {
  title: 'E-Vuze — Find medicine at pharmacies in Kigali',
  description:
    'Check which pharmacies near you have your medicine in stock, and keep prescriptions, orders and appointments in one place. No account needed to look.',
  ...canonicalFor('/'),
};

export default function Home() {
  return <LandingClient />;
}
