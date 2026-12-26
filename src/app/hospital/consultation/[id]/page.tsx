'use client';

import { use, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ConsultationRoom from '@/components/consultation/ConsultationRoom';

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

/** Doctor's video room (the existing route). The patient's lives at /patient/consultation/[id]. */
export default function TelemedicineRoomPage({ params }: PageProps) {
  const resolved = params instanceof Promise ? use(params) : params;
  const { user } = useAuth();
  const router = useRouter();
  const isPatient = user?.role === 'PATIENT';
  // Patients have their own room page; this route stays staff-facing.
  useEffect(() => {
    if (isPatient) router.replace(`/patient/consultation/${resolved.id}`);
  }, [isPatient, resolved.id, router]);
  if (isPatient) return null;
  return <ConsultationRoom audience="doctor" appointmentId={resolved.id} />;
}
