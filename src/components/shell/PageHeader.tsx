// src/components/shell/PageHeader.tsx

import type { ReactNode } from 'react';

/**
 * Editorial page header for operational screens.
 *
 * Same construction as the patient record and the dashboards: a quiet eyebrow,
 * a serif title, one plain sentence, then a facts strip on a hairline. It gives
 * every interior page the same opening rhythm without forcing each of them into
 * the same body layout.
 */
export default function PageHeader({
  eyebrow,
  title,
  lede,
  facts,
  actions,
}: {
  eyebrow?: string;
  title: string;
  lede?: ReactNode;
  facts?: Array<{ label: string; value: string }>;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.16em] text-muted">{eyebrow}</p>
          )}
          <h1 className="mt-1 font-display text-[26px] leading-[1.15] tracking-[-0.022em] text-ink">{title}</h1>
          {lede && <p className="mt-1 max-w-[62ch] text-[11.5px] leading-relaxed text-muted">{lede}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {facts && facts.length > 0 && (
        <div
          className="grid gap-3 border-t border-rule pt-2.5"
          style={{ gridTemplateColumns: `repeat(${Math.min(facts.length, 4)}, minmax(0, 1fr))` }}
        >
          {facts.map((fact) => (
            <div key={fact.label} className="min-w-0">
              <p className="text-[8px] font-semibold uppercase tracking-[0.14em] text-muted">{fact.label}</p>
              <p className="mt-0.5 truncate text-[12px] font-semibold tabular-nums text-ink">{fact.value}</p>
            </div>
          ))}
        </div>
      )}
    </header>
  );
}
