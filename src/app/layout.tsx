// frontend/src/app/layout.tsx - Root Layout

import type { Metadata, Viewport } from 'next';
import { Inter, Fraunces } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { Toaster } from 'react-hot-toast';
import { toasterOptions } from '@/lib/notify';
import I18nProvider from '@/components/providers/I18nProvider';
import ApiWakeBanner from '@/components/shared/ApiWakeBanner';
import SentryInit from '@/components/SentryInit';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import MotionRoot from '@/components/ui/MotionRoot';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'E-Vuze Healthcare Hub',
  description: 'Rwanda\'s unified healthcare management system',
  appleWebApp: { capable: true, title: 'E-Vuze', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#1F5D4C',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${fraunces.variable} ${inter.className}`}>
        <SentryInit />
        <ServiceWorkerRegister />
        <MotionRoot />
        <I18nProvider>
          <ApiWakeBanner />
          <AuthProvider>
            <CartProvider>
              {children}
              <Toaster position="top-right" toastOptions={toasterOptions} />
            </CartProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}