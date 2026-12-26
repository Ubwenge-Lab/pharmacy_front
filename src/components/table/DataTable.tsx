'use client';

import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';

/**
 * DataTable — family E's table.
 *
 * Deliberately not a data-grid: no virtualisation, no column resizing, no
 * plugin surface. It owns the things every E screen repeats — sticky header,
 * row selection, sortable columns, empty and loading states, and a row click —
 * and leaves the cells to the page.
 */

export interface Column<T> {
  key: string;
  header: string;
  /** right-align, monospace numbers */
  numeric?: boolean;
  /** width hint, e.g. '88px' */
  width?: string;
  /** Drop this column on mid-width screens (tablet / small laptop) where the table would otherwise scroll sideways. */
  hideMdToXl?: boolean;
  sortValue?: (row: T) => string | number;
  cell: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyBody?: string;
  /** A helpful next step shown under the empty message, e.g. a button. */
  emptyAction?: React.ReactNode;
  selectable?: boolean;
  selected?: Set<string>;
  onSelect?: (next: Set<string>) => void;
  onRowClick?: (row: T) => void;
  activeKey?: string;
  footer?: React.ReactNode;
}

export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyTitle,
  emptyBody,
  emptyAction,
  selectable = false,
  selected,
  onSelect,
  onRowClick,
  activeKey,
  footer,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const emptyTitleText = emptyTitle ?? t('lfDataTable.nothingHereYet', 'Nothing here yet.');
  const emptyBodyText = emptyBody ?? t('lfDataTable.rowsAppearHereOnceThere', 'Rows appear here once there is something to show.');
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const av = column.sortValue!(a);
      const bv = column.sortValue!(b);
      if (av === bv) return 0;
      return (av > bv ? 1 : -1) * sort.dir;
    });
  }, [rows, sort, columns]);

  const selection = selected ?? new Set<string>();
  const allSelected = rows.length > 0 && rows.every((row) => selection.has(rowKey(row)));

  const toggleAll = () => {
    if (!onSelect) return;
    if (allSelected) {
      const next = new Set(selection);
      rows.forEach((row) => next.delete(rowKey(row)));
      onSelect(next);
      return;
    }
    const next = new Set(selection);
    rows.forEach((row) => next.add(rowKey(row)));
    onSelect(next);
  };

  const toggleRow = (id: string) => {
    if (!onSelect) return;
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelect(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="ev-table w-full border-collapse">
          <thead>
            <tr>
              {selectable && (
                <th className="sticky top-0 z-10 w-[34px] bg-canvas px-3 py-2">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label={t('lfDataTable.selectAllRows', 'Select all rows')}
                    className="h-[18px] w-[18px] accent-action"
                  />
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  style={{ width: column.width }}
                  className={`sticky top-0 z-10 bg-canvas px-3 py-2.5 text-[14px] font-semibold uppercase tracking-[0.08em] text-muted ${
                    column.numeric ? 'text-right' : 'text-left'
                  } ${column.hideMdToXl ? 'md:max-xl:hidden' : ''}`}
                >
                  {column.sortValue ? (
                    <button
                      onClick={() =>
                        setSort((prev) =>
                          prev?.key === column.key ? { key: column.key, dir: prev.dir === 1 ? -1 : 1 } : { key: column.key, dir: 1 },
                        )
                      }
                      className="inline-flex min-h-11 items-center uppercase tracking-[0.08em] hover:text-ink md:min-h-0"
                    >
                      {column.header}
                      {sort?.key === column.key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading &&
              [0, 1, 2, 3, 4, 5].map((i) => (
                <tr key={i} data-note>
                  <td colSpan={columns.length + (selectable ? 1 : 0)} className="border-b border-rule px-3 py-2.5">
                    <div aria-hidden className="ev-skel animate-pulse h-6" />
                  </td>
                </tr>
              ))}

            {!loading && sorted.length === 0 && (
              <tr data-note>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-3 py-10 text-center">
                  <span aria-hidden className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-wash">
                    <span className="block h-2 w-2 rounded-full bg-brass" />
                  </span>
                  <p className="font-display text-[18px] leading-tight text-ink">{emptyTitleText}</p>
                  <p className="mx-auto mt-1 max-w-[44ch] text-[14px] leading-relaxed text-muted">{emptyBodyText}</p>
                  {emptyAction && <div className="mt-3 flex justify-center">{emptyAction}</div>}
                </td>
              </tr>
            )}

            {!loading &&
              sorted.map((row) => {
                const id = rowKey(row);
                const active = activeKey === id;
                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick?.(row)}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    className={`transition-colors duration-150 ${onRowClick ? 'cursor-pointer' : ''} ${active ? 'bg-wash' : 'hover:bg-wash/50'}`}
                  >
                    {selectable && (
                      <td data-label="Select" className="border-b border-rule px-3 py-2.5" onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selection.has(id)}
                          onChange={() => toggleRow(id)}
                          aria-label={t('lfDataTable.selectRow', 'Select row')}
                          className="h-[18px] w-[18px] accent-action"
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.header}
                        className={`border-b border-rule px-3 py-2.5 text-[14px] ${
                          column.numeric ? 'text-right tabular-nums' : 'text-left'
                        } ${column.hideMdToXl ? 'md:max-xl:hidden' : ''}`}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {footer && <div className="border-t border-rule px-3 py-2">{footer}</div>}
    </div>
  );
}
