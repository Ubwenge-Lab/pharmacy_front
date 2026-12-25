// frontend/src/components/shared/LoadingSpinner.tsx
// Two looks, one component (103 call sites):
//  - default: a page skeleton (title bar + three rows) so a list or detail screen keeps its shape while it loads
//  - variant="gate": the branded logo ring, for full-screen auth / role gates where there is no page shape yet

import Image from 'next/image';
import { Skeleton } from '@/components/ui/Skeleton';
import { useTranslation } from 'react-i18next';

const RING: Record<string, string> = {
  sm: 'h-8 w-8',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
};

const CHIP: Record<string, string> = {
  sm: 'h-5 w-5',
  md: 'h-8 w-8',
  lg: 'h-11 w-11',
};

const LOGO_SIZE: Record<string, number> = {
  sm: 20,
  md: 32,
  lg: 44,
};

export default function LoadingSpinner({
  size = 'md',
  variant = 'page',
}: {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'page' | 'gate';
}) {
  const { t } = useTranslation();
  if (variant === 'page' && size !== 'sm') {
    return (
      <div role="status" aria-label={t('shared.loading', 'Loading')} aria-busy="true" className="w-full max-w-[960px]">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-2/5" />
        <Skeleton className="mt-2 h-4 w-3/5" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-tile border border-rule bg-tile p-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
              <Skeleton className="h-6 w-16" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center" role="status" aria-label={t('shared.loading', 'Loading')}>
      <div className={`relative ${RING[size]}`}>
        {/* Spinning brand ring */}
        <div className="absolute inset-0 rounded-full animate-spin border-2 border-action/20 border-t-action" />
        {/* Soft outer halo for depth on flat backgrounds */}
        <div className="absolute -inset-1 rounded-full bg-action-press/5 animate-pulse" />
        {/* Logo chip */}
        <div className={`absolute inset-0 m-auto ${CHIP[size]} rounded-full bg-tile shadow-sm flex items-center justify-center overflow-hidden`}>
          <Image
            src="/brand/logo-mark.svg"
            alt="E-Vuze"
            width={LOGO_SIZE[size]}
            height={LOGO_SIZE[size]}
            className="object-contain"
            priority
          />
        </div>
      </div>
    </div>
  );
}
