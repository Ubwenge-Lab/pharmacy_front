import { useTranslation } from 'react-i18next';
/** Loading placeholders for lists and cards: use these instead of spinners where the shape is known. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`ev-skel ${className}`} />;
}

export function SkeletonRows({ rows = 5, className = '' }: { rows?: number; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={`flex flex-col gap-3 ${className}`}>
      <span className="sr-only">{t('lfSkeleton.loading', 'Loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-tile border border-rule bg-tile p-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/4" />
          </div>
          <Skeleton className="hidden h-6 w-16 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3, className = '' }: { count?: number; className?: string }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      <span className="sr-only">{t('lfSkeleton.loading', 'Loading')}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-tile border border-rule bg-tile p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="mt-3 h-8 w-1/2" />
          <Skeleton className="mt-3 h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}
