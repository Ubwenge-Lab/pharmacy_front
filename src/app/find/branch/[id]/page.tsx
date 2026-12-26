import type { Metadata } from 'next';
import { canonicalFor } from '@/lib/siteMeta';
import BranchClient from './BranchClient';

const BASE_META: Metadata = {
  title: 'Pharmacy branch — E-Vuze',
  // Client-rendered only (the server sends no branch content), so keep it out of the index.
  robots: { index: false, follow: true },
  description: 'Address, opening hours and directions for a pharmacy branch on E-Vuze. No account needed to look.',
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { ...BASE_META, ...canonicalFor(`/find/branch/${encodeURIComponent(id)}`) };
}

export default async function BranchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BranchClient id={id} />;
}
