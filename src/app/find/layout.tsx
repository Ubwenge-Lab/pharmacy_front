import type { Metadata } from 'next';
import { canonicalFor } from '@/lib/siteMeta';

// Public browse area: nothing under /find requires a login, and the auth
// middleware does not match it.
export const metadata: Metadata = {
  ...canonicalFor('/find'),
};

export default function FindLayout({ children }: { children: React.ReactNode }) {
  return children;
}
