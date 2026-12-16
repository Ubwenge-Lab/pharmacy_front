'use client';

import PageHeader from '@/components/shell/PageHeader';

/**
 * Page opening used by every patient screen: the shared PageHeader (eyebrow, serif
 * title, one sentence, facts on a hairline) with the patient portal's eyebrow.
 */
export function PageHeading({
  title,
  lede,
  action,
  eyebrow,
  facts,
  className,
}: {
  title: string;
  lede?: React.ReactNode;
  action?: React.ReactNode;
  eyebrow?: string;
  facts?: Array<{ label: string; value: string }>;
  className?: string;
}) {
  return (
    <div className={className}>
      <PageHeader eyebrow={eyebrow ?? 'Patient'} title={title} lede={lede} facts={facts} actions={action} />
    </div>
  );
}
