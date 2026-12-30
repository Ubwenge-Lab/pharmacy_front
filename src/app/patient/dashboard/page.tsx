// src/app/patient/dashboard/page.tsx
'use client';

import { statusLabel } from '@/lib/statusLabels';
import { tr } from '@/lib/tr';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { fetchPharmacyLocations } from '@/services/pharmacies';
import { PharmacyLocation, DEFAULT_CENTER, DEFAULT_ZOOM } from '@/features/map/pharmacyData';
import { MapSkeleton } from '@/components/map/MapStates';
import PageHeader from '@/components/shell/PageHeader';
import { Panel, Skeleton } from '@/components/ui';
import { appointmentInstant, formatKigaliPart, kigaliDayKey } from '@/lib/time';
import { doctorDisplayName, formatAppointmentWhen, splitAppointments, unwrapList, type PatientAppointment } from '@/lib/patientAppointments';
import { fetchAllPages, countLabel } from '@/lib/paging';
import HelpTourCard from '@/components/help/HelpTourCard';
import { reportFailure } from '@/lib/reportFailure';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

/**
 * Patient home.
 *
 * Rebuilt on the same pattern as the staff and hospital dashboards: a greeting
 * with a facts strip, live orders as a work list with two-line rows, one dark
 * "next up" card, and a framed rail for the map. The previous version opened
 * with three metric tiles of different colours and a full-bleed Leaflet canvas,
 * which is what made the patient area feel like a different product.
 */

const LIVE = ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP'];
const DONE = ['DELIVERED', 'COMPLETED', 'CANCELLED'];

interface Order {
  id: string;
  orderNumber?: string;
  status: string;
  total?: number;
  totalAmount?: number;
  createdAt?: string;
  deliveryAddress?: string | null;
  pharmacy?: { name?: string } | null;
  items?: { quantity?: number; medication?: { name?: string } | null }[];
  orderItems?: { quantity?: number; medication?: { name?: string } | null }[];
}


const age = (iso?: string) => {
  if (!iso) return '';
  const hours = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return tr('ptDashboard.justNow', 'just now');
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

export default function PatientDashboard() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language ?? 'en';
  const { user } = useAuth();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [ordersMore, setOrdersMore] = useState(false);
  const [nextAppt, setNextAppt] = useState<PatientAppointment | null | undefined>(undefined);
  const [pharmacies, setPharmacies] = useState<PharmacyLocation[]>([]);
  const [mapLoading, setMapLoading] = useState(true);

  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'there';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // newest first; follow X-Next-Cursor (up to 2000 orders) so the counters do not stop at the first 100
        const all = await fetchAllPages<Order>(api, '/orders/my-orders', { maxPages: 10 });
        if (!cancelled) {
          setOrders(all.items);
          setOrdersMore(all.hasMore);
        }
      } catch {
        if (!cancelled) {
          setOrders([]);
          setOrdersFailed(true);
        }
      }
      try {
        const res = await api.get('/appointments');
        const list = unwrapList<PatientAppointment>(res.data);
        if (!cancelled) setNextAppt(splitAppointments(list).upcoming.sort((a, b) => (appointmentInstant(a)?.getTime() ?? 0) - (appointmentInstant(b)?.getTime() ?? 0))[0] ?? null);
      } catch (e) {
        reportFailure('appointments', 'patient-next-appointment', e);
        if (!cancelled) setNextAppt(null);
      }
      try {
        const data = await fetchPharmacyLocations();
        if (!cancelled) setPharmacies(data ?? []);
      } catch {
        if (!cancelled) setPharmacies([]);
      } finally {
        if (!cancelled) setMapLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const live = useMemo(() => (orders ?? []).filter((order) => LIVE.includes(order.status)), [orders]);
  const completed = (orders ?? []).filter((order) => DONE.includes(order.status)).length;
  const nextOrder = live[0];

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('ptDashboard.goodMorning', 'Good morning');
    if (hour < 17) return t('ptDashboard.goodAfternoon', 'Good afternoon');
    return t('ptDashboard.goodEvening', 'Good evening');
  };

  return (
    <div className="flex flex-col gap-3">
      <HelpTourCard role="patient" />
      <PageHeader
        eyebrow={t('ptDashboard.patientToday', 'Patient · today')}
        title={`${greeting()}, ${firstName}.`}
        lede={
          live.length > 0
            ? live.length === 1
              ? t('ptDashboard.oneOrderMoving', '1 order is moving. The latest is below.')
              : t('ptDashboard.manyOrdersMoving', '{{count}} orders are moving. The latest is below.', { count: live.length })
            : t('ptDashboard.nothingOnItsWayRight', 'Nothing on its way right now. Find what is in stock near you.')
        }
        facts={[
          { label: t('ptDashboard.active', 'Active'), value: countLabel(live.length, ordersMore) },
          { label: t('ptDashboard.completed', 'Completed'), value: countLabel(completed, ordersMore) },
          { label: t('ptDashboard.pharmacies', 'Pharmacies'), value: String(pharmacies.length) },
        ]}
      />

      {/* quick actions: the one thing most visits are for is filled; the rest are quiet */}
      <nav aria-label={t('ptDashboard.quickActions', 'Quick actions')} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Link href="/patient/find" className="ev-fill flex min-h-11 items-center justify-center rounded-control bg-action px-3 py-2.5 text-center text-[14px] font-semibold text-white">
          {t('ptDashboard.findMedicine', 'Find medicine')}
        </Link>
        {[
          { href: '/patient/appointments', label: t('ptDashboard.appointments', 'Appointments') },
          { href: '/patient/prescriptions', label: t('ptDashboard.prescriptions', 'Prescriptions') },
          { href: '/patient/messages', label: t('ptDashboard.messages', 'Messages') },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="flex min-h-11 items-center justify-center rounded-control border border-rule-strong bg-tile px-3 py-2.5 text-center text-[14px] font-semibold text-action transition-[background-color,border-color] duration-150 hover:border-action hover:bg-wash">
            {q.label}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-12 items-start gap-3">
        <div className="col-span-12 flex flex-col gap-3 lg:col-span-8">
          {/* next appointment */}
          <Panel interactive className="overflow-hidden">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-2.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('ptDashboard.nextAppointment', 'Next appointment')}</p>
              <Link href="/patient/appointments" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('ptDashboard.allAppointments', 'All appointments →')}
              </Link>
            </div>
            {nextAppt === undefined ? (
              <div className="flex items-center gap-4 p-4">
                <Skeleton className="h-14 w-14 shrink-0" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
              </div>
            ) : nextAppt ? (
              <Link href="/patient/appointments" className="flex items-center gap-4 p-4">
                <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-control bg-wash text-action-press">
                  <span className="text-[12px] font-semibold uppercase leading-none tracking-wide">{formatKigaliPart(appointmentInstant(nextAppt), lang, 'month-short')}</span>
                  <span className="font-display text-[22px] leading-none">{Number(kigaliDayKey(appointmentInstant(nextAppt)).slice(8))}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{doctorDisplayName(nextAppt)}</span>
                  <span className="block truncate text-[14px] tabular-nums text-muted">
                    {formatAppointmentWhen(nextAppt, lang).weekday}, {formatAppointmentWhen(nextAppt, lang).time} ({t('time.kigali', 'Kigali time')})
                    {nextAppt.hospital?.name ? ` · ${nextAppt.hospital.name}` : ''}
                  </span>
                </span>
              </Link>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <p className="text-[14px] text-muted">{t('ptDashboard.noVisitBookedPickA', 'No visit booked. Pick a doctor and an open time.')}</p>
                <Link href="/patient/appointments" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash">
                  {t('ptDashboard.bookAnAppointment', 'Book an appointment')}
                </Link>
              </div>
            )}
          </Panel>

          {/* live orders */}
          <section className="overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-2.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('ptDashboard.liveOrders', 'Live orders')}</p>
              <Link href="/patient/orders" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('ptDashboard.allOrders', 'All orders →')}
              </Link>
            </div>

            {orders === null ? (
              <div className="flex flex-col gap-2 p-4">
                {[0, 1, 2].map((key) => (
                  <Skeleton key={key} className="h-12 w-full" />
                ))}
              </div>
            ) : live.length === 0 ? (
              <div className="px-4 py-6">
                <p className="text-[14px] font-semibold text-ink">{t('ptDashboard.noLiveOrders', 'No live orders.')}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted">
                  {ordersFailed
                    ? t('ptDashboard.ordersCouldNotBeLoaded', 'Orders could not be loaded just now. Try again from the orders page.')
                    : t('ptDashboard.whenYouOrderFromA', 'When you order from a pharmacy, its progress appears here.')}
                </p>
              </div>
            ) : (
              <div>
                {live.slice(0, 5).map((order) => {
                  const item = order.items?.[0] ?? order.orderItems?.[0];
                  return (
                    <button
                      key={order.id}
                      onClick={() => router.push('/patient/orders')}
                      className="flex min-h-11 w-full items-center gap-3 border-b border-rule px-4 py-2.5 text-left transition-colors last:border-b-0 hover:bg-canvas"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">
                        {(order.pharmacy?.name ?? 'P').charAt(0)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-ink">
                          {item?.medication?.name ?? t('ptDashboard.orderFallback', 'Order')} {order.orderNumber ? `· ${order.orderNumber}` : ''}
                        </span>
                        <span className="block truncate text-[12px] text-muted">
                          {order.pharmacy?.name ?? t('ptDashboard.pharmacyFallback', 'Pharmacy')} · {t('ptDashboard.itemCount', '{{count}} item', { count: item?.quantity ?? 1 })}
                          {age(order.createdAt) ? ` · ${age(order.createdAt)}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[12px] font-semibold tabular-nums text-ink">
                          {order.total ?? order.totalAmount ?? 0}
                        </span>
                        <span className="block text-[12px] uppercase tracking-[0.08em] text-muted">{statusLabel(t, order.status)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <footer className="flex items-center justify-between border-t border-rule px-4 py-2 text-[12px] text-muted">
              <span>{t('ptDashboard.liveOrdersOnlyNewestFirst', 'Live orders only · newest first')}</span>
              <span>{live.length} shown</span>
            </footer>
          </section>

          {/* next up */}
          {nextOrder && (
            <section className="rounded-tile bg-action-press px-4 py-3.5 text-white">
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] uppercase tracking-[0.16em] text-white/75">{t('ptDashboard.nextUp', 'Next up')}</p>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-semibold text-white/80">
                  {statusLabel(t, nextOrder.status)}
                </span>
              </div>
              <p className="mt-1.5 font-display text-[16px] leading-tight">
                {nextOrder.pharmacy?.name ?? t('ptDashboard.yourPharmacy', 'Your pharmacy')}
              </p>
              <p className="mt-0.5 text-[12px] text-white/75">
                {nextOrder.deliveryAddress ? t('ptDashboard.deliveringTo', 'Delivering to {{address}}', { address: nextOrder.deliveryAddress }) : t('ptDashboard.collectionAtTheCounter', 'Collection at the counter')}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Link
                  href="/patient/orders"
                  className="rounded-control bg-white px-3 py-1.5 text-[12px] font-semibold text-action-press"
                >
                  {t('ptDashboard.trackOrder', 'Track order')}
                </Link>
                <span className="text-[12px] text-white/75">
                  {nextOrder.orderNumber ?? nextOrder.id.slice(-6).toUpperCase()}
                </span>
              </div>
            </section>
          )}
        </div>

        {/* rail */}
        <aside className="col-span-12 flex flex-col gap-3 lg:col-span-4">
          <section className="overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-baseline justify-between px-4 py-2.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('ptDashboard.nearbyPharmacies', 'Nearby pharmacies')}</p>
              <span className="text-[12px] text-muted">{pharmacies.length} {t('ptDashboard.onTheMap', 'on the map')}</span>
            </div>
            <div className="h-[236px] border-y border-rule">
              {mapLoading ? (
                <MapSkeleton />
              ) : (
                <MapView
                  pharmacies={pharmacies}
                  center={DEFAULT_CENTER}
                  zoom={DEFAULT_ZOOM}
                  onViewDetails={(id) => router.push(`/patient/pharmacies/${id}`)}
                  showZoomControls={false}
                />
              )}
            </div>
            <div className="flex items-center justify-between px-4 py-2">
              <span className="text-[12px] text-muted">OpenStreetMap</span>
              <Link href="/patient/search" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('ptDashboard.openMap', 'Open map →')}
              </Link>
            </div>
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('ptDashboard.yourAccount', 'Your account')}</p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
              {t('ptDashboard.prescriptionsOrdersAndConsultationsLive', 'Prescriptions, orders and consultations live on one record. Keep your phone number current so a pharmacy can reach you.')}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <Link href="/patient/profile" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('ptDashboard.profile', 'Profile →')}
              </Link>
              <Link href="/patient/notifications" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('ptDashboard.notifications', 'Notifications →')}
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
