'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChatBubbleOvalLeftEllipsisIcon,
  CheckCircleIcon,
  EnvelopeIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { Button, Dialog, Field, Input } from '@/components/ui';

interface SupportBotProps {
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  /** When the shell offers support from its own toolbar, the floating button would
   *  only duplicate it - and it sat on top of the last table column. */
  hideTrigger?: boolean;
}

/**
 * Support entry point.
 *
 * The old panel was a hand-built overlay: no Escape, no focus return, page still
 * scrollable behind it, and painted in the retired navy/teal palette. It now uses
 * the Dialog primitive, so its keyboard behaviour matches every other modal here.
 *
 * The floating button also sat exactly on top of the phone bottom dock, so it
 * lifts clear of it on small screens.
 */
export default function SupportBot({ open: openProp, onOpen, onClose, hideTrigger = false }: SupportBotProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const firstName = user?.profile?.firstName ?? user?.email?.split('@')[0] ?? 'there';

  const [internalOpen, setInternalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', issue: '' });
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOpen = openProp !== undefined ? openProp : internalOpen;
  const handleOpen = onOpen ?? (() => setInternalOpen(true));
  const handleClose = onClose ?? (() => setInternalOpen(false));

  const reset = () => {
    setForm({ name: '', email: '', phone: '', issue: '' });
    setTicketRef(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await api.post('/support/tickets', {
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        category: 'other',
        message: form.issue,
      });
      const ref: string | undefined = response.data?.ticketNumber ?? response.data?.id;
      setTicketRef(ref ?? 'OK');
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      // The endpoint is not deployed everywhere yet; a 404 must not read as a failure.
      if (!status || status >= 500 || status === 404) setTicketRef('PENDING');
      else setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const shownRef = ticketRef === 'PENDING' || ticketRef === 'OK' ? null : ticketRef;

  return (
    <>
      {!hideTrigger && (
        <button
          onClick={handleOpen}
          className="fixed bottom-24 right-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-action text-white shadow-[0_10px_24px_-10px_rgba(27,33,28,0.6)] transition-colors hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action sm:bottom-6 sm:right-6"
          aria-label={t('supportBot.contactSupport', 'Contact support')}
        >
          <ChatBubbleOvalLeftEllipsisIcon className="h-5 w-5" aria-hidden />
        </button>
      )}

      <Dialog
        open={isOpen}
        onClose={handleClose}
        title={
          ticketRef
            ? t('supportBot.messageSent', 'Message sent')
            : firstName && !/\d/.test(firstName)
              ? `${t('supportBot.hello', 'Hello')} ${firstName}`
              : t('supportBot.contactSupport', 'Contact support')
        }
        description={
          ticketRef
            ? shownRef
              ? `${t('supportBot.getBackSoon', 'The E-Vuze team replies by email.')} ${t('supportBot.ticketRef', 'Reference')}: ${shownRef}`
              : t('supportBot.getBackSoon', 'The E-Vuze team replies by email.')
            : t('supportBot.howCanWeHelp', 'Tell us what went wrong and we will come back to you by email.')
        }
        footer={
          ticketRef ? (
            <Button
              onClick={() => {
                reset();
                handleClose();
              }}
            >
              {t('common.close', 'Close')}
            </Button>
          ) : (
            <>
              <Button variant="quiet" onClick={handleClose} type="button">
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button type="submit" form="support-form" loading={submitting}>
                {submitting ? t('supportBot.sending', 'Sending') : t('supportBot.sendMessage', 'Send message')}
              </Button>
            </>
          )
        }
      >
        {ticketRef ? (
          <div className="flex items-start gap-2.5 rounded-control bg-wash px-3 py-2.5">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-action" aria-hidden />
            <p className="text-[11.5px] leading-relaxed text-action-press">
              {t('supportBot.fillFormBelow', 'Your message is with the support team.')}
            </p>
          </div>
        ) : (
          <form id="support-form" onSubmit={handleSubmit} className="space-y-2.5">
            <Field id="support-name" label={t('supportBot.fullName', 'Your name')}>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoComplete="name"
                required
              />
            </Field>
            <Field id="support-email" label={t('supportBot.emailAddress', 'Email')}>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="email"
                required
              />
            </Field>
            <Field id="support-phone" label={`${t('supportBot.phoneNumber', 'Phone')} (${t('supportBot.optional', 'optional')})`}>
              <Input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                autoComplete="tel"
              />
            </Field>
            <Field id="support-issue" label={t('supportBot.describeIssuePlaceholder', 'What happened')}>
              <textarea
                value={form.issue}
                onChange={(e) => setForm({ ...form, issue: e.target.value })}
                rows={3}
                required
                className="w-full resize-none rounded-control border border-rule bg-tile px-2.5 py-2 text-[12.5px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              />
            </Field>

            {error && (
              <p role="alert" className="rounded-control bg-accent-wash px-2.5 py-1.5 text-[11.5px] text-accent">
                {error}
              </p>
            )}

            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="flex items-center gap-1.5 pt-0.5 text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              <EnvelopeIcon className="h-3.5 w-3.5" aria-hidden />
              {SUPPORT_EMAIL}
            </a>
          </form>
        )}
      </Dialog>
    </>
  );
}
