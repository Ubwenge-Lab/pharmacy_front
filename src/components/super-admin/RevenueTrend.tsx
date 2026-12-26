'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { Button, Panel, PanelBody, PanelHeader, Skeleton } from '@/components/ui';
import { niceMax, normaliseRevenue, periodRange, type RevenuePoint, type RevenueSeries } from '@/lib/revenueSeries';

const PERIODS = [7, 30, 90] as const;
type Period = (typeof PERIODS)[number];

const HEIGHT = 208;
const PAD = { top: 16, right: 20, bottom: 30, left: 48 };

function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const read = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setWidth(w);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

function Chart({
  points,
  lang,
  name,
  desc,
  titleId,
  descId,
}: {
  points: RevenuePoint[];
  lang: string;
  name: string;
  desc: string;
  titleId: string;
  descId: string;
}) {
  const [ref, width] = useWidth();
  const w = Math.max(width, 240);
  const innerW = w - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...points.map((p) => p.amount)));
  const t0 = dayMs(points[0].date);
  const span = Math.max(dayMs(points[points.length - 1].date) - t0, 1);
  const x = (d: string) => PAD.left + ((dayMs(d) - t0) / span) * innerW;
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.amount).toFixed(1)}`).join(' ');
  const base = PAD.top + innerH;
  const area = `${line} L${x(points[points.length - 1].date).toFixed(1)} ${base} L${x(points[0].date).toFixed(1)} ${base} Z`;
  const last = points[points.length - 1];
  const compact = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 });
  const dayFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const label = (d: string) => dayFmt.format(new Date(dayMs(d)));
  const ticks = [0, max / 2, max];
  const xLabels: Array<{ d: string; anchor: 'start' | 'middle' | 'end' }> = [
    { d: points[0].date, anchor: 'start' },
    ...(points.length > 2 && w > 360
      ? [{ d: points[Math.floor((points.length - 1) / 2)].date, anchor: 'middle' as const }]
      : []),
    { d: last.date, anchor: 'end' },
  ];

  return (
    <div ref={ref} className="w-full">
      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        width={w}
        height={HEIGHT}
        viewBox={`0 0 ${w} ${HEIGHT}`}
        className="block max-w-full"
      >
        <title id={titleId}>{name}</title>
        <desc id={descId}>{desc}</desc>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--color-rule)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--color-muted)">
              {compact.format(v)}
            </text>
          </g>
        ))}
        <path d={area} fill="var(--color-wash)" opacity={0.7} className="ev-chart-area" />
        <path
          d={line}
          fill="none"
          stroke="var(--color-action)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          pathLength={1}
          className="ev-chart-line"
        />
        {points.length <= 31 &&
          points.slice(0, -1).map((p) => (
            <circle key={p.date} cx={x(p.date)} cy={y(p.amount)} r={2.5} fill="var(--color-action)" />
          ))}
        <circle cx={x(last.date)} cy={y(last.amount)} r={6} fill="var(--color-tile)" stroke="var(--color-brass)" strokeWidth={2} className="ev-chart-dot" />
        <circle cx={x(last.date)} cy={y(last.amount)} r={2.5} fill="var(--color-brass)" className="ev-chart-dot" />
        {xLabels.map(({ d, anchor }) => (
          <text key={d} x={anchor === 'start' ? PAD.left : anchor === 'end' ? w - PAD.right : x(d)} y={HEIGHT - 8} textAnchor={anchor} fontSize={12} fill="var(--color-muted)">
            {label(d)}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function RevenueTrend() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language || 'en';
  const uid = useId();
  const [period, setPeriod] = useState<Period>(30);
  const [series, setSeries] = useState<RevenueSeries | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [asTable, setAsTable] = useState(false);
  const seq = useRef(0);

  const load = useCallback(
    async (days: Period) => {
      const mine = ++seq.current;
      setLoading(true);
      setFailed(false);
      try {
        const res = await api.get('/super-admin/revenue', { params: periodRange(days) });
        if (mine === seq.current) setSeries(normaliseRevenue(res.data));
      } catch {
        if (mine === seq.current) {
          setSeries(null);
          setFailed(true);
        }
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    load(period);
  }, [load, period]);

  const points = series?.points ?? [];
  const enough = points.length >= 2;
  const last = points[points.length - 1];
  const dayLong = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fmtDay = (d: string) => dayLong.format(new Date(dayMs(d)));
  const name = t('analytics.revChartName', 'Revenue per day, last {{days}} days', { days: period });
  const desc = enough
    ? t('analytics.revChartDesc', 'Line chart of completed cash payments per day, from {{from}} to {{to}}. Latest day: {{amount}}.', {
        from: fmtDay(points[0].date),
        to: fmtDay(last.date),
        amount: formatCurrency(last.amount),
      })
    : name;

  const periodLabel = (p: Period) => t(`analytics.rev${p}`, `${p} days`);

  return (
    <Panel aria-labelledby={`${uid}-h`}>
      <PanelHeader
        id={`${uid}-h`}
        title={t('analytics.overTime', 'Over time')}
        action={
          <div role="group" aria-label={t('analytics.revPeriod', 'Period')} className="flex gap-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => setPeriod(p)}
                className={`min-h-11 rounded-full px-3 text-[12px] font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${
                  period === p ? 'bg-action text-on-invert' : 'text-muted hover:bg-wash hover:text-ink'
                }`}
              >
                {periodLabel(p)}
              </button>
            ))}
          </div>
        }
      />
      <PanelBody className="pt-3">
        <p className="text-[14px] leading-relaxed text-muted">
          {t('analytics.revDescription', 'Daily revenue from completed cash payments, in RWF.')}
        </p>

        <div className="mt-3" aria-live="polite" aria-busy={loading}>
          {loading ? (
            <div role="status" aria-label={t('analytics.revLoading', 'Loading revenue trend')}>
              <Skeleton className="h-[208px] w-full" />
            </div>
          ) : failed ? (
            <div role="alert">
              <p className="text-[14px] text-alert">{t('analytics.revLoadFailed', 'Could not load the revenue trend.')}</p>
              <div className="mt-2">
                <Button size="sm" variant="secondary" onClick={() => load(period)}>
                  {t('analytics.revRetry', 'Try again')}
                </Button>
              </div>
            </div>
          ) : !enough ? (
            <div className="rounded-tile border border-dashed border-rule px-4 py-8 text-center">
              <p className="font-display text-[17px] text-ink">{t('analytics.revNotEnough', 'Not enough data yet')}</p>
              <p className="mx-auto mt-1 max-w-[44ch] text-[14px] leading-relaxed text-muted">
                {t('analytics.revNotEnoughBody', 'A trend needs at least two days with completed payments in this period.')}
              </p>
            </div>
          ) : (
            <>
              <dl className="mb-2 flex flex-wrap gap-x-6 gap-y-1">
                <div>
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                    {t('analytics.revLatestLabel', 'Latest day')}
                  </dt>
                  <dd className="font-display text-[20px] tabular-nums text-ink">
                    {formatCurrency(last.amount)}
                    <span className="ml-2 font-sans text-[12px] text-muted">{fmtDay(last.date)}</span>
                  </dd>
                </div>
                {series?.total != null && (
                  <div>
                    <dt className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                      {t('analytics.revTotalLabel', 'Period total')}
                    </dt>
                    <dd className="font-display text-[20px] tabular-nums text-ink">
                      {formatCurrency(series.total)}
                      {series.count != null && (
                        <span className="ml-2 font-sans text-[12px] text-muted">
                          {t('analytics.revPayments', '{{count}} payments', { count: series.count })}
                        </span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              {asTable ? (
                <div className="max-h-72 overflow-auto rounded-tile border border-rule">
                  <table className="w-full text-[14px]">
                    <caption className="sr-only">{name}</caption>
                    <thead className="sticky top-0 bg-tile">
                      <tr className="border-b border-rule text-left text-[12px] uppercase tracking-[0.08em] text-muted">
                        <th scope="col" className="px-3 py-2 font-semibold">{t('analytics.revDay', 'Day')}</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">{t('analytics.revAmount', 'Amount')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...points].reverse().map((p) => (
                        <tr key={p.date} className="border-b border-rule last:border-0">
                          <th scope="row" className="px-3 py-1.5 text-left font-normal text-ink">{fmtDay(p.date)}</th>
                          <td className="px-3 py-1.5 text-right tabular-nums text-ink">{formatCurrency(p.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Chart points={points} lang={lang} name={name} desc={desc} titleId={`${uid}-t`} descId={`${uid}-d`} />
              )}

              {series && series.skipped > 0 && (
                <p className="mt-2 text-[12px] text-muted">
                  {t('analytics.revSkipped', '{{count}} days with unreadable amounts are left out.', { count: series.skipped })}
                </p>
              )}
              <div className="mt-2">
                <Button size="sm" variant="quiet" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
                  {asTable ? t('analytics.revShowChart', 'Show as chart') : t('analytics.revShowTable', 'Show as table')}
                </Button>
              </div>
            </>
          )}
        </div>
      </PanelBody>
    </Panel>
  );
}
