// src/app/hospital/admin/finance/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';

/**
 * Finance — family E, read-only.
 *
 * Invoices come from /hospitals/:id/invoices. The API has no invoice mutation,
 * so this screen reports and exports; a "mark paid" button would only change
 * the screen.
 */

interface Invoice {
  id: string;
  totalAmount?: number | string;
  paymentStatus?: string;
  insuranceCovered?: boolean;
  issuedAt?: string;
  createdAt?: string;
  appointmentId?: string | null;
  admissionId?: string | null;
  patient?: { firstName?: string; lastName?: string; mrn?: string } | null;
  items?: Array<{ id?: string; description?: string; quantity?: number; unitPrice?: number; total?: number }>;
}

const TONE: Record<string, string> = {
  PAID: 'bg-wash text-action',
  PARTIAL: 'bg-[#F3EEE3] text-[#6B5A38]',
  UNPAID: 'bg-accent-wash text-accent',
  REFUNDED: 'bg-canvas text-muted',
};

const human = (value?: string) => (value ?? 'unknown').toLowerCase();
const ref = (invoice: { id: string }) => `#INV-${invoice.id.slice(-4).toUpperCase()}`;

export default function FinancePage() {
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get(`/hospitals/${hospitalId}/invoices`, { signal });
    const payload = res.data;
    return { invoices: (Array.isArray(payload) ? payload : (payload?.data ?? [])) as Invoice[] };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, []);
  const invoices = data?.invoices ?? [];

  const totals = useMemo(() => {
    let billed = 0;
    let unpaid = 0;
    invoices.forEach((invoice) => {
      const amount = Number(invoice.totalAmount ?? 0);
      billed += amount;
      if ((invoice.paymentStatus ?? '').toUpperCase() !== 'PAID') unpaid += amount;
    });
    return { billed, unpaid };
  }, [invoices]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return invoices
      .filter((invoice) =>
        filter === 'all'
          ? true
          : filter === 'paid'
            ? (invoice.paymentStatus ?? '').toUpperCase() === 'PAID'
            : (invoice.paymentStatus ?? '').toUpperCase() !== 'PAID',
      )
      .filter((invoice) => {
        if (!query) return true;
        const name = [invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' ');
        return [invoice.id, name, invoice.patient?.mrn].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((a, b) => new Date(b.issuedAt ?? b.createdAt ?? 0).getTime() - new Date(a.issuedAt ?? a.createdAt ?? 0).getTime());
  }, [invoices, filter, search]);

  const active = invoices.find((invoice) => invoice.id === activeId) ?? null;

  const columns: Column<Invoice>[] = [
    {
      key: 'invoice',
      header: 'Invoice',
      width: '118px',
      sortValue: (invoice) => invoice.id,
      cell: (invoice) => (
        <span className="block">
          <span className="block font-display text-[11.5px] text-ink">{ref(invoice)}</span>
          <span className="block text-[9.5px] text-muted">
            {invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'}
          </span>
        </span>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      sortValue: (invoice) => [invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' '),
      cell: (invoice) => (
        <span className="block">
          <span className="block text-[11.5px] font-semibold text-ink">
            {[invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' ') || 'Not attached'}
          </span>
          <span className="block text-[9.5px] text-muted">
            {invoice.admissionId ? 'Admission' : invoice.appointmentId ? 'Appointment' : 'Walk-in'}
            {invoice.patient?.mrn ? ` · ${invoice.patient.mrn}` : ''}
          </span>
        </span>
      ),
    },
    {
      key: 'cover',
      header: 'Cover',
      width: '84px',
      cell: (invoice) => <span className="text-[10.5px] text-muted">{invoice.insuranceCovered ? 'Insurance' : 'Self-pay'}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      width: '112px',
      numeric: true,
      sortValue: (invoice) => Number(invoice.totalAmount ?? 0),
      cell: (invoice) => <span className="text-[11px] tabular-nums text-ink">{formatCurrency(Number(invoice.totalAmount ?? 0))}</span>,
    },
    {
      key: 'state',
      header: 'State',
      width: '92px',
      numeric: true,
      sortValue: (invoice) => invoice.paymentStatus ?? '',
      cell: (invoice) => {
        const status = (invoice.paymentStatus ?? 'UNKNOWN').toUpperCase();
        return (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${TONE[status] ?? 'bg-canvas text-muted'}`}>
            {human(status)}
          </span>
        );
      },
    },
  ];

  const exportCsv = () => {
    const rows = visible.map((invoice) =>
      [
        ref(invoice),
        [invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' '),
        invoice.totalAmount ?? 0,
        invoice.paymentStatus ?? '',
        invoice.insuranceCovered ? 'insurance' : 'self-pay',
        invoice.issuedAt ?? '',
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([`invoice,patient,amount,status,cover,issued\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invoices.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">Finance did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[560px] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Finance</h1>
          <span className="text-[11px] text-muted">
            {invoices.length} invoices · {formatCurrency(totals.unpaid)} outstanding
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice or patient…"
              className="w-[210px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          <button onClick={exportCsv} className="rounded-control border border-rule px-2.5 py-1.5 text-[11px] text-ink">
            Export
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
            {([
              ['all', `All ${invoices.length}`],
              ['unpaid', 'Outstanding'],
              ['paid', 'Paid'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-full border px-2.5 py-1 text-[10px] ${
                  filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(invoice) => invoice.id}
            loading={loading}
            onRowClick={(invoice) => setActiveId(invoice.id)}
            activeKey={activeId ?? undefined}
            emptyTitle="No invoices yet."
            emptyBody="Invoices appear here once an appointment or admission is billed."
            footer={
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>
                  {formatCurrency(totals.billed)} billed · {formatCurrency(totals.unpaid)} outstanding
                </span>
                <span>
                  Showing {visible.length} of {invoices.length}
                </span>
              </div>
            }
          />
        </div>

        {active && (
          <SlideOver
            open
            onClose={() => setActiveId(null)}
            label="Invoice"
            title={ref(active)}
            subtitle={[active.patient?.firstName, active.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
            footer={
              <div className="flex gap-2">
                <button onClick={() => setActiveId(null)} className="flex-1 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
                  Close
                </button>
                <button onClick={exportCsv} className="flex-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
                  Export
                </button>
              </div>
            }
          >
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Amount" value={formatCurrency(Number(active.totalAmount ?? 0))} />
                <Field label="State" value={human(active.paymentStatus)} />
                <Field label="Cover" value={active.insuranceCovered ? 'Insurance' : 'Self-pay'} />
                <Field
                  label="Issued"
                  value={active.issuedAt ? new Date(active.issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                />
              </div>

              <div className="border-t border-rule pt-3">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Items</p>
                {active.items && active.items.length > 0 ? (
                  <div className="mt-1 flex flex-col gap-1">
                    {active.items.map((item, index) => (
                      <div key={item.id ?? index} className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate text-muted">{item.description ?? 'Line item'}</span>
                        <span className="shrink-0 tabular-nums text-ink">
                          {(() => {
                            const value = Number(item.total ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 1));
                            return value > 0 ? formatCurrency(value) : '—';
                          })()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">No line items on this invoice.</p>
                )}
              </div>

              <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
                Read-only: the API has no invoice mutation, so this screen reports and exports rather than pretending to mark
                an invoice paid.
              </p>
            </div>
          </SlideOver>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}
