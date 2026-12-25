'use client';

import { formatCurrency } from '@/lib/currency';
import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { CreditCardIcon, CubeIcon, CheckCircleIcon, QueueListIcon, UserIcon, ShoppingCartIcon } from '@heroicons/react/24/outline';
import CashierPOSModal from './CashierPOSModal';
import { useAuth } from '@/context/AuthContext';
import { Order } from '@/types';
import { countLabel } from '@/lib/paging';
import LoadMore from '@/components/shared/LoadMore';

type CashierTab = 'pending_payment' | 'ready_pickup' | 'completed' | 'all';

const STATUS_PENDING_PAYMENT = ['READY_FOR_PICKUP'];
const STATUS_READY_PICKUP = ['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'];
const STATUS_COMPLETED = ['COMPLETED', 'DELIVERED'];

interface CashierOrdersViewProps {
  orders: Order[];
  loading: boolean;
  /** true when the server holds older orders than the ones loaded (X-Next-Cursor) */
  hasMore?: boolean;
  /** X-Total-Count */
  total?: number;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  loadMoreFailed?: boolean;
}

export default function CashierOrdersView({ orders, loading, hasMore = false, total, onLoadMore, loadingMore = false, loadMoreFailed = false }: CashierOrdersViewProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<CashierTab>('pending_payment');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [advancedIds, setAdvancedIds] = useState<Set<string>>(new Set());

  const tabs: { key: CashierTab; label: string; icon: React.ElementType }[] = [
    { key: 'pending_payment', label: t('cashier.tabPendingPayment'), icon: CreditCardIcon },
    { key: 'ready_pickup',    label: t('cashier.tabReadyPickup'),    icon: CubeIcon },
    { key: 'completed',       label: t('cashier.tabCompleted'),      icon: CheckCircleIcon },
    { key: 'all',             label: t('cashier.tabAll'),            icon: QueueListIcon },
  ];

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (advancedIds.has(o.id)) {
        return tab === 'completed' || tab === 'all';
      }
      switch (tab) {
        case 'pending_payment':
          return o.status === 'READY_FOR_PICKUP' && o.paymentStatus !== 'COMPLETED';
        case 'ready_pickup':
          return o.status === 'READY_FOR_PICKUP' && o.paymentStatus === 'COMPLETED';
        case 'completed':
          return o.status === 'COMPLETED' || o.status === 'DELIVERED';
        case 'all':
          return true;
        default:
          return true;
      }
    });
  }, [tab, orders, advancedIds]);

  const cashierName = user
    ? `${user.profile?.firstName ?? ''} ${user.profile?.lastName ?? ''}`.trim() || user.email || t('sPos.cashier', 'Cashier')
    : t('sPos.cashier', 'Cashier');

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin border-action" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-tile p-6 lg:p-8 text-white bg-action-press">
        <h1 className="text-2xl lg:font-display text-[24px] tracking-[-0.02em]">{t('cashier.ordersTitle')}</h1>
        <p className="mt-1 text-white/70">{t('cashier.ordersSubtitle')}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: t('cashier.tabAll'),             value: String(hasMore ? total ?? orders.length : orders.length), dark: false },
          { label: t('cashier.tabPendingPayment'),  value: orders.filter((o) => o.status === 'READY_FOR_PICKUP' && o.paymentStatus !== 'COMPLETED' && !advancedIds.has(o.id)).length, lowerBound: true, dark: false },
          { label: t('cashier.tabReadyPickup'),     value: orders.filter((o) => o.status === 'READY_FOR_PICKUP' && o.paymentStatus === 'COMPLETED' && !advancedIds.has(o.id)).length, lowerBound: true,   dark: false },
          { label: t('cashier.tabCompleted'),       value: orders.filter((o) => o.status === 'COMPLETED' || o.status === 'DELIVERED').length + advancedIds.size, lowerBound: true, dark: true },
        ].map((s) => (
          <div
            key={s.label}
            className={`rounded-tile p-5 flex items-center justify-between ${s.dark ? 'bg-action-press' : 'bg-action'}`}
          >
            <div>
              <p className="text-white/80 text-sm">{s.label}</p>
              <p className="text-white font-display text-[19px] tracking-[-0.01em] mt-1">{typeof s.value === 'number' ? countLabel(s.value, hasMore && !!s.lowerBound) : s.value}</p>
            </div>
            <div className="w-12 h-12 rounded-control flex items-center justify-center bg-tile/15">
              <ShoppingCartIcon className="w-5 h-5 text-white" />
            </div>
          </div>
        ))}
      </div>

      {/* Tab pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-control text-xs font-medium transition-all ${
              tab === key ? 'bg-action text-white' : 'bg-canvas text-muted hover:bg-rule'
            }`}
          >
            <Icon className="w-[13px] h-[13px]" />
            {label}
          </button>
        ))}
      </div>

      {/* Orders list */}
      {filtered.length === 0 ? (
        <div className="bg-tile rounded-tile p-12 text-center border border-rule">
          <ShoppingCartIcon className="w-12 h-12 text-muted mx-auto mb-3" />
          <p className="text-muted font-medium">{t('cashier.noOrders')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const itemCount = (o.orderItems ?? []).reduce((s, it) => s + it.quantity, 0);
            const isPaid = advancedIds.has(o.id);
            const isPaymentTab = tab === 'pending_payment';

            return (
              <div
                key={o.id}
                className="bg-tile rounded-tile border border-rule overflow-hidden shadow-sm hover:shadow-sm transition-shadow"
              >
                <div className="p-4 lg:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="h-9 w-9 rounded-full flex items-center justify-center shrink-0 bg-action-press/10">
                        <UserIcon className="w-4 h-4 text-ink" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-ink truncate">
                          {o.patient.firstName} {o.patient.lastName}
                        </p>
                        <p className="text-xs text-muted font-mono mt-0.5">
                          #{o.id.slice(0, 8)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm text-muted flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <CubeIcon className="w-[13px] h-[13px]" />
                        {itemCount} {itemCount === 1 ? t('cashier.item') : t('cashier.items')}
                      </span>
                      <span className="font-semibold text-ink">
                        RWF {formatCurrency(o.total)}
                      </span>
                      {isPaid && (
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-medium border bg-action/10 text-action border-action/30"
                        >
                          {t('cashier.paid')}
                        </span>
                      )}
                    </div>
                  </div>

                  {isPaymentTab && !isPaid && (
                    <button
                      onClick={() => setActiveOrder(o)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-control text-white text-sm font-medium transition-opacity hover:opacity-90 shrink-0 bg-action"
                    >
                      <CreditCardIcon className="w-[15px] h-[15px]" />
                      {t('cashier.processPayment')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && onLoadMore && (
        <LoadMore onClick={onLoadMore} loading={loadingMore} failed={loadMoreFailed} />
      )}

      <CashierPOSModal
        open={!!activeOrder}
        onClose={() => setActiveOrder(null)}
        order={activeOrder as any}
        cashierName={cashierName}
        onAdvance={(id) => {
          setAdvancedIds((prev) => new Set(prev).add(id));
          setActiveOrder(null);
        }}
      />
    </div>
  );
}
