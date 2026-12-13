'use client';

import Link from 'next/link';
import { ArrowRightIcon } from '@heroicons/react/24/outline';

/**
 * The dashboard kit.
 *
 * Five slots, one shape, used by every role's home:
 *   Greeting · Hero · WorkList · DarkCard · SplitCard (+ CheckList).
 *
 * These are deliberately dumb: they take strings and nodes, never fetch, never
 * compute. A dashboard page decides what the numbers mean; this file decides
 * only how a card is laid out, so five screens cannot drift apart.
 */

export function DashShell({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>;
}

export function DashHeader({
  title,
  scope,
  action,
  href,
}: {
  title: string;
  scope?: string;
  action?: string;
  href?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-[20px] tracking-[-0.02em] text-ink">{title}</h1>
      <div className="flex items-center gap-2">
        {scope && <span className="rounded-control border border-rule px-2.5 py-1.5 text-[11px] text-muted">{scope}</span>}
        {action && href && (
          <Link
            href={href}
            className="flex items-center gap-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white"
          >
            {action} <ArrowRightIcon className="h-3 w-3" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

export function Greeting({
  eyebrow,
  title,
  sentence,
  chips = [],
}: {
  eyebrow: string;
  title: React.ReactNode;
  sentence: string;
  chips?: Array<{ text: string; tone?: 'ok' | 'al' | 'wt' }>;
}) {
  return (
    <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">{eyebrow}</p>
      <h2 className="mt-2 font-display text-[29px] leading-[1.15] tracking-[-0.02em] text-ink">{title}</h2>
      <p className="mt-2 max-w-[52ch] text-[12.5px] leading-relaxed text-muted">{sentence}</p>
      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
          {chips.map((chip) => (
            <span
              key={chip.text}
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                chip.tone === 'al'
                  ? 'bg-accent-wash text-accent'
                  : chip.tone === 'wt'
                    ? 'bg-canvas text-muted'
                    : 'bg-wash text-action'
              }`}
            >
              {chip.text}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function Hero({
  label,
  badge,
  value,
  caption,
  metrics,
  series,
}: {
  label: string;
  badge?: string;
  value: string;
  caption: string;
  metrics: Array<{ label: string; value: string }>;
  series?: Array<{ height: number; today?: boolean }>;
}) {
  return (
    <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
      <div className="flex items-start justify-between">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        {badge && <span className="rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">{badge}</span>}
      </div>

      <div className="mt-2 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-display text-[34px] leading-none tracking-[-0.02em] tabular-nums text-ink">{value}</p>
          <p className="mt-1 text-[11px] text-muted">{caption}</p>
        </div>
        {series && series.length > 0 && (
          <div className="flex h-12 flex-1 items-end justify-end gap-1">
            {series.map((point, index) => (
              <i
                key={index}
                className="w-full max-w-[14px] rounded-t-[2px]"
                style={{
                  height: `${Math.max(5, point.height)}%`,
                  background: point.today ? 'var(--color-action)' : '#C3D5CB',
                }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="min-w-0">
            <p className="truncate font-display text-[16px] leading-none tabular-nums text-ink">{metric.value}</p>
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{metric.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export interface WorkRow {
  ref: string;
  title: string;
  sub: string;
  meta: string;
  state?: { text: string; tone: 'ok' | 'al' | 'wt' };
  highlight?: boolean;
}

export function WorkList({
  title,
  meta,
  action,
  href,
  columns,
  rows,
  emptyTitle,
  emptyBody,
  right,
}: {
  title: string;
  meta: string;
  action: string;
  href: string;
  columns: [string, string, string, string];
  rows: WorkRow[];
  emptyTitle: string;
  emptyBody: string;
  right?: boolean;
}) {
  return (
    <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
      <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">{title}</span>
          <span className="text-[11px] text-muted">{meta}</span>
        </div>
        <Link href={href} className="flex items-center gap-1 text-[11.5px] font-semibold text-action">
          {action} <ArrowRightIcon className="h-3 w-3" aria-hidden />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-[13px] font-semibold text-ink">{emptyTitle}</p>
          <p className="mx-auto mt-1 max-w-[42ch] text-[11.5px] leading-relaxed text-muted">{emptyBody}</p>
        </div>
      ) : (
        <table className="w-full">
          <thead>
            <tr>
              <th className="w-[76px] bg-canvas px-4 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
                {columns[0]}
              </th>
              <th className="bg-canvas px-4 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
                {columns[1]}
              </th>
              <th className="w-[76px] bg-canvas px-4 py-2 text-left text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">
                {columns[2]}
              </th>
              <th className={`bg-canvas px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}>
                {columns[3]}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.ref}-${index}`} className={row.highlight ? 'bg-wash/40' : ''}>
                <td className="whitespace-nowrap border-t border-rule px-4 py-2.5 font-display text-[12px] text-muted">
                  {row.ref}
                </td>
                <td className="border-t border-rule px-4 py-2.5">
                  <span className="block text-[12px] font-semibold text-ink">{row.title}</span>
                  <span className="block text-[10.5px] text-muted">{row.sub}</span>
                </td>
                <td className="border-t border-rule px-4 py-2.5 text-[12px] text-muted">{row.meta}</td>
                <td className={`border-t border-rule px-4 py-2.5 ${right ? 'text-right' : ''}`}>
                  {row.state ? (
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        row.state.tone === 'al'
                          ? 'bg-accent-wash text-accent'
                          : row.state.tone === 'wt'
                            ? 'bg-canvas text-muted'
                            : 'bg-wash text-action'
                      }`}
                    >
                      {row.state.text}
                    </span>
                  ) : (
                    <span className="tabular-nums text-[12px] text-ink">{row.meta}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function DarkCard({
  label,
  right,
  title,
  sub,
  cells,
  cta,
  href,
  empty,
}: {
  label: string;
  right: string;
  title: string;
  sub: string;
  cells: Array<{ label: string; value: string }>;
  cta: string;
  href: string;
  empty: string;
}) {
  return (
    <section className="rounded-tile border border-action bg-action p-4 text-white">
      <div className="flex items-center justify-between">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">{label}</p>
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">{right}</p>
      </div>
      {title ? (
        <>
          <p className="mt-2 font-display text-[21px] leading-tight">{title}</p>
          <p className="mt-0.5 text-[11.5px] text-white/75">{sub}</p>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
            {cells.map((cell) => (
              <div key={cell.label} className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/50">{cell.label}</p>
                <p className="mt-0.5 truncate text-[12px] font-semibold tabular-nums">{cell.value}</p>
              </div>
            ))}
          </div>
          <Link href={href} className="mt-3 block rounded-control bg-white px-3 py-2 text-center text-[12px] font-semibold text-action">
            {cta}
          </Link>
        </>
      ) : (
        <p className="mt-3 text-[12.5px] leading-relaxed text-white/80">{empty}</p>
      )}
    </section>
  );
}

export function SplitCard({
  label,
  meta,
  segments,
  legend,
  footnote,
}: {
  label: string;
  meta?: string;
  segments: Array<{ width: number; color: string }>;
  legend: Array<{ label: string; value: string }>;
  footnote?: string;
}) {
  return (
    <section className="rounded-tile border border-rule bg-tile p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        {meta && <p className="text-[10.5px] text-muted">{meta}</p>}
      </div>
      <div className="mt-2.5 flex h-2 overflow-hidden rounded-full">
        {segments.map((segment, index) => (
          <i key={index} style={{ width: `${segment.width}%`, background: segment.color }} />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-3 text-[10.5px] text-muted">
        {legend.map((item) => (
          <span key={item.label}>
            <b className="text-ink tabular-nums">{item.value}</b> {item.label}
          </span>
        ))}
      </div>
      {footnote && <p className="mt-2 text-[10px] leading-snug text-muted">{footnote}</p>}
    </section>
  );
}

export function CheckList({
  label,
  badge,
  rows,
}: {
  label: string;
  badge: string;
  rows: Array<{ label: string; value: string; done?: boolean }>;
}) {
  return (
    <section className="rounded-tile border border-rule bg-tile p-4">
      <div className="flex items-center justify-between">
        <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold text-muted">{badge}</span>
      </div>
      <div className="mt-2.5 flex flex-col gap-1.5 text-[11px]">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-2">
            <span className="text-muted">{row.label}</span>
            <span className={row.done ? 'font-semibold text-action' : 'font-semibold text-accent'}>{row.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DashGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-12 items-start gap-3">{children}</div>;
}

export function RightColumn({ children }: { children: React.ReactNode }) {
  return <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">{children}</div>;
}
