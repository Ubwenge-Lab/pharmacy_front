import type { Metadata, Viewport } from 'next';
import CashierGate from '@/components/counter/CashierGate';

// The till installs as its own app: its manifest starts at /cashier.
export const metadata: Metadata = {
  title: 'E-Vuze Counter',
  manifest: '/cashier.webmanifest',
  appleWebApp: { capable: true, title: 'Counter', statusBarStyle: 'default' },
};

// viewport-fit=cover lets the till use the whole screen; the shell pads the safe areas.
export const viewport: Viewport = {
  themeColor: '#1F5D4C',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
};

export default function CashierLayout({ children }: { children: React.ReactNode }) {
  return <CashierGate>{children}</CashierGate>;
}
