'use client';

import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';

/** Medicines people look for most: generic names, never translated. */
export const POPULAR_MEDICINES = ['Amoxicillin', 'Paracetamol', 'Metformin', 'Insulin'];

/** Quick-start chips shown before the first search. Pressing one runs the search. */
export function PopularSearches({ onPick, disabled }: { onPick: (term: string) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="ev-rise mt-5">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{t('find.popularTitle')}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {POPULAR_MEDICINES.map((name) => (
          <li key={name}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onPick(name)}
              className="inline-flex min-h-11 items-center rounded-full border border-rule-strong bg-tile px-4 text-sm font-semibold text-action transition-[background-color,border-color,transform] duration-150 hover:border-action hover:bg-wash active:scale-[0.98] disabled:opacity-50"
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{t('find.popularHint')}</p>
    </div>
  );
}

/** Placeholder shaped like the result rows, shown while a search is running. */
export function ResultsSkeleton({ rows = 3 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="mt-5 space-y-3">
      <span className="sr-only">{t('find.searching')}</span>
      <Skeleton className="h-6 w-56" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="rounded-tile border border-rule bg-tile p-4">
          <div className="flex justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3.5 w-1/3" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
          <div className="mt-3 flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
