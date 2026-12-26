'use client';

import { useTranslation } from 'react-i18next';
import { formatKigaliTime } from '@/lib/time';
import Link from 'next/link';

import * as React from 'react';
import {
  Button,
  Panel,
  PanelBody,
  PanelHeader,
  Tag,
  cn,
} from '@/components/ui';

/**
 * Presentation-only bento for the super admin overview.
 *
 * Every figure here comes from `/super-admin/analytics` or the pending lists —
 * nothing is invented. Where the prototype had a tile with no backing data
 * (security events, platform health, a 7-day series, per-tenant rows), the tile
 * is absent rather than fabricated. Add the endpoint first, then the tile.
 */

export interface OverviewAnalytics {
  totalPatients: number;
  totalPharmacies: number;
  approvedPharmacies: number;
  pendingPharmacies: number;
  pendingBranches: number;
  totalOrders: number;
  completedOrders: number;
  totalRevenue: number;
  platformRevenue: number;
  platformFeePerPharmacy: number;
}

export interface PendingItem {
  id: string;
  name: string;
  subtitle?: string;
}

export interface OverviewBentoProps {
  analytics: OverviewAnalytics;
  pendingPharmacies: PendingItem[];
  pendingBranches: PendingItem[];
  onReviewPharmacy?: (id: string) => void;
  onReviewBranch?: (id: string) => void;
  userName?: string;
  className?: string;
}

const nf = new Intl.NumberFormat('en-RW');
const money = (v: number) => `${nf.format(v)} RWF`;

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'alert' }) {
  return (
    <div>
      <div className={cn('text-[12px] font-semibold uppercase tracking-[0.06em] text-muted')}>
        {label}
      </div>
      <div className={cn('mt-0.5 text-[14px] font-semibold tabular-nums', tone === 'alert' ? 'text-alert' : 'text-ink')}>
        {value}
      </div>
    </div>
  );
}

export function OverviewBento({
  analytics,
  pendingPharmacies,
  pendingBranches,
  onReviewPharmacy,
  onReviewBranch,
  userName = 'there',
  className,
}: OverviewBentoProps) {
  const { t } = useTranslation();
  const hour = Number(formatKigaliTime(new Date()).slice(0, 2));
  const pendingTotal = pendingPharmacies.length + pendingBranches.length;
  const completion =
    analytics.totalOrders > 0
      ? Math.round((analytics.completedOrders / analytics.totalOrders) * 100)
      : 0;

  return (
    <div className={cn('grid grid-cols-1 gap-2.5 lg:grid-cols-12 lg:auto-rows-[minmax(132px,auto)]', className)}>
      {/* 1 · day state */}
      <Panel className="lg:col-span-8">
        <PanelBody className="flex h-full flex-col justify-between">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-muted">
              {t('saOverviewBento.platformOverviewAllOrganisations', 'Platform overview · all organisations')}
            </p>
            <h2 className="font-display mt-1.5 text-[26px] leading-[1.1] tracking-[-0.02em] text-ink">
              {hour < 12 ? t('saOverviewBento.goodMorning', 'Good morning,') : hour < 17 ? t('saOverviewBento.goodAfternoon', 'Good afternoon,') : t('saOverviewBento.goodEvening', 'Good evening,')} <em className="not-italic text-action">{userName}</em>.
            </h2>
            <p className="mt-1.5 max-w-[52ch] text-[14px] text-muted">
              {pendingTotal > 0
                ? pendingTotal === 1 ? t('saOverviewBento.oneWaiting', '1 organisation is waiting for approval.') : t('saOverviewBento.manyWaiting', '{{count}} organisations are waiting for approval.', { count: pendingTotal })
                : t('saOverviewBento.nothingIsWaitingForApproval', 'Nothing is waiting for approval.')}
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Tag>{analytics.totalPharmacies} organisations</Tag>
            <Tag tone={pendingTotal > 0 ? 'alert' : 'positive'}>
              {pendingTotal} {t('saOverviewBento.awaitingApproval', 'awaiting approval')}
            </Tag>
            <Tag>{nf.format(analytics.totalPatients)} patients</Tag>
            <Tag>{nf.format(analytics.totalOrders)} orders</Tag>
          </div>
        </PanelBody>
      </Panel>

      {/* 2 · the money, as the hero */}
      <Panel className="lg:col-span-4 lg:row-span-2">
        <PanelBody className="flex h-full flex-col">
          <p className="text-[12px] font-semibold uppercase tracking-[0.15em] text-muted">
            {t('saOverviewBento.valueProcessed', 'Value processed')}
          </p>
          <div className="font-display mt-2 text-[38px] leading-none tracking-[-0.025em] tabular-nums text-ink">
            {nf.format(analytics.totalRevenue)}
            <span className="ml-1.5 align-[5px] font-sans text-[12px] font-semibold tracking-[0.04em] text-muted">
              RWF
            </span>
          </div>
          <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
            {t('saOverviewBento.across', 'Across')} {analytics.totalPharmacies} {t('saOverviewBento.organisations', 'organisations ·')} {nf.format(analytics.totalOrders)} orders
          </p>

          <div className="mt-auto grid grid-cols-2 gap-x-4 gap-y-2 border-t border-rule pt-2.5">
            <Stat label={t('saOverviewBento.platformRevenue', 'Platform revenue')} value={money(analytics.platformRevenue)} />
            <Stat label={t('saOverviewBento.feePerPharmacy', 'Fee per pharmacy')} value={money(analytics.platformFeePerPharmacy)} />
            <Stat label={t('saOverviewBento.completedOrders', 'Completed orders')} value={nf.format(analytics.completedOrders)} />
            <Stat label={t('saOverviewBento.completion', 'Completion')} value={`${completion}%`} />
          </div>
        </PanelBody>
      </Panel>

      {/* 3 · organisations */}
      <Panel className="lg:col-span-4">
        <PanelHeader title={t('saOverviewBento.organisations2', 'Organisations')} action={<Tag>{analytics.totalPharmacies}</Tag>} />
        <PanelBody className="pt-2">
          <div className="grid grid-cols-1 gap-2">
            <div className="flex items-baseline justify-between border-b border-rule pb-1.5">
              <span className="text-[14px] text-muted">{t('saOverviewBento.approved', 'Approved')}</span>
              <span className="text-[14px] font-semibold tabular-nums text-ink">
                {nf.format(analytics.approvedPharmacies)}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-b border-rule pb-1.5">
              <span className="text-[14px] text-muted">{t('saOverviewBento.pharmaciesPending', 'Pharmacies pending')}</span>
              <span className="text-[14px] font-semibold tabular-nums text-alert">
                {nf.format(analytics.pendingPharmacies)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] text-muted">{t('saOverviewBento.branchesPending', 'Branches pending')}</span>
              <span className="text-[14px] font-semibold tabular-nums text-alert">
                {nf.format(analytics.pendingBranches)}
              </span>
            </div>
          </div>
        </PanelBody>
      </Panel>

      {/* 4 · approvals — the one inverted tile. Deliberately not a Panel:
          Panel owns the light surface, and a className override loses to it. */}
      <section
        className={cn(
          'rounded-tile lg:col-span-4 lg:row-span-2',
          pendingTotal > 0 ? 'bg-invert text-on-invert' : 'border border-rule bg-canvas text-ink',
        )}
      >
        <div className="flex h-full flex-col p-4">
          <div className="flex items-baseline justify-between">
            <h2 className={cn('font-display text-[15px]', pendingTotal > 0 ? 'text-on-invert' : 'text-ink')}>
              {t('saOverviewBento.waitingForApproval', 'Waiting for approval')}
            </h2>
            <span
              className={cn(
                'text-[12px] font-semibold uppercase tracking-[0.15em]',
                pendingTotal > 0 ? 'text-on-invert/75' : 'text-muted',
              )}
            >
              {pendingTotal}
            </span>
          </div>

          {pendingTotal === 0 ? (
            <p
              className={cn(
                'mt-3 text-[14px] leading-relaxed',
                pendingTotal > 0 ? 'text-on-invert/70' : 'text-muted',
              )}
            >
              {t('saOverviewBento.nothingIsWaitingNewPharmacies', 'Nothing is waiting. New pharmacies and branches appear here as soon as they submit.')}
            </p>
          ) : (
            <div className={cn('mt-1 divide-y', pendingTotal > 0 ? 'divide-on-invert/15' : 'divide-rule')}>
              {[...pendingPharmacies, ...pendingBranches].slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-on-invert">{item.name}</div>
                    {item.subtitle && (
                      <div className="truncate text-[12px] text-on-invert/70">{item.subtitle}</div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="inverse"
                    onClick={() =>
                      item.id.startsWith('br')
                        ? onReviewBranch?.(item.id)
                        : onReviewPharmacy?.(item.id)
                    }
                  >
                    {t('saOverviewBento.review', 'Review')}
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-auto flex items-center justify-between gap-3 pt-3">
            <span className={cn('text-[12px]', pendingTotal > 0 ? 'text-on-invert/75' : 'text-muted')}>
              {pendingTotal > 5 ? t('saOverviewBento.moreCount', '{{count}} more', { count: pendingTotal - 5 }) : t('saOverviewBento.nothingOlderThanToday', 'Nothing older than today')}
            </span>
            <Link
              href="/super-admin/pharmacies"
              className={cn(
                'text-[12px] font-semibold underline underline-offset-2',
                pendingTotal > 0 ? 'text-on-invert' : 'text-action',
              )}
            >
              {t('saOverviewBento.openApprovals', 'Open approvals')}
            </Link>
          </div>
        </div>
      </section>

      {/* 5 · orders */}
      <Panel className="lg:col-span-4">
        <PanelHeader title={t('saOverviewBento.orders', 'Orders')} action={<Tag>{nf.format(analytics.totalOrders)}</Tag>} />
        <PanelBody className="grid grid-cols-2 gap-4 pt-2">
          <Stat label={t('saOverviewBento.completed', 'Completed')} value={nf.format(analytics.completedOrders)} />
          <Stat label={t('saOverviewBento.open', 'Open')} value={nf.format(analytics.totalOrders - analytics.completedOrders)} />
          <Stat label={t('saOverviewBento.completion', 'Completion')} value={`${completion}%`} />
        </PanelBody>
      </Panel>

      {/* 6 · patients */}
      <Panel className="lg:col-span-4">
        <PanelHeader title={t('saOverviewBento.patients', 'Patients')} action={<Tag>{t('saOverviewBento.identitiesOnly', 'identities only')}</Tag>} />
        <PanelBody className="pt-2">
          <div className="font-display text-[30px] leading-none tracking-[-0.02em] tabular-nums text-ink">
            {nf.format(analytics.totalPatients)}
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {t('saOverviewBento.registeredAcrossAllOrganisationsThis', 'Registered across all organisations. This role never sees clinical records.')}
          </p>
        </PanelBody>
      </Panel>
    </div>
  );
}
