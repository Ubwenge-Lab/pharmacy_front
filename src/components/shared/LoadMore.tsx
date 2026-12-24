'use client';

import { useTranslation } from 'react-i18next';

interface Props {
  onClick: () => void;
  loading: boolean;
  failed: boolean;
  className?: string;
}

/** "Load more" for the bounded lists; shows a retry hint when the last attempt failed. */
export default function LoadMore({ onClick, loading, failed, className }: Props) {
  const { t } = useTranslation();
  return (
    <div className={className ?? 'flex flex-col items-center gap-1 px-3 py-2'}>
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="rounded-control border border-rule bg-tile px-3 py-1.5 text-[11px] font-semibold text-action hover:bg-canvas disabled:opacity-60"
      >
        {loading ? t('paging.loading', 'Loading…') : t('paging.loadMore', 'Load more')}
      </button>
      {failed && (
        <p role="alert" className="text-[10.5px] text-muted">
          {t('paging.loadMoreFailed', 'Could not load more. Try again.')}
        </p>
      )}
    </div>
  );
}
