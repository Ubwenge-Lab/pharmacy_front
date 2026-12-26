'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Drawer } from '@/components/ui/Drawer';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { normaliseLang } from '@/lib/tutorial/tracks';
import { HELP, TOPICS, TUTORIAL_LANGS, buildRequestMailto, taskHref, type HelpRole, type Topic } from './helpTasks';

const FIELD =
  'w-full rounded-control border border-rule bg-canvas px-3 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action';

/**
 * "?" in the top bar. Opens a right-hand sheet with the role's key tasks (each links to the matching step of the
 * animated guide) and a small "Request a tutorial" form that opens a prefilled email.
 */
export default function HelpButton({ role }: { role: HelpRole }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic>('other');
  const [lang, setLang] = useState<string>(normaliseLang(i18n.language));
  const [details, setDetails] = useState('');
  const uid = useId();

  const mailto = buildRequestMailto({
    to: SUPPORT_EMAIL,
    topicLabel: t(`help.topics.${topic}`),
    langLabel: t(`help.langs.${lang}`),
    details,
    labels: {
      subject: t('help.mailSubject'),
      topic: t('help.topic'),
      language: t('help.language'),
      details: t('help.details'),
    },
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('help.button')}
        title={t('help.button')}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-rule bg-tile text-[16px] font-semibold text-action transition-colors hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
      >
        <span aria-hidden>?</span>
      </button>

      <Drawer open={open} onClose={() => setOpen(false)} title={t('help.title')} subtitle={t('help.subtitle')}>
        <div className="flex flex-col gap-6 p-4">
          <section aria-labelledby={`${uid}-tasks`}>
            <h3 id={`${uid}-tasks`} className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('help.tasksTitle')}
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {HELP[role].tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href={taskHref(task)}
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center justify-between gap-3 rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] font-semibold text-ink hover:border-action focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
                  >
                    <span>{t(`howto.steps.${task.id}.t`)}</span>
                    <span aria-hidden className="text-action">
                      &rarr;
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              href={`/how-it-works?track=${HELP[role].track}`}
              onClick={() => setOpen(false)}
              className="mt-3 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-action underline underline-offset-4"
            >
              {t('help.openAll')}
            </Link>
          </section>

          <section aria-labelledby={`${uid}-req`} className="border-t border-rule pt-5">
            <h3 id={`${uid}-req`} className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('help.requestTitle')}
            </h3>
            <p className="mt-1 text-[14px] text-muted">{t('help.requestLede')}</p>
            <div className="mt-3 flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-[14px] font-semibold text-ink" htmlFor={`${uid}-topic`}>
                {t('help.topic')}
                <select
                  id={`${uid}-topic`}
                  className={`${FIELD} min-h-[44px]`}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as Topic)}
                >
                  {TOPICS.map((k) => (
                    <option key={k} value={k}>
                      {t(`help.topics.${k}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[14px] font-semibold text-ink" htmlFor={`${uid}-lang`}>
                {t('help.language')}
                <select id={`${uid}-lang`} className={`${FIELD} min-h-[44px]`} value={lang} onChange={(e) => setLang(e.target.value)}>
                  {TUTORIAL_LANGS.map((k) => (
                    <option key={k} value={k}>
                      {t(`help.langs.${k}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[14px] font-semibold text-ink" htmlFor={`${uid}-details`}>
                {t('help.details')}
                <textarea
                  id={`${uid}-details`}
                  className={`${FIELD} min-h-[88px] py-2`}
                  rows={3}
                  maxLength={600}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />
              </label>
              <p className="text-[12px] text-muted">{t('help.privacyNote')}</p>
              {/* A plain mailto link: opens the person's mail app prefilled. No back-end route exists for this yet. */}
              <a
                href={mailto}
                className="inline-flex min-h-[44px] items-center justify-center rounded-control bg-action px-4 text-[14px] font-semibold text-white hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                {t('help.send')}
              </a>
            </div>
          </section>
        </div>
      </Drawer>
    </>
  );
}
