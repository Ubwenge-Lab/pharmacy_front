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
 * Finance.
 *
 * Invoices from /hospitals/:id/invoices, with the three figures that explain
 * them (billed, outstanding, collected) and two splits that answer the next
 * question a finance lead asks: who pays, and what for.
 *
 * Read-only: the API has no invoice mutation. Export is CSV; printing uses the
 * browser on the invoice panel rather than a fabricated PDF.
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

const human = (value?: string) => (value ?? 'unknown').toLowerCase().replace(/_/g, ' ');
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
    let collected = 0;
    let admission = 0;
    let outpatient = 0;
    let selfPay = 0;
    let insurance = 0;

    invoices.forEach((invoice) => {
      const amount = Number(invoice.totalAmount ?? 0);
      const paid = (invoice.paymentStatus ?? '').toUpperCase() === 'PAID';
      billed += amount;
      if (paid) collected += amount;
      else unpaid += amount;
      if (invoice.admissionId) admission += amount;
      else outpatient += amount;
      if (invoice.insuranceCovered) insurance += amount;
      else selfPay += amount;
    });

    return { billed, unpaid, collected, admission, outpatient, selfPay, insurance };
  }, [invoices]);

  const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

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
          <span className="block text-[9.5px] text-muted">{invoice.admissionId ? 'Admission' : invoice.appointmentId ? 'Appointment' : 'Walk-in'}</span>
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
    <div className="flex h-[calc(100vh-104px)] min-h-[640px] gap-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Finance</h1>
            <span className="text-[11px] text-muted">{invoices.length} invoices</span>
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
            <button onClick={exportCsv} className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
              Export
            </button>
          </div>
        </div>

        {/* three figures */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Kpi label="Total billed" value={formatCurrency(totals.billed)} note={`${invoices.length} invoices`} />
          <Kpi
            label="Outstanding"
            value={formatCurrency(totals.unpaid)}
            note={`${invoices.filter((i) => (i.paymentStatus ?? '').toUpperCase() !== 'PAID').length} open · ${formatCurrency(totals.selfPay)} self-pay`}
            tone="accent"
          />
          <Kpi label="Collected" value={formatCurrency(totals.collected)} note={`${pct(totals.collected, totals.billed)}% collection rate`} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
              {([
                ['all', `All ${invoices.length}`],
                ['unpaid', `Outstanding ${invoices.filter((i) => (i.paymentStatus ?? '').toUpperCase() !== 'PAID').length}`],
                ['paid', `Paid ${invoices.filter((i) => (i.paymentStatus ?? '').toUpperCase() === 'PAID').length}`],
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
              <span className="ml-auto text-[10px] text-muted">
                Showing {visible.length} of {invoices.length}
              </span>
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
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <section className="rounded-tile border border-rule bg-tile p-4">
              <div className="flex items-baseline justify-between">
                <p className="font-display text-[13.5px] text-ink">By cover type</p>
                <span className="text-[10px] text-muted">{formatCurrency(totals.billed)} total</span>
              </div>
              <Bar label="Self-pay" value={totals.selfPay} pct={pct(totals.selfPay, totals.billed)} color="var(--color-action)" />
              <Bar label="Insurance" value={totals.insurance} pct={pct(totals.insurance, totals.billed)} color="#C9B37E" />
            </section>

            <section className="rounded-tile border border-rule bg-tile p-4">
              <div className="flex items-baseline justify-between">
                <p className="font-display text-[13.5px] text-ink">By encounter type</p>
                <span className="text-[10px] text-muted">{invoices.length} invoices</span>
              </div>
              <Bar label="Inpatient admissions" value={totals.admission} pct={pct(totals.admission, totals.billed)} color="var(--color-action)" />
              <Bar label="Outpatient visits" value={totals.outpatient} pct={pct(totals.outpatient, totals.billed)} color="#9DB3A7" />
            </section>
          </div>
        </div>
      </div>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label="Invoice summary"
          title={ref(active)}
          subtitle={[active.patient?.firstName, active.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
          footer={
            <div className="flex flex-col gap-2">
              <button onClick={exportCsv} className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
                Export CSV
              </button>
              <button onClick={() => window.print()} className="rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
                Print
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
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Line items</p>
              {active.items && active.items.length > 0 ? (
                <div className="mt-1 flex flex-col gap-1">
                  {active.items.map((item, index) => {
                    const value = Number(item.total ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 1));
                    return (
                      <div key={item.id ?? index} className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate text-muted">{item.description ?? 'Line item'}</span>
                        <span className="shrink-0 tabular-nums text-ink">{value > 0 ? formatCurrency(value) : '—'}</span>
                      </div>
                    );
                  })}
                  <div className="mt-1 flex items-baseline justify-between border-t border-rule pt-2 text-[12px] font-semibold text-ink">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(Number(active.totalAmount ?? 0))}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-muted">No line items on this invoice.</p>
              )}
            </div>

            <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
              Read-only: there is no invoice mutation in the API, so nothing here marks an invoice paid. Print uses the browser;
              a real PDF needs a server-side document.
            </p>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Kpi({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'accent' }) {
  return (
    <div className="rounded-tile border border-rule bg-tile p-4">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className={`mt-1 font-display text-[24px] leading-none tracking-[-0.02em] tabular-nums ${tone === 'accent' ? 'text-accent' : 'text-ink'}`}>
        {value}
      </p>
      <p className="mt-1 text-[10px] text-muted">{note}</p>
    </div>
  );
}

function Bar({ label, value, pct, color }: { label: string; value: number; pct: number; color: string }) {
  return (
    <div className="mt-2.5">
      <div className="flex items-baseline justify-between text-[10.5px]">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums text-ink">
          {formatCurrency(value)} · {pct}%
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
        <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 1)}%`, background: color }} />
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
