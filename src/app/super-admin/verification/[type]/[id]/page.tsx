'use client';

import { useParams } from 'next/navigation';
import SubjectReview from '@/components/verification/SubjectReview';
import type { SubjectType } from '@/lib/verification';

const TYPES: SubjectType[] = ['PHARMACY', 'HOSPITAL', 'BRANCH'];

export default function VerificationSubjectPage() {
  const params = useParams<{ type: string; id: string }>();
  const type = (params?.type ?? '').toUpperCase() as SubjectType;
  const id = params?.id ?? '';
  if (!TYPES.includes(type) || !id) return null;
  return <SubjectReview type={type} id={id} />;
}
