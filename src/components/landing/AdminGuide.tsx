'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { TRACK_IDS } from '@/lib/tutorial/tracks';

/**
 * The admin guide: four short, text-only steps (two for the super admin, two for the system admin).
 * No screenshots on purpose: the admin screens show real platform data, so there is nothing safe to capture.
 * Shown on /how-it-works?track=admin, and first for a signed-in admin.
 */
const STEPS: Array<{ id: string; who: 'super' | 'system'; href: string }> = [
  { id: 'adminQueue', who: 'super', href: '/super-admin/dashboard' },
  { id: 'adminReview', who: 'super', href: '/super-admin/verification' },
  { id: 'adminHealth', who: 'system', href: '/system-admin/dashboard' },
  { id: 'adminSetup', who: 'system', href: '/system-admin/setup-check' },
];

export default function AdminGuide({ headingLevel = 'h1' }: { headingLevel?: 'h1' | 'h2' }) {
  const { t } = useTranslation();
  const Heading = headingLevel;
  const StepHeading = headingLevel === 'h1' ? 'h2' : 'h3';
  return (
    <div className="hw" data-testid="admin-guide">
      <header className="hw-head">
        <p className="ev-eyebrow">{t('howto.eyebrow')}</p>
        <Heading className="hw-title">{t('adminGuide.title')}</Heading>
        <p className="hw-lede">{t('adminGuide.lede')}</p>
      </header>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2" aria-label={t('adminGuide.title')}>
        {STEPS.map((s, i) => (
          <li key={s.id} id={s.id} className="flex scroll-mt-24 flex-col gap-2 rounded-tile border border-rule bg-tile p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
              <span className="lv-sr">{t('howto.stepOf', { n: i + 1, total: STEPS.length })}: </span>
              <span aria-hidden="true">{i + 1} · </span>
              {s.who === 'super' ? t('adminShell.roleSuper') : t('adminShell.roleSystem')}
            </p>
            <StepHeading className="font-display text-[18px] leading-tight text-ink">{t(`howto.steps.${s.id}.t`)}</StepHeading>
            <p className="text-[14px] leading-relaxed text-muted">{t(`howto.steps.${s.id}.b`)}</p>
            <Link href={s.href} className="mt-auto inline-flex min-h-11 items-center text-[14px] font-semibold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              {t('adminGuide.open')} &rarr;
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-[14px] text-muted">{t('adminGuide.others')}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {TRACK_IDS.map((id) => (
          <li key={id}>
            <Link href={`/how-it-works?track=${id}`} className="inline-flex min-h-11 items-center rounded-control border border-rule bg-tile px-3 text-[14px] font-semibold text-ink hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              {t(`howto.tab${id[0].toUpperCase()}${id.slice(1)}`)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
