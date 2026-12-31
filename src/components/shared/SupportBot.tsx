'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowTopRightOnSquareIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  CheckCircleIcon,
  EnvelopeIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/constants';
import { Button, Dialog, Field, Input, Textarea } from '@/components/ui';

/**
 * Contact support.
 *
 * Two corrections:
 *
 *  1. The trigger was a floating button pinned bottom-right. On every phone layout
 *     it sat on top of the content - the last card's price, an order's "Add"
 *     button - and above a bottom dock there is no corner that stays clear. The
 *     trigger now lives in the topbar, where the other actions are.
 *  2. When the ticket endpoint was missing or failed with a 5xx, the form reported
 *     a made-up 'PENDING' reference and thanked the patient. Nothing had been sent
 *     and no ticket existed. Failures now say so and offer the mailbox instead.
 */

interface SupportBotProps {
  /** Controlled open state. Omit to let the component own it and show its trigger. */
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  /** Force the floating trigger on or off. Defaults to on only when uncontrolled. */
  showTrigger?: boolean;
  /** @deprecated wave 2 spelling of showTrigger; the pharmacy shells still pass it. */
  hideTrigger?: boolean;
}

const CATEGORIES = [
  { value: 'order_issue', labelKey: 'supportBot.categoryOrder', fallback: 'An order' },
  { value: 'billing', labelKey: 'supportBot.categoryBilling', fallback: 'Billing or payment' },
  { value: 'technical', labelKey: 'supportBot.categoryTechnical', fallback: 'Something is broken' },
  { value: 'account', labelKey: 'supportBot.categoryAccount', fallback: 'My account' },
  { value: 'other', labelKey: 'supportBot.categoryOther', fallback: 'Something else' },
] as const;

type Category = (typeof CATEGORIES)[number]['value'];

export default function SupportBot({ open: openProp, onOpen, onClose, showTrigger, hideTrigger }: SupportBotProps) {
  const { t } = useTranslation();
  const { user } = useAuth();

  // Uncontrolled when no `open` is passed: the shared shells in
  // /pharmacy, /staff and /super-admin drive it, the older ones do not.
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const requestOpen = onOpen ?? (() => setInternalOpen(true));
  const requestClose = onClose ?? (() => setInternalOpen(false));
  const withTrigger = hideTrigger ? false : (showTrigger ?? openProp === undefined);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    category: '' as Category | '',
    issue: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Prefill from the signed-in account each time the surface opens.
  useEffect(() => {
    if (!open) return;
    setForm((f) => ({
      ...f,
      name: f.name || [user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ') || '',
      email: f.email || user?.email || '',
    }));
  }, [open, user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post('/support/tickets', {
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        category: form.category || 'other',
        message: form.issue,
      });
      const body = ((res.data as unknown as { data?: Record<string, unknown> })?.data ?? res.data) as Record<string, unknown>;
      const ref = body?.ticketNumber ?? body?.id;
      setTicketRef(typeof ref === 'string' ? ref : 'received');
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(
        status === 404 || !status
          ? t(
              'supportBot.unavailable',
              'Support tickets are not connected yet. Email {{email}} and we will pick it up.',
              { email: SUPPORT_EMAIL },
            )
          : getErrorMessage(err),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const close = () => {
    setError(null);
    setTicketRef(null);
    setForm({ name: form.name, email: form.email, phone: '', category: '', issue: '' });
    requestClose();
  };

  return (
    <>
      {withTrigger && (
        <button
          onClick={requestOpen}
          className="fixed bottom-24 right-4 z-40 grid h-12 w-12 place-items-center rounded-full bg-action text-white shadow-[0_10px_24px_-10px_rgba(27,33,28,0.6)] transition-colors hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30 sm:bottom-6 sm:right-6"
          aria-label={t('supportBot.contactSupport', 'Contact support')}
        >
          <ChatBubbleOvalLeftEllipsisIcon className="h-5 w-5" aria-hidden />
        </button>
      )}
    <Dialog
      open={open}
      onClose={close}
      title={ticketRef ? t('supportBot.sent', 'Message sent') : t('supportBot.contactSupport', 'Contact support')}
      description={
        ticketRef ? undefined : t('supportBot.howCanWeHelp', 'Tell us what happened and we will come back to you.')
      }
    >
      {ticketRef ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-control bg-wash p-3">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-action" aria-hidden />
            <div>
              <p className="text-[14px] font-semibold text-ink">
                {t('supportBot.ticketCreated', 'Ticket created')} · {ticketRef}
              </p>
              <p className="mt-0.5 text-[14px] text-muted">
                {t('supportBot.ticketNote', 'We reply to')} {form.email || SUPPORT_EMAIL}.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button size="sm" onClick={close}>
              {t('common.close', 'Close')}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="flex items-center gap-1.5 rounded-control border border-rule px-2.5 py-2 text-[14px] text-ink hover:border-muted"
            >
              <EnvelopeIcon className="h-3.5 w-3.5 text-muted" aria-hidden />
              {t('supportBot.email', 'Email')}
              <ArrowTopRightOnSquareIcon className="ml-auto h-3 w-3 text-muted" aria-hidden />
            </a>
            <a
              href={`tel:${SUPPORT_PHONE}`}
              className="flex items-center gap-1.5 rounded-control border border-rule px-2.5 py-2 text-[14px] text-ink hover:border-muted"
            >
              <PhoneIcon className="h-3.5 w-3.5 text-muted" aria-hidden />
              {t('supportBot.call', 'Call')}
              <ArrowTopRightOnSquareIcon className="ml-auto h-3 w-3 text-muted" aria-hidden />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Field id="sb-name" label={t('supportBot.name', 'Your name')}>
              <Input id="sb-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field id="sb-email" label={t('supportBot.emailField', 'Email')}>
              <Input
                id="sb-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
          </div>

          <Field id="sb-category" label={t('supportBot.category', 'What is it about')}>
            <select
              id="sb-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
              className="w-full rounded-control border border-rule-strong bg-tile px-2.5 py-2 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30"
            >
              <option value="">{t('supportBot.chooseOne', 'Choose one')}</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {t(c.labelKey, c.fallback)}
                </option>
              ))}
            </select>
          </Field>

          <Field id="sb-issue" label={t('supportBot.issue', 'What happened')}>
            <Textarea
              id="sb-issue"
              rows={4}
              required
              minLength={10}
              value={form.issue}
              onChange={(e) => setForm({ ...form, issue: e.target.value })}
              placeholder={t('supportBot.issuePlaceholder', 'Order number, what you expected, what happened instead')}
            />
          </Field>

          {error && (
            <p className="rounded-control bg-accent-wash px-2.5 py-2 text-[14px] leading-relaxed text-alert" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={close}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" size="sm" loading={submitting}>
              {t('supportBot.send', 'Send')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
    </>
  );
}
