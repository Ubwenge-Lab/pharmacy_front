'use client';

import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { cn } from '@/components/ui';

/**
 * The two shapes every owner screen needs, in one file so they keep the same
 * proportions: a KPI block that treats one figure as the point of the tile, and
 * two charts that only ever draw a real series.
 *
 * Charts are hand-drawn SVG rather than a chart library because the job is
 * deliberately small - 30 points and 4 bars - and a library brings its own
 * typography, tooltips and colours that then have to be fought back onto the
 * tokens. Where a series is flat or empty, these say so instead of rendering
 * a decorative line.
 */

export type KpiTone = 'default' | 'lead' | 'alert';

export interface KpiProps {
  label: string;
  value: string;
  /** one line of absolute context, never a made-up trend arrow */
  context?: string;
  tone?: KpiTone;
  className?: string;
}

export function Kpi({ label, value, context, tone = 'default', className }: KpiProps) {
  return (
    <div
      className={cn(
        'rounded-tile border p-3',
        tone === 'lead' ? 'border-action-press bg-action-press text-on-invert' : 'border-rule bg-tile',
        tone === 'alert' && 'border-alert/40 bg-tile',
        className,
      )}
    >
      <p
        className={cn(
          'text-[12px] font-semibold uppercase tracking-[0.14em]',
          tone === 'lead' ? 'text-on-invert/75' : 'text-muted',
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          'font-display mt-1.5 leading-none tracking-[-0.02em] tabular-nums',
          tone === 'lead' ? 'text-[30px] text-on-invert' : 'text-[24px]',
          tone === 'default' && 'text-ink',
          tone === 'alert' && 'text-alert',
        )}
      >
        {value}
      </p>
      {context && (
        <p
          className={cn(
            'mt-1.5 text-[12px] leading-snug',
            tone === 'lead' ? 'text-on-invert/75' : 'text-muted',
          )}
        >
          {context}
        </p>
      )}
    </div>
  );
}

export interface SeriesPoint {
  label: string;
  value: number;
}

/**
 * 30-day revenue. When every value is zero there is no line to draw — the chart
 * states that in a sentence instead of rendering a flat rule that looks like data.
 */
export function Sparkline({
  data,
  height = 76,
  className,
}: {
  data: SeriesPoint[];
  height?: number;
  className?: string;
}) {
  const { t } = useTranslation();
  const points = React.useMemo(() => data.filter((d) => Number.isFinite(d.value)), [data]);
  const peak = Math.max(...points.map((d) => d.value), 0);
  const hasSignal = peak > 0 && points.length > 1;

  if (!hasSignal) {
    return (
      <div
        className={cn('flex items-center rounded-control border border-dashed border-rule px-3', className)}
        style={{ height }}
      >
        <p className="text-[12px] leading-snug text-muted">
          {points.length === 0
            ? t('lfKpi.noRevenueRecordedForThis', 'No revenue recorded for this period.')
            : t('lfKpi.everyDayInThisPeriod', 'Every day in this period recorded no revenue.')}
        </p>
      </div>
    );
  }

  const w = 320;
  const h = height;
  const pad = 4;
  const stepX = (w - pad * 2) / (points.length - 1);
  const y = (v: number) => h - pad - (v / peak) * (h - pad * 2);
  const line = points.map((d, i) => `${i === 0 ? 'M' : 'L'}${(pad + i * stepX).toFixed(2)},${y(d.value).toFixed(2)}`).join(' ');
  const area = `${line} L${w - pad},${h - pad} L${pad},${h - pad} Z`;
  const lastIdx = points.length - 1;
  const bestIdx = points.findIndex((d) => d.value === peak);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={cn('w-full', className)}
      style={{ height }}
      role="img"
      aria-label={`Revenue over ${points.length} days, peak ${peak.toLocaleString()} RWF on ${points[bestIdx]?.label}`}
    >
      <path d={area} fill="var(--color-wash)" />
      <path d={line} fill="none" stroke="var(--color-action)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle cx={w - pad} cy={y(points[lastIdx].value)} r="2.5" fill="var(--color-action)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Four weekly bars. Hidden entirely when there is nothing to compare. */
export function BarSeries({
  data,
  className,
}: {
  data: SeriesPoint[];
  className?: string;
}) {
  const { t } = useTranslation();
  const peak = Math.max(...data.map((d) => d.value), 0);
  if (peak <= 0) {
    return (
      <p className={cn('text-[12px] leading-snug text-muted', className)}>
        {t('lfKpi.noWeeklyTotalsYetThe', 'No weekly totals yet. The comparison appears once this branch records orders.')}
      </p>
    );
  }

  return (
    <div className={cn('flex items-end gap-2', className)}>
      {data.map((d) => {
        const pct = Math.max((d.value / peak) * 100, 2);
        return (
          <div key={d.label} className="flex min-w-0 flex-1 flex-col items-stretch gap-1.5">
            <div className="flex h-[62px] items-end">
              <div
                className="w-full rounded-t-[3px] bg-action"
                style={{ height: `${pct}%` }}
                title={`${d.label}: ${d.value.toLocaleString()} RWF`}
              />
            </div>
            <span className="truncate text-center text-[12px] uppercase tracking-[0.06em] text-muted">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
