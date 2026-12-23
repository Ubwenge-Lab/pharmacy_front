// src/app/patient/dashboard/page.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { fetchPharmacyLocations } from '@/services/pharmacies';
import { PharmacyLocation, DEFAULT_CENTER, DEFAULT_ZOOM } from '@/features/map/pharmacyData';
import { MapSkeleton } from '@/components/map/MapStates';
import PageHeader from '@/components/shell/PageHeader';
import { fetchAllPages, countLabel } from '@/lib/paging';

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

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ');

const age = (iso?: string) => {
  if (!iso) return '';
  const hours = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return 'just now';
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
};

export default function PatientDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersFailed, setOrdersFailed] = useState(false);
  const [ordersMore, setOrdersMore] = useState(false);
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
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        eyebrow="Patient · today"
        title={`${greeting()}, ${firstName}.`}
        lede={
          live.length > 0
            ? `${live.length} ${live.length === 1 ? 'order is' : 'orders are'} moving. The latest is below.`
            : 'Nothing on its way right now. Find what is in stock near you.'
        }
        facts={[
          { label: 'Active', value: countLabel(live.length, ordersMore) },
          { label: 'Completed', value: countLabel(completed, ordersMore) },
          { label: 'Pharmacies', value: String(pharmacies.length) },
        ]}
        actions={
          <Link href="/patient/find" className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
            Find medicine
          </Link>
        }
      />

      <div className="grid grid-cols-12 items-start gap-3">
        <div className="col-span-12 flex flex-col gap-3 lg:col-span-8">
          {/* live orders */}
          <section className="overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-2.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Live orders</p>
              <Link href="/patient/orders" className="text-[10.5px] font-semibold text-action">
                All orders →
              </Link>
            </div>

            {orders === null ? (
              <div className="flex flex-col gap-2 p-4">
                {[0, 1, 2].map((key) => (
                  <div key={key} className="h-12 animate-pulse rounded-control bg-canvas" />
                ))}
              </div>
            ) : live.length === 0 ? (
              <div className="px-4 py-6">
                <p className="text-[12px] font-semibold text-ink">No live orders.</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  {ordersFailed
                    ? 'Orders could not be loaded just now. Try again from the orders page.'
                    : 'When you order from a pharmacy, its progress appears here.'}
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
                      className="flex w-full items-center gap-3 border-b border-rule px-4 py-2.5 text-left last:border-b-0 hover:bg-canvas"
                    >
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[9px] font-semibold text-action">
                        {(order.pharmacy?.name ?? 'P').charAt(0)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11.5px] font-semibold text-ink">
                          {item?.medication?.name ?? 'Order'} {order.orderNumber ? `· ${order.orderNumber}` : ''}
                        </span>
                        <span className="block truncate text-[9.5px] text-muted">
                          {order.pharmacy?.name ?? 'Pharmacy'} · {item?.quantity ?? 1} item
                          {age(order.createdAt) ? ` · ${age(order.createdAt)}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[11px] font-semibold tabular-nums text-ink">
                          {order.total ?? order.totalAmount ?? 0}
                        </span>
                        <span className="block text-[8.5px] uppercase tracking-[0.08em] text-muted">{human(order.status)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <footer className="flex items-center justify-between border-t border-rule px-4 py-2 text-[10px] text-muted">
              <span>Live orders only · newest first</span>
              <span>{live.length} shown</span>
            </footer>
          </section>

          {/* next up */}
          {nextOrder && (
            <section className="rounded-tile bg-action-press px-4 py-3.5 text-white">
              <div className="flex items-baseline justify-between">
                <p className="text-[8.5px] uppercase tracking-[0.16em] text-white/50">Next up</p>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-white/80">
                  {human(nextOrder.status)}
                </span>
              </div>
              <p className="mt-1.5 font-display text-[16px] leading-tight">
                {nextOrder.pharmacy?.name ?? 'Your pharmacy'}
              </p>
              <p className="mt-0.5 text-[10.5px] text-white/60">
                {nextOrder.deliveryAddress ? `Delivering to ${nextOrder.deliveryAddress}` : 'Collection at the counter'}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Link
                  href="/patient/orders"
                  className="rounded-control bg-white px-3 py-1.5 text-[10.5px] font-semibold text-action-press"
                >
                  Track order
                </Link>
                <span className="text-[9.5px] text-white/45">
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
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Nearby pharmacies</p>
              <span className="text-[10px] text-muted">{pharmacies.length} on the map</span>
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
              <span className="text-[9.5px] text-muted">OpenStreetMap</span>
              <Link href="/patient/search" className="text-[10.5px] font-semibold text-action">
                Open map →
              </Link>
            </div>
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Your account</p>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
              Prescriptions, orders and consultations live on one record. Keep your phone number current so a pharmacy can reach
              you.
            </p>
            <div className="mt-2 flex items-center gap-3">
              <Link href="/patient/profile" className="text-[10.5px] font-semibold text-action">
                Profile →
              </Link>
              <Link href="/patient/notifications" className="text-[10.5px] font-semibold text-action">
                Notifications →
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
