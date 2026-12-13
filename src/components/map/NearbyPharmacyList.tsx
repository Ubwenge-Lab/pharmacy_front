// src/components/map/NearbyPharmacyList.tsx
// Sidebar / below-map list of nearby pharmacies.
// Clicking a card syncs with the map marker (highlight + pan).

'use client';

import { useTranslation } from 'react-i18next';
import { PharmacyLocation } from '@/features/map/pharmacyData';
import StatusBadge from '@/components/shared/StatusBadge';
import {
  MapPinIcon,
  PhoneIcon,
  ClockIcon,
  StarIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';


interface Props {
  pharmacies: PharmacyLocation[];
  selectedId?: string | null;
  onSelect: (pharmacy: PharmacyLocation) => void;
  onViewDetails?: (id: string) => void;
  loading?: boolean;
}

function SkeletonCard() {
  return (
    <div className="bg-tile rounded-tile p-4 shadow animate-pulse">
      <div className="flex gap-3">
        <div className="w-12 h-12 bg-rule rounded-control shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-rule rounded w-3/4" />
          <div className="h-3 bg-rule rounded w-full" />
          <div className="h-3 bg-rule rounded w-1/2" />
        </div>
      </div>
    </div>
  );
}

export default function NearbyPharmacyList({
  pharmacies,
  selectedId,
  onSelect,
  onViewDetails,
  loading = false,
}: Props) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (pharmacies.length === 0) {
    return (
      <div className="bg-tile rounded-tile p-8 text-center shadow">
        <p className="text-4xl mb-3">🔍</p>
        <p className="text-muted text-sm font-medium">
          {t('search.noPharmaciesNearby')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pharmacies.map((pharmacy) => {
        const isSelected = pharmacy.id === selectedId;
        const isOpen = pharmacy.status === 'OPEN';

        return (
          <div
            key={pharmacy.id}
            onClick={() => onSelect(pharmacy)}
            className={`
              bg-tile rounded-tile p-4 shadow cursor-pointer
              transition-all duration-200 hover:shadow-sm
              ${isSelected
                ? 'ring-2 ring-action-press ring-offset-1'
                : 'hover:scale-[1.01]'}
            `}
          >
            {/* Inner ring via border when selected */}
            <div
              className={`rounded-control ${isSelected ? 'p-0.5' : ''}`}
              style={isSelected ? { background: 'var(--color-action)' } : {}}
            >
              <div className={`${isSelected ? 'bg-tile rounded-control p-3' : ''}`}>
                <div className="flex items-start gap-3">
                  {/* Icon */}
                  <div
                    className={`w-12 h-12 rounded-control flex items-center justify-center shrink-0 text-xl ${isOpen ? 'bg-action/10' : 'bg-canvas'}`}
                  >
                    🏥
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-ink text-sm leading-tight truncate">
                        {pharmacy.name}
                      </h4>
                      <StatusBadge
                        status={pharmacy.status}
                        label={isOpen ? t('search.openStatus') : t('search.closedStatus')}
                        className="shrink-0"
                      />
                    </div>

                    <div className="flex items-center gap-1 text-xs text-muted mt-1">
                      <MapPinIcon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{pharmacy.address}</span>
                    </div>

                    <div className="flex items-center gap-3 mt-1.5 text-xs text-muted">
                      <span className="flex items-center gap-1">
                        <ClockIcon className="w-3 h-3" />
                        {pharmacy.hours}
                      </span>
                      {pharmacy.distance !== undefined && (
                        <span
                          className="font-semibold text-action"
                        >
                          {pharmacy.distance} km
                        </span>
                      )}
                    </div>

                    {/* Rating + phone row */}
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-3 text-xs text-muted">
                        {pharmacy.rating && (
                          <span className="flex items-center gap-1 text-accent">
                            <StarIcon className="w-3 h-3 fill-yellow-400 text-accent" />
                            <span className="text-ink font-medium">
                              {pharmacy.rating}
                            </span>
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <PhoneIcon className="w-3 h-3" />
                          {pharmacy.phone}
                        </span>
                      </div>

                      {onViewDetails && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewDetails(pharmacy.id);
                          }}
                          className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-control text-white transition-all hover:opacity-90 bg-action-press"
                        >
                          {t('search.details')}
                          <ChevronRightIcon className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
