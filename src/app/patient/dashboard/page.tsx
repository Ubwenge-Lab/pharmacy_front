// src/app/patient/dashboard/page.tsx

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import dynamic from 'next/dynamic';
import { Order } from '@/types';
import {
  MagnifyingGlassIcon,
  ClipboardDocumentListIcon,
  BellIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import { formatCurrency } from '@/lib/currency';
import { fetchPharmacyLocations } from '@/services/pharmacies';
import { PharmacyLocation, DEFAULT_CENTER, DEFAULT_ZOOM } from '@/features/map/pharmacyData';
import { MapSkeleton } from '@/components/map/MapStates';
import { Button, Kpi, Panel, PanelBody, PanelHeader, Tag, EmptyState, cn } from '@/components/ui';
import { PageHeading } from '@/components/patient/PatientShell';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

/**
 * The patient's home screen.
 *
 * The old version greeted by email local-part ("Good evening, patient-0000091"),
 * promised "Your health metrics are looking excellent today" from a hardcoded
 * string, and spent the top half of a phone screen on a decorative banner. The
 * greeting now uses the profile's first name and the banner is gone; what is
 * left is what the patient came to do: find medicine, see the order in flight,
 * and their two counts.
 */

const LIVE = ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'];
const DONE = ['DELIVERED', 'COMPLETED', 'CANCELLED'];

export default function PatientDashboard() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'there';

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      PENDING: t('orders2.statusPending', 'Pending'),
      ACCEPTED: t('orders2.statusAccepted', 'Accepted'),
      PREPARING: t('orders2.statusPreparing', 'Preparing'),
      OUT_FOR_DELIVERY: t('orders2.statusOutForDelivery', 'Out for delivery'),
      READY_FOR_PICKUP: t('orders2.statusReadyForPickup', 'Ready for pickup'),
      DELIVERED: t('orders2.statusDelivered', 'Delivered'),
      CANCELLED: t('orders2.statusCancelled', 'Cancelled'),
      COMPLETED: t('orders2.statusDelivered', 'Delivered'),
    };
    return map[status] ?? status;
  };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return t('dashboard.goodMorning', 'Good morning');
    if (h < 17) return t('dashboard.goodAfternoon', 'Good afternoon');
    return t('dashboard.goodEvening', 'Good evening');
  };

  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [mapPharmacies, setMapPharmacies] = useState<PharmacyLocation[]>([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<Order[]>('/orders/my-orders');
        setOrders(Array.isArray(res.data) ? res.data : []);
      } catch {
        setOrdersFailed(true);
        setOrders([]);
        toast.error(t('errors.failedToLoadOrders', 'Could not load your orders'));
      }
    })();
    (async () => {
      try {
        const data = await fetchPharmacyLocations();
        setMapPharmacies((data ?? []).slice(0, 6));
      } catch {
        setMapPharmacies([]);
      } finally {
        setMapLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const liveOrders = useMemo(
    () =>
      (orders ?? [])
        .filter((o) => LIVE.includes(o.status))
        .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()),
    [orders],
  );
  const completed = (orders ?? []).filter((o) => DONE.includes(o.status)).length;
  const recent = (orders ?? []).slice(0, 3);
  const nextOrder = liveOrders[0];

  return (
    <div className="space-y-3 lg:space-y-4">
      <PageHeading
        title={`${greeting()}, ${firstName}.`}
        lede={
          orders === null
            ? t('dashboard.healthMetrics', 'Your medicines and orders in one place.')
            : liveOrders.length > 0
              ? `${liveOrders.length} order${liveOrders.length === 1 ? '' : 's'} in progress. The latest is ${statusLabel(nextOrder.status).toLowerCase()}.`
              : t('dashboard.startShopping', 'Nothing on order. Find a pharmacy near you to start.')
        }
        action={
          <Link href="/patient/search" className="hidden sm:block">
            <Button size="md">
              <MagnifyingGlassIcon className="h-4 w-4" aria-hidden />
              {t('dashboard.browseNearbyPharmacies', 'Find a pharmacy')}
            </Button>
          </Link>
        }
      />

      {/* The one place to start on a phone: full-width primary, above the fold. */}
      <Link
        href="/patient/search"
        className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-tile border border-action bg-action px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-action-press sm:hidden"
      >
        <MagnifyingGlassIcon className="h-5 w-5" aria-hidden />
        {t('dashboard.browseNearbyPharmacies', 'Find a pharmacy')}
      </Link>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi
          label={t('analytics.activeOrders', 'In progress')}
          value={orders === null ? '—' : String(liveOrders.length)}
          context={liveOrders.length > 0 ? statusLabel(nextOrder.status) : 'nothing in flight'}
          tone={liveOrders.length > 0 ? 'lead' : 'default'}
        />
        <Kpi
          label={t('orders2.orderCompleted', 'Completed')}
          value={orders === null ? '—' : String(completed)}
          context={`${(orders ?? []).length} order${(orders ?? []).length === 1 ? '' : 's'} in total`}
        />
        <Kpi
          label={t('dashboard.nearbyPharmacies', 'Pharmacies')}
          value={mapLoading ? '—' : String(mapPharmacies.length)}
          context="shown on the map"
          className="hidden lg:block"
        />
        <Kpi
          label={t('orders2.inProgressOrders', 'Live now')}
          value={nextOrder ? statusLabel(nextOrder.status) : '—'}
          context={nextOrder ? `#${nextOrder.id.slice(0, 8)} · see the card below` : 'no order in flight'}
          className="hidden lg:block"
        />
      </div>

      {/* Live order: the thing a patient opens the app for. */}
      {nextOrder && (
        <Panel className="border-action/40">
          <PanelBody className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('orders2.inProgressOrders', 'Latest order')} · #{nextOrder.id.slice(0, 8)}
              </p>
              <p className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">
                {nextOrder.pharmacy?.name ?? '—'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {statusLabel(nextOrder.status)} · {formatCurrency(nextOrder.total)}
              </p>
            </div>
            <Link href={`/patient/orders/${nextOrder.id}`}>
              <Button size="sm" variant="secondary">
                {t('common.view', 'Track')}
                <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </Link>
          </PanelBody>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Recent orders */}
        <Panel className="lg:col-span-7">
          <PanelHeader
            title={t('dashboard.recentMedicalOrders', 'Recent orders')}
            action={
              <Link href="/patient/orders" className="flex min-h-11 items-center text-[11.5px] font-semibold text-action hover:underline">
                {t('common.viewAll', 'View all')}
              </Link>
            }
          />
          {orders === null ? (
            <PanelBody className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[58px] animate-pulse rounded bg-canvas" />
              ))}
            </PanelBody>
          ) : recent.length === 0 ? (
            <EmptyState
              icon={<ClipboardDocumentListIcon className="h-7 w-7" aria-hidden />}
              title={
                ordersFailed
                  ? t('errors.failedToLoadOrders', 'Could not load your orders')
                  : t('dashboard.noOrdersYet', 'No orders yet')
              }
              description={
                ordersFailed
                  ? 'Reload the page and try again.'
                  : t('dashboard.startShopping', 'Browse a nearby pharmacy and your first order will show up here.')
              }
              action={
                !ordersFailed && (
                  <Link href="/patient/search">
                    <Button size="sm">{t('dashboard.browseNearbyPharmacies', 'Browse pharmacies')}</Button>
                  </Link>
                )
              }
            />
          ) : (
            <ul className="divide-y divide-rule">
              {recent.map((order) => {
                const first = order.items?.[0] ?? order.orderItems?.[0];
                const itemCount = order.orderItems?.length ?? order.items?.length ?? 0;
                const med = first?.medication?.name ?? '—';
                return (
                  <li key={order.id}>
                    <Link
                      href={`/patient/orders/${order.id}`}
                      className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-canvas"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted tabular-nums">
                            #{order.id.slice(0, 8)}
                          </span>
                          <Tag tone={DONE.includes(order.status) ? 'neutral' : 'positive'}>{statusLabel(order.status)}</Tag>
                        </div>
                        <p className="mt-1 truncate text-[12.5px] font-medium text-ink">
                          {med}
                          {itemCount > 1 ? ` +${itemCount - 1}` : ''}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          {order.pharmacy?.name ?? '—'}
                          {order.createdAt ? ` · ${new Date(order.createdAt).toLocaleDateString()}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-ink">
                        {formatCurrency(order.total)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {/* Map */}
        <Panel className="overflow-hidden lg:col-span-5">
          <PanelHeader
            title={t('dashboard.nearbyPharmacies', 'Nearby pharmacies')}
            action={
              <span className="text-[10px] tabular-nums text-muted">
                {mapLoading ? '…' : `${mapPharmacies.length} ${t('dashboard.pharmaciesOnMap', 'on the map')}`}
              </span>
            }
          />
          <div className="h-[220px] border-b border-rule">
            {mapLoading ? (
              <MapSkeleton />
            ) : (
              <MapView
                pharmacies={mapPharmacies}
                center={DEFAULT_CENTER}
                zoom={DEFAULT_ZOOM}
                selectedId={selectedId}
                onSelectPharmacy={(p) => setSelectedId(p.id)}
                onViewDetails={(id) => router.push(`/patient/pharmacies/${id}`)}
                className="h-full"
              />
            )}
          </div>
          {mapPharmacies.length > 0 && (
            <ul className="divide-y divide-rule">
              {mapPharmacies.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => setSelectedId(p.id)}
                    onDoubleClick={() => router.push(`/patient/pharmacies/${p.id}`)}
                    aria-pressed={selectedId === p.id}
                    className={cn(
                      'flex min-h-11 w-full items-center gap-2 border-l-2 px-4 py-2 text-left transition-colors hover:bg-canvas',
                      selectedId === p.id ? 'border-action bg-wash' : 'border-transparent',
                    )}
                  >
                    <span
                      aria-hidden
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${p.status === 'OPEN' ? 'bg-action' : 'bg-alert'}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-[12px] text-ink">{p.name}</span>
                    <span className="shrink-0 text-[10px] uppercase tracking-[0.08em] text-muted">
                      {p.status === 'OPEN' ? 'Open' : 'Closed'}
                    </span>
                    <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Secondary destinations, phone only: the dock carries the rest. */}
      <div className="grid grid-cols-2 gap-2.5 lg:hidden">
        <Link
          href="/patient/orders"
          className="flex min-h-[56px] items-center gap-2.5 rounded-tile border border-rule bg-tile px-3.5 text-[12.5px] font-medium text-ink"
        >
          <ClipboardDocumentListIcon className="h-5 w-5 text-muted" aria-hidden />
          {t('patient.myOrders', 'My orders')}
        </Link>
        <Link
          href="/patient/notifications"
          className="flex min-h-[56px] items-center gap-2.5 rounded-tile border border-rule bg-tile px-3.5 text-[12.5px] font-medium text-ink"
        >
          <BellIcon className="h-5 w-5 text-muted" aria-hidden />
          {t('common.notifications', 'Notifications')}
        </Link>
      </div>
    </div>
  );
}
