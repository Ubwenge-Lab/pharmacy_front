// src/app/hospital/admin/finance/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import { intlLocale, tr } from '@/lib/tr';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import PageHeader from '@/components/shell/PageHeader';
import { notifySuccess } from '@/lib/notify';
import { btnGhost, btnPrimary, field, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';
import { statusLabel } from '@/lib/statusLabels';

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
  PARTIAL: 'bg-amber-wash text-amber',
  UNPAID: 'bg-accent-wash text-alert',
  REFUNDED: 'bg-canvas text-muted',
};

const ref = (invoice: { id: string }) => `#INV-${invoice.id.slice(-4).toUpperCase()}`;

export default function FinancePage() {
  const { t } = useTranslation();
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
      header: t('hosA.invoice', 'Invoice'),
      width: '118px',
      sortValue: (invoice) => invoice.id,
      cell: (invoice) => (
        <span className="block">
          <span className="block font-display text-[14px] text-ink">{ref(invoice)}</span>
          <span className="block text-[12px] text-muted">
            {invoice.issuedAt ? new Date(invoice.issuedAt).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short' }) : '—'}
          </span>
        </span>
      ),
    },
    {
      key: 'patient',
      header: t('hosA.patient', 'Patient'),
      sortValue: (invoice) => [invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' '),
      cell: (invoice) => (
        <span className="block">
          <span className="block text-[14px] font-semibold text-ink">
            {[invoice.patient?.firstName, invoice.patient?.lastName].filter(Boolean).join(' ') || t('hosA.notAttached', 'Not attached')}
          </span>
          <span className="block text-[12px] text-muted">{invoice.admissionId ? t('hosA.admission', 'Admission') : invoice.appointmentId ? t('hosA.appointment', 'Appointment') : t('hosA.walkIn', 'Walk-in')}</span>
        </span>
      ),
    },
    {
      key: 'cover',
      header: t('hosA.cover', 'Cover'),
      width: '84px',
      cell: (invoice) => <span className="text-[12px] text-muted">{invoice.insuranceCovered ? t('hosA.insurance', 'Insurance') : t('hosA.selfPay', 'Self-pay')}</span>,
    },
    {
      key: 'amount',
      header: t('hosA.amount', 'Amount'),
      width: '112px',
      numeric: true,
      sortValue: (invoice) => Number(invoice.totalAmount ?? 0),
      cell: (invoice) => <span className="text-[12px] tabular-nums text-ink">{formatCurrency(Number(invoice.totalAmount ?? 0))}</span>,
    },
    {
      key: 'state',
      header: t('hosA.state', 'State'),
      width: '92px',
      numeric: true,
      sortValue: (invoice) => invoice.paymentStatus ?? '',
      cell: (invoice) => {
        const status = (invoice.paymentStatus ?? 'UNKNOWN').toUpperCase();
        return (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[status] ?? 'bg-canvas text-muted'}`}>
            {statusLabel(t, status)}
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
    notifySuccess(tr('hosC.exportedInvoices', 'Exported {{count}} invoices to invoices.csv', { count: visible.length }));
  };

  if (error) {
    return (
      <div className="mx-auto max-w-6xl">
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {t('hosA.financeDidNotLoad', 'Finance did not load.')}
          <button onClick={refetch} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
        </div>
      </div>
    );
  }

  const open = invoices.filter((i) => (i.paymentStatus ?? '').toUpperCase() !== 'PAID').length;
  const dash = (v: string) => (loading ? '-' : v);

  return (
    <div className="flex w-full gap-3">
      <div className="mx-auto min-w-0 max-w-6xl flex-1 space-y-3">
        <PageHeader
          eyebrow={t('hosA.hospitalAdminFinance', 'Hospital admin - finance')}
          title={t('hosA.finance', 'Finance')}
          lede={t('hosA.invoicesAcrossTheHospitalWhat', 'Invoices across the hospital: what was billed, what is still owed, and who pays.')}
          facts={[
            { label: t('hosA.totalBilled', 'Total billed'), value: dash(formatCurrency(totals.billed)) },
            { label: t('hosA.outstanding', 'Outstanding'), value: dash(`${formatCurrency(totals.unpaid)} - ${t('hosA.nOpen', { defaultValue: '{{count}} open', count: open })}`) },
            { label: t('hosA.collected', 'Collected'), value: dash(formatCurrency(totals.collected)) },
            { label: t('hosA.collectionRate', 'Collection rate'), value: loading || totals.billed === 0 ? t('hosA.notRecorded', 'Not recorded') : `${pct(totals.collected, totals.billed)}%` },
          ]}
          actions={<button onClick={exportCsv} disabled={loading || visible.length === 0} className={btnPrimary}>{t('hosA.exportCsv', 'Export CSV')}</button>}
        />

        <div className="overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2">
            {([
              ['all', `${t('hosA.filterAll', 'All')} ${invoices.length}`],
              ['unpaid', `${t('hosA.outstanding', 'Outstanding')} ${open}`],
              ['paid', `${t('hosA.paid', 'Paid')} ${invoices.length - open}`],
            ] as const).map(([key, text]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`min-h-[44px] rounded-full border px-3 text-[12px] sm:min-h-0 sm:px-2.5 sm:py-1 ${
                  filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'
                }`}
              >
                {text}
              </button>
            ))}
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('hosA.searchInvoiceOrPatient', 'Search invoice or patient')}
              aria-label={t('hosA.searchInvoices', 'Search invoices')}
              className={`${field} !mt-0 sm:ml-auto sm:!w-[220px]`}
            />
          </div>

          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              rows={visible}
              rowKey={(invoice) => invoice.id}
              loading={loading}
              onRowClick={(invoice) => setActiveId(invoice.id)}
              activeKey={activeId ?? undefined}
              emptyTitle={t('hosA.noInvoicesYet', 'No invoices yet.')}
              emptyBody={t('hosA.invoicesAppearHereOnceAn', 'Invoices appear here once an appointment or admission is billed.')}
              footer={<ListFooter noun="invoices" shown={visible.length} total={invoices.length} />}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-rule p-4 md:grid-cols-2">
            <section>
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.byCoverType', 'By cover type')}</p>
                <span className="text-[12px] text-muted">{t('hosA.formatcurrencyTotal', { defaultValue: '{{formatCurrency}} total', formatCurrency: formatCurrency(totals.billed) })}</span>
              </div>
              <Bar label={t('hosA.selfPay', 'Self-pay')} value={totals.selfPay} pct={pct(totals.selfPay, totals.billed)} color="var(--color-action)" />
              <Bar label={t('hosA.insurance', 'Insurance')} value={totals.insurance} pct={pct(totals.insurance, totals.billed)} color="var(--color-amber)" />
            </section>
            <section>
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.byEncounterType', 'By encounter type')}</p>
                <span className="text-[12px] text-muted">{t('hosA.lengthInvoices', { defaultValue: '{{length}} invoices', length: invoices.length })}</span>
              </div>
              <Bar label={t('hosA.inpatientAdmissions', 'Inpatient admissions')} value={totals.admission} pct={pct(totals.admission, totals.billed)} color="var(--color-action)" />
              <Bar label={t('hosA.outpatientVisits', 'Outpatient visits')} value={totals.outpatient} pct={pct(totals.outpatient, totals.billed)} color="var(--color-accent)" />
            </section>
          </div>
        </div>
      </div>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label={t('hosA.invoiceSummary', 'Invoice summary')}
          title={ref(active)}
          subtitle={[active.patient?.firstName, active.patient?.lastName].filter(Boolean).join(' ') || t('hosA.patientNotAttached', 'Patient not attached')}
          footer={
            <div className="flex flex-col gap-2">
              <button onClick={exportCsv} className={btnPrimary}>
                {t('hosA.exportCsv', 'Export CSV')}
              </button>
              <button onClick={() => window.print()} className={btnGhost}>
                {t('hosA.print', 'Print')}
              </button>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('hosA.amount', 'Amount')} value={formatCurrency(Number(active.totalAmount ?? 0))} />
              <Field label={t('hosA.state', 'State')} value={statusLabel(t, active.paymentStatus ?? 'UNKNOWN')} />
              <Field label={t('hosA.cover', 'Cover')} value={active.insuranceCovered ? t('hosA.insurance', 'Insurance') : t('hosA.selfPay', 'Self-pay')} />
              <Field
                label={t('hosA.issued', 'Issued')}
                value={active.issuedAt ? new Date(active.issuedAt).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
              />
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.lineItems', 'Line items')}</p>
              {active.items && active.items.length > 0 ? (
                <div className="mt-1 flex flex-col gap-1">
                  {active.items.map((item, index) => {
                    const value = Number(item.total ?? Number(item.unitPrice ?? 0) * Number(item.quantity ?? 1));
                    return (
                      <div key={item.id ?? index} className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="min-w-0 truncate text-muted">{item.description ?? t('hosA.lineItem', 'Line item')}</span>
                        <span className="shrink-0 tabular-nums text-ink">{value > 0 ? formatCurrency(value) : '—'}</span>
                      </div>
                    );
                  })}
                  <div className="mt-1 flex items-baseline justify-between border-t border-rule pt-2 text-[14px] font-semibold text-ink">
                    <span>{t('hosA.total', 'Total')}</span>
                    <span className="tabular-nums">{formatCurrency(Number(active.totalAmount ?? 0))}</span>
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-[12px] text-muted">{t('hosA.noLineItemsOnThis', 'No line items on this invoice.')}</p>
              )}
            </div>

            <p className="border-t border-rule pt-3 text-[12px] leading-relaxed text-muted">
              {t('hosA.readOnlyThereIsNo', 'Read-only: there is no invoice mutation in the API, so nothing here marks an invoice paid. Print uses the browser; a real PDF needs a server-side document.')}
            </p>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Bar({ label, value, pct, color }: { label: string; value: number; pct: number; color: string }) {
  return (
    <div className="mt-2.5">
      <div className="flex items-baseline justify-between text-[12px]">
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
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}
