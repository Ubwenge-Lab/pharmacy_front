'use client';

import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { Button } from './Button';

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  if (total === 0) return null;

  return (
    <nav
      aria-label={t('lfPagination.pagination', 'Pagination')}
      className="flex items-center justify-between gap-3 border-t border-rule px-3 py-2"
    >
      <p className="text-[14px] tabular-nums text-muted">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          {t('lfPagination.previous', 'Previous')}
        </Button>
        <span className="text-[14px] tabular-nums text-muted">
          {page} / {pages}
        </span>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          {t('lfPagination.next', 'Next')}
        </Button>
      </div>
    </nav>
  );
}
