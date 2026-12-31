'use client';

import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export type RevenueChartPeriod = 'Daily' | 'Weekly' | 'Monthly';

export interface RevenueDataPoint {
  label: string;
  revenue: number;
  expenses?: number;
}

interface RevenueChartProps {
  data: RevenueDataPoint[];
  title?: string;
  showExpenses?: boolean;
  defaultPeriod?: RevenueChartPeriod;
  onPeriodChange?: (p: RevenueChartPeriod) => void;
  variant?: 'bar' | 'line';
}

const PERIODS: RevenueChartPeriod[] = ['Daily', 'Weekly', 'Monthly'];

function fmtRWF(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}K`;
  return String(v);
}

export default function RevenueChart({
  data,
  title,
  showExpenses = false,
  defaultPeriod = 'Weekly',
  onPeriodChange,
  variant = 'bar',
}: RevenueChartProps) {
  const { t } = useTranslation();
  const titleText = title ?? t('lfRevenueChart.revenueOverview', 'Revenue Overview');
  const [period, setPeriod] = useState<RevenueChartPeriod>(defaultPeriod);

  const handlePeriod = (p: RevenueChartPeriod) => {
    setPeriod(p);
    onPeriodChange?.(p);
  };

  const ChartComponent = variant === 'bar' ? BarChart : LineChart;

  return (
    <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{titleText}</h2>
        <div className="flex items-center bg-canvas rounded-full p-0.5 gap-0.5">
          {PERIODS.map((p) => (
            <button
              key={p}
              onClick={() => handlePeriod(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                period === p
                  ? 'bg-action-press text-white shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t(`lfRevenueChart.period${p}`, p)}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          {variant === 'bar' ? (
            <BarChart data={data} barCategoryGap="35%">
              <CartesianGrid vertical={false} stroke="var(--color-rule)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
                tickFormatter={fmtRWF}
                width={45}
              />
              <Tooltip
                formatter={(v: number | undefined) => [v !== undefined ? `RWF ${v.toLocaleString()}` : '', '']}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
              />
              {showExpenses && <Legend />}
              <Bar dataKey="revenue" fill="var(--color-action)" radius={[4, 4, 0, 0]} name={t('lfRevenueChart.revenue', 'Revenue')} />
              {showExpenses && (
                <Bar dataKey="expenses" fill="#B08A3E" radius={[4, 4, 0, 0]} name={t('lfRevenueChart.expenses', 'Expenses')} />
              )}
            </BarChart>
          ) : (
            <LineChart data={data}>
              <CartesianGrid vertical={false} stroke="var(--color-rule)" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
                tickFormatter={fmtRWF}
                width={45}
              />
              <Tooltip
                formatter={(v: number | undefined) => [v !== undefined ? `RWF ${v.toLocaleString()}` : '', '']}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
              />
              {showExpenses && <Legend />}
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-action)"
                strokeWidth={2.5}
                dot={{ r: 3, fill: 'var(--color-action)' }}
                name={t('lfRevenueChart.revenue', 'Revenue')}
              />
              {showExpenses && (
                <Line
                  type="monotone"
                  dataKey="expenses"
                  stroke="#B08A3E"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#B08A3E' }}
                  name={t('lfRevenueChart.expenses', 'Expenses')}
                />
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
