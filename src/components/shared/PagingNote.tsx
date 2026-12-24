'use client';

import { useTranslation } from 'react-i18next';

interface Props {
  kind: 'orders' | 'prescriptions';
  /** rows actually loaded and counted */
  loaded: number;
  /** X-Total-Count (or the loaded count when the server did not send it) */
  total: number;
  /** true when rows remain on the server (the page cap was reached) */
  hasMore: boolean;
  className?: string;
}

/**
 * Honest note for pages that aggregate over the newest rows only. Renders nothing
 * when everything was loaded, so accounts below the cap see no change.
 */
export default function PagingNote({ kind, loaded, total, hasMore, className }: Props) {
  const { t } = useTranslation();
  if (!hasMore) return null;
  const known = total > loaded;
  const text =
    kind === 'orders'
      ? known
        ? t('paging.ordersCapped', 'Showing the newest {{loaded}} of {{total}} orders. Counts on this page cover only these.', { loaded, total })
        : t('paging.ordersCappedUnknown', 'Showing the newest {{loaded}}+ orders. Counts on this page cover only these.', { loaded })
      : known
        ? t('paging.rxCapped', 'Showing the newest {{loaded}} of {{total}} prescriptions. Counts on this page cover only these.', { loaded, total })
        : t('paging.rxCappedUnknown', 'Showing the newest {{loaded}}+ prescriptions. Counts on this page cover only these.', { loaded });
  return (
    <p role="note" data-testid="paging-note" className={className ?? 'text-[11px] text-muted'}>
      {text}
    </p>
  );
}
