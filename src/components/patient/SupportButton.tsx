'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChatBubbleLeftRightIcon } from '@heroicons/react/24/outline';
import SupportBot from '@/components/shared/SupportBot';

/**
 * Support entry point for the patient shell.
 *
 * The portal renders two headers - one below lg, one above - so the trigger has
 * to live in a component both can mount. It used to be a floating bubble pinned
 * to the bottom-right, over the content its whole life.
 */
export default function SupportButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-control p-2 transition-colors hover:bg-tile"
        aria-label={t('supportBot.contactSupport', 'Contact support')}
      >
        <ChatBubbleLeftRightIcon className="h-[18px] w-[18px] text-muted" aria-hidden />
      </button>
      <SupportBot open={open} onClose={() => setOpen(false)} showTrigger={false} />
    </>
  );
}
