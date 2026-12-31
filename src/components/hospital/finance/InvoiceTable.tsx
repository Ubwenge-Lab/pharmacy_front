'use client';

import { useState, useMemo } from 'react';
import { MagnifyingGlassIcon, ArrowDownTrayIcon, EllipsisVerticalIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import StatusBadge from '@/components/shared/StatusBadge';
import type { Invoice, InvoiceStatus } from '@/types/hospital';
import { useTranslation } from 'react-i18next';

interface InvoiceTableProps {
  invoices: Invoice[];
  onExport?: () => void;
  loading?: boolean;
  error?: boolean;
  isEndpointMissing?: boolean;
}

const ALL_STATUSES: InvoiceStatus[] = ['PAID', 'UNPAID', 'INSURANCE_PENDING'];

const METHOD_OPTIONS = ['All Methods', 'Online payment', 'Cash', 'Card', 'Insurance'];

function fmtRWF(n: number) {
  return `RWF ${n.toLocaleString()}`;
}

function fmtDate(iso: string, locale: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function InvoiceTable({ invoices, onExport, loading, error, isEndpointMissing }: InvoiceTableProps) {
  const { t, i18n } = useTranslation();

  const METHOD_LABELS: Record<string, string> = {
    'All Methods': t('hospital.allMethods'),
    'Online payment': t('hospital.onlinePayment'),
    'Cash': t('hospital.cash'),
    'Card': t('hospital.card'),
    'Insurance': t('hospital.insurance')
  };

  const STATUS_LABELS: Record<InvoiceStatus, string> = {
    PAID: 'hospital.paid',
    UNPAID: 'hospital.unpaid',
    INSURANCE_PENDING: 'hospital.insurancePending',
  };
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | InvoiceStatus>('ALL');
  const [methodFilter, setMethodFilter] = useState('All Methods');

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      const matchSearch = inv.patientName.toLowerCase().includes(search.toLowerCase()) ||
        inv.id.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === 'ALL' || inv.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [invoices, search, statusFilter, methodFilter]);

  return (
    <div className="bg-tile rounded-tile border border-rule shadow-sm">
      {/* Table header */}
      <div className="p-5 border-b border-rule flex flex-col sm:flex-row sm:items-center gap-3">
        <h2 className="text-base font-semibold text-ink shrink-0">{t('hospital.invoiceManagement')}</h2>
        <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
          {/* Search */}
          <div className="relative">
            <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder={t('hospital.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-3 py-2 text-sm border border-rule rounded-control outline-none focus:border-action-press w-44"
            />
          </div>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="text-sm border border-rule rounded-control px-3 py-2 outline-none focus:border-action-press bg-tile"
          >
            <option value="ALL">{t('hospital.all')}</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{t(STATUS_LABELS[s])}</option>
            ))}
          </select>

          {/* Method filter */}
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="text-sm border border-rule rounded-control px-3 py-2 outline-none focus:border-action-press bg-tile"
          >
            {METHOD_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {METHOD_LABELS[m]}   {/* <-- translated label */}
              </option>
            ))}
          </select>

          {/* Export */}
          <button
            onClick={onExport}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium border border-rule rounded-control hover:bg-canvas transition-colors"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            {t('hospital.export')}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule bg-canvas/60">
              {[t('hospital.invoiceId'), t('hospital.patient'), t('hospital.amount'), t('hospital.method', 'Method'), t('hospital.status'), t('hospital.dueDate'), ''].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wide whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {error ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center">
                  <div className="text-alert font-medium flex flex-col items-center justify-center gap-2">
                    <ExclamationTriangleIcon className="w-8 h-8 text-alert" />
                    <span>{t('errors.failedToLoadOrders') || t('hosA.failedToLoadInvoicesPlease', 'Failed to load invoices. Please check connection.')}</span>
                  </div>
                </td>
              </tr>
            ) : loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="px-5 py-4 font-mono text-xs whitespace-nowrap">
                    <div className="h-4 bg-rule rounded w-16" />
                  </td>
                  <td className="px-5 py-4 font-medium text-ink whitespace-nowrap">
                    <div className="h-4 bg-rule rounded w-28" />
                  </td>
                  <td className="px-5 py-4 font-semibold text-ink whitespace-nowrap mb-1">
                    <div className="h-4 bg-rule rounded w-20" />
                  </td>
                  <td className="px-5 py-4 text-muted whitespace-nowrap">
                    <div className="h-4 bg-rule rounded w-24" />
                  </td>
                  <td className="px-5 py-4">
                    <div className="h-6 bg-rule rounded-full w-16" />
                  </td>
                  <td className="px-5 py-4 text-muted whitespace-nowrap">
                    <div className="h-4 bg-rule rounded w-20" />
                  </td>
                  <td className="px-5 py-4">
                    <div className="h-4 bg-rule rounded w-4" />
                  </td>
                </tr>
              ))
            ) : isEndpointMissing ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-muted text-sm">
                  {/* TODO: Verify GET /hospitals/:id/invoices endpoint exists in Swagger; if missing, show empty state */}
                  {t('hospital.noInvoicesMatch')}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-muted text-sm">
                  {t('hospital.noInvoicesMatch')}
                </td>
              </tr>
            ) : (
              filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-canvas/50 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-xs text-muted whitespace-nowrap">
                    {inv.id.toUpperCase()}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-ink whitespace-nowrap">
                    {inv.patientName}
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-ink whitespace-nowrap">
                    {fmtRWF(inv.totalAmount)}
                  </td>
                  <td className="px-5 py-3.5 text-muted whitespace-nowrap">
                    {t('hospital.onlinePayment')}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge
                      status={inv.status}
                      label={t(STATUS_LABELS[inv.status])}
                    />
                  </td>
                  <td className="px-5 py-3.5 text-muted whitespace-nowrap">
                    {fmtDate(inv.dueDate, i18n.language)}
                  </td>
                  <td className="px-5 py-3.5">
                    <button className="p-1 rounded-control hover:bg-canvas transition-colors">
                      <EllipsisVerticalIcon className="w-4 h-4 text-muted" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer count */}
      <div className="px-5 py-3 border-t border-rule">
        <p className="text-xs text-muted">
          {t('hospital.showing')} {filtered.length} {t('hospital.of')} {invoices.length} {t('hospital.invoices')}
        </p>
      </div>
    </div>
  );
}
