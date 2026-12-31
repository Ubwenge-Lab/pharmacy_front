'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { Button, EmptyState, Panel, PanelHeader, SkeletonRows } from '@/components/ui';

interface LinkedHospital {
  hospitalId: string;
  name: string;
  address?: string | null;
  registeredAt?: string | null;
}

function shortDate(iso?: string | null): string {
  const d = iso ? new Date(iso) : null;
  return d && Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : '';
}

/** Read-only list of hospitals that registered this patient (GET /patient-portal/linked-hospitals). */
export default function LinkedHospitals() {
  const { t } = useTranslation();
  const [items, setItems] = useState<LinkedHospital[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setItems(null);
    try {
      const res = await api.get('/patient-portal/linked-hospitals');
      const d = res.data as unknown;
      const list = Array.isArray(d) ? d : Array.isArray((d as { data?: unknown })?.data) ? (d as { data: unknown[] }).data : [];
      setItems(list as LinkedHospital[]);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <Panel aria-labelledby="linked-hospitals-title">
      <PanelHeader id="linked-hospitals-title" title={t('consent.linked.title')} />
      <div className="p-3">
        <p className="mb-2.5 text-[14px] text-muted">{t('consent.linked.lede')}</p>
        {failed ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-alert">
            <span>{t('consent.linked.error')}</span>
            <Button size="sm" variant="secondary" onClick={() => void load()}>{t('consent.linked.retry')}</Button>
          </div>
        ) : items === null ? (
          <SkeletonRows rows={2} />
        ) : items.length === 0 ? (
          <EmptyState className="py-8" title={t('consent.linked.empty')} description={t('consent.linked.emptyBody')} />
        ) : (
          <ul className="divide-y divide-rule" aria-label={t('consent.linked.count')}>
            {items.map((h) => (
              <li key={h.hospitalId} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-ink">{h.name}</p>
                  {h.address && <p className="truncate text-[12px] text-muted">{h.address}</p>}
                </div>
                {shortDate(h.registeredAt) && (
                  <p className="text-[12px] tabular-nums text-muted">{t('consent.linked.since', { date: shortDate(h.registeredAt) })}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
