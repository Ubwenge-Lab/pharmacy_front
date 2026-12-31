'use client';

import { use } from 'react';
import ConsultationRoom from '@/components/consultation/ConsultationRoom';

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

/** Patient's video room. The patient layout above already requires a signed-in PATIENT. */
export default function PatientConsultationPage({ params }: PageProps) {
  const resolved = params instanceof Promise ? use(params) : params;
  return <ConsultationRoom audience="patient" appointmentId={resolved.id} />;
}
