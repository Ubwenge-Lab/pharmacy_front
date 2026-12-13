// src/components/map/PharmacyPopup.tsx
'use client';

import { PharmacyLocation } from '@/features/map/pharmacyData';
import StatusBadge from '@/components/shared/StatusBadge';
import { MapPinIcon, PhoneIcon, ClockIcon, StarIcon } from '@heroicons/react/24/outline';


interface Props {
  pharmacy: PharmacyLocation;
  onViewDetails?: (id: string) => void;
  onClose?: () => void;
}

export default function PharmacyPopup({ pharmacy, onViewDetails, onClose }: Props) {
  const isOpen = pharmacy.status === 'OPEN';

  return (
    <div className="bg-tile rounded-tile shadow-sm w-72 overflow-hidden border border-rule">
      {/* Header bar */}
      <div
        className="px-4 py-3 flex items-center justify-between"
        style={{ background: 'var(--color-action-press)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 bg-tile/20 rounded-control flex items-center justify-center shrink-0">
            <span className="text-base">🏥</span>
          </div>
          <span className="text-white font-bold text-sm truncate">{pharmacy.name}</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white ml-2 shrink-0 text-lg leading-none"
          >
            ×
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        {/* Status badge */}
        <StatusBadge
          status={pharmacy.status}
          label={isOpen ? 'Open Now' : 'Closed'}
          withDot
        />

        {/* Address */}
        <div className="flex items-start gap-2 text-sm text-muted">
          <MapPinIcon className="w-4 h-4 mt-0.5 shrink-0 text-ink" />
          <span>{pharmacy.address}</span>
        </div>

        {/* Phone */}
        <div className="flex items-center gap-2 text-sm text-muted">
          <PhoneIcon className="w-4 h-4 shrink-0 text-action" />
          <span>{pharmacy.phone}</span>
        </div>

        {/* Hours */}
        <div className="flex items-center gap-2 text-sm text-muted">
          <ClockIcon className="w-4 h-4 shrink-0 text-ink" />
          <span>{pharmacy.hours}</span>
        </div>

        {/* Rating + Distance row */}
        <div className="flex items-center justify-between text-sm">
          {pharmacy.rating && (
            <div className="flex items-center gap-1 text-accent">
              <StarIcon className="w-4 h-4 fill-yellow-400 text-accent" />
              <span className="font-semibold text-ink">{pharmacy.rating}</span>
            </div>
          )}
          {pharmacy.distance !== undefined && (
            <span
              className="text-xs font-semibold px-2 py-0.5 rounded-full bg-action/10 text-action"
            >
              {pharmacy.distance} km away
            </span>
          )}
        </div>
      </div>

      {/* Footer CTA */}
      {onViewDetails && (
        <div className="px-4 pb-4">
          <button
            onClick={() => onViewDetails(pharmacy.id)}
            className="w-full py-2.5 rounded-control text-white text-sm font-semibold transition-all hover:opacity-90 active:scale-95"
            style={{ background: 'var(--color-action-press)' }}
          >
            View Full Details →
          </button>
        </div>
      )}
    </div>
  );
}
