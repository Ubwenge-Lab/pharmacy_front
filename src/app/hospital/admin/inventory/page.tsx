'use client';

import { useState } from 'react';
import { Hexagon, AlertTriangle, ClipboardList, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Category = 'Drug' | 'Supply' | 'Equipment';
type Stock = 'IN_STOCK' | 'LOW_STOCK';
type Alert = 'SAFE' | 'EXPIRING' | 'EXPIRED' | null;

interface InventoryItem {
  id: string;
  drugId?: string;
  name: string;
  category: Category;
  quantity: number;
  reorder: number;
  expiry: string | null;
  stock: Stock;
  alert: Alert;
  alertLabel?: string;
}

const ITEMS: InventoryItem[] = [
  { id: 'amox-500', name: 'Amoxicillin 500mg', category: 'Drug', quantity: 45, reorder: 100, expiry: '2026-09-12', stock: 'LOW_STOCK', alert: 'SAFE' },
  { id: 'ibu-400', name: 'Ibuprofen 400mg', category: 'Drug', quantity: 210, reorder: 50, expiry: '2027-02-15', stock: 'IN_STOCK', alert: 'SAFE' },
  { id: 'lisinopril-10', name: 'Lisinopril 10mg', category: 'Drug', quantity: 12, reorder: 20, expiry: '2026-06-25', stock: 'LOW_STOCK', alert: 'EXPIRING', alertLabel: 'Expiring (35d)' },
  { id: 'gloves-sterile', name: 'Surgical Sterile Gloves', category: 'Supply', quantity: 850, reorder: 200, expiry: '2029-10-30', stock: 'IN_STOCK', alert: 'SAFE' },
  { id: 'masks-n95', name: 'N95 Respirator Masks', category: 'Supply', quantity: 80, reorder: 150, expiry: '2026-04-10', stock: 'LOW_STOCK', alert: 'EXPIRED' },
  { id: 'ecg-monitor', name: 'ECG Patient Monitor', category: 'Equipment', quantity: 6, reorder: 2, expiry: null, stock: 'IN_STOCK', alert: null },
  { id: 'defib-auto', name: 'Automated Defibrillator', category: 'Equipment', quantity: 1, reorder: 2, expiry: null, stock: 'LOW_STOCK', alert: null },
];



export default function HospitalAdminInventoryPage() {

  const { t } = useTranslation();

  const MODE_CARDS = [
  { id: 'stock',  title: t('hospital.hospitalStock'),  desc: t('hospital.hospitalStockDesc'), icon: Hexagon,  color: 'var(--color-action)' },
  { id: 'alerts',  title: t('hospital.alertsQueue'),  desc: t('hospital.alertsQueueDesc'),  icon: AlertTriangle, color: 'var(--color-accent)' },
  { id: 'procurement', title: t('hospital.procurementLog'), desc: t('hospital.procurementLogDesc'), icon: ClipboardList, color: 'var(--color-action)' },
 ];

const TABS: { key: string; label: string }[] = [
  { key: 'ALL',  label: 'All Items' },
  { key: 'Drug',  label: 'Drugs / Meds' },
  { key: 'Supply',  label: 'Supplies' },
  { key: 'Equipment', label: 'Equipment' },
];


const STOCK_STYLE: Record<Stock, { bg: string; color: string; dot: string; label: string }> = {
  IN_STOCK:  { bg: 'var(--color-wash)', color: 'var(--color-action)', dot: 'var(--color-action)', label: 'In Stock' },
  LOW_STOCK: { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)', dot: 'var(--color-accent)', label: 'Low Stock' },
};

const ALERT_STYLE: Record<Exclude<Alert, null>, { bg: string; color: string; label: string }> = {
  SAFE:  { bg: 'var(--color-wash)', color: '#15803D', label: 'Safe' },
  EXPIRING: { bg: 'var(--color-accent-wash)', color: '#C2410C', label: 'Expiring' },
  EXPIRED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)', label: 'Expired' },
};

  const [activeMode, setActiveMode] = useState('stock');
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<InventoryItem[]>(ITEMS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const handleSaveQty = (item: InventoryItem) => {
  setSaving(true);
  setItems(prev => prev.map(i =>
  i.id === item.id
  ? { ...i, quantity: editQty, stock: editQty <= i.reorder ? 'LOW_STOCK' : 'IN_STOCK' }
  : i
  ));
  setEditingId(null);
  setSaving(false);
  };

  const modeFiltered = activeMode === 'alerts'
  ? items.filter(i => i.alert !== null)
  : items;

  const filtered = modeFiltered.filter(i => {
  if (tab !== 'ALL' && i.category !== tab) return false;
  if (search.trim() && !i.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
  return true;
  });

  return (
  <div className="space-y-6">
  {/* Hero */}
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="font-display text-[24px] tracking-[-0.02em]" style={{ color: 'var(--color-action-press)' }}>{t('hospital.inventoryControl')}</h1>
  <p className="mt-1 text-sm font-medium" style={{ color: 'var(--color-action)' }}>{t('hospital.inventoryControlDesc')}</p>
  </div>

  {/* Mode cards */}
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
  {MODE_CARDS.map(card => {
  const Icon = card.icon;
  const active = activeMode === card.id;
  return (
  <button
  key={card.id}
  onClick={() => setActiveMode(card.id)}
  className="bg-tile rounded-tile border p-6 flex flex-col items-center text-center transition-all hover:shadow-sm"
  style={{ borderColor: active ? card.color : '#F1F5F9', boxShadow: active ? `0 0 0 1px ${card.color}` : undefined }}
  >
  <Icon className="w-8 h-8 mb-3" style={{ color: card.color }} strokeWidth={1.6} />
  <h3 className="text-sm font-bold text-ink">{card.title}</h3>
  <p className="text-xs text-muted mt-1 leading-relaxed max-w-[220px]">{card.desc}</p>
  </button>
  );
  })}
  </div>

  {activeMode === 'procurement' && (
  <div className="flex items-center justify-center py-16 text-sm text-muted bg-tile rounded-tile border border-rule shadow-sm">
  {t('hospital.procurementNotAvailable')}
  </div>
  )}

  {/* Tabs + search */}
  {activeMode !== 'procurement' && (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
  <div className="flex flex-wrap items-center gap-2">
  {TABS.map(tb => (
  <button
  key={tb.key}
  onClick={() => setTab(tb.key)}
  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
  tab === tb.key ? 'bg-wash text-white' : 'bg-tile border border-rule text-muted hover:border-rule-strong'
  }`}
  >
  {tb.key === 'ALL' ? t('hospital.allItemsTab') : tb.key === 'Drug' ? t('hospital.drugsMedsTab') : tb.key === 'Supply' ? t('hospital.suppliesTab') : t('hospital.equipmentTab')}
  </button>
  ))}
  </div>
  <div className="relative w-full sm:w-72">
  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
  <input
  type="text"
  value={search}
  onChange={e => setSearch(e.target.value)}
  placeholder={t('hospital.searchPlaceholder')}
  className="w-full pl-9 pr-4 py-2 text-sm border border-rule rounded-control bg-tile focus:outline-none focus:ring-2 focus:ring-action/30"
  />
  </div>
  </div>
  )}

  {/* Table */}
  {activeMode !== 'procurement' && <div className="bg-tile rounded-tile border border-rule shadow-sm overflow-hidden">
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse min-w-[880px]">
  <thead>
  <tr className="border-b border-rule text-[11px] font-bold text-muted uppercase tracking-wider">
  <th className="px-6 py-4">{t('hospital.itemName')}</th>
  <th className="px-6 py-4">{t('hospital.category')}</th>
  <th className="px-6 py-4">{t('hospital.availableQuantity')}</th>
  <th className="px-6 py-4">{t('hospital.minReorderLimit')}</th>
  <th className="px-6 py-4">{t('hospital.expiryDate')}</th>
  <th className="px-6 py-4">{t('hospital.statusAlerts')}</th>
  <th className="px-6 py-4 text-right">{t('hospital.quickActions')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm">
  {filtered.length === 0 ? (
  <tr><td colSpan={7} className="px-6 py-12 text-center text-muted font-medium">{t('hospital.noItemsFound')}</td></tr>
  ) : filtered.map(item => {
  const stock = STOCK_STYLE[item.stock];
  const alert = item.alert ? ALERT_STYLE[item.alert] : null;
  return (
  <tr key={item.id} className="hover:bg-canvas/70 transition-colors">
  <td className="px-6 py-4 font-bold text-ink">{item.name}</td>
  <td className="px-6 py-4 text-muted">{item.category === 'Drug' ? t('hospital.drugCategory') : item.category === 'Supply' ? t('hospital.supplyCategory') : item.category === 'Equipment' ? t('hospital.equipmentCategory') : item.category}</td>
  <td className="px-6 py-4 font-semibold text-ink">{item.quantity} {t('hospital.units')}</td>
  <td className="px-6 py-4 text-muted">{item.reorder} {t('hospital.units')}</td>
  <td className="px-6 py-4 text-muted">{item.expiry ?? '—'}</td>
  <td className="px-6 py-4">
  <div className="flex flex-wrap items-center gap-1.5">
  <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider" style={{ background: stock.bg, color: stock.color }}>
  <span className="h-1.5 w-1.5 rounded-full" style={{ background: stock.dot }} />
  {item.stock === 'IN_STOCK' ? t('hospital.inStockLabel') : t('hospital.lowStockLabel')}
  </span>
  {alert && (
  <span className="inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider" style={{ background: alert.bg, color: alert.color }}>
  {item.alertLabel ?? (item.alert === 'SAFE' ? t('hospital.safeLabel') : item.alert === 'EXPIRING' ? t('hospital.expiringLabel') : t('hospital.expiredLabel'))}
  </span>
  )}
  </div>
  </td>
  <td className="px-6 py-4 text-right">
  {editingId === item.id ? (
  <div className="flex items-center gap-1.5 justify-end">
  <input
  type="number"
  min={0}
  value={editQty}
  onChange={e => setEditQty(Number(e.target.value))}
  className="w-20 px-2 py-1 text-xs border border-rule rounded-control focus:outline-none focus:ring-1 focus:ring-action/30"
  />
  <button
  onClick={() => handleSaveQty(item)}
  disabled={saving}
  className="px-2 py-1 text-xs font-semibold text-white bg-wash rounded-control hover:bg-wash disabled:opacity-50"
  >
  {saving ? '…' : t('hospital.saveLabel')}
  </button>
  <button
  onClick={() => setEditingId(null)}
  className="px-2 py-1 text-xs font-semibold text-muted border border-rule rounded-control hover:bg-canvas"
  >
  ✕
  </button>
  </div>
  ) : (
  <button
  onClick={() => { setEditingId(item.id ?? null); setEditQty(item.quantity); }}
  className="px-3 py-2 text-xs font-semibold text-ink border border-rule rounded-control hover:bg-canvas transition-colors whitespace-nowrap"
  >
  {t('hospital.requestStockLabel')}
  </button>
  )}
  </td>
  </tr>
  );
  })}
  </tbody>
  </table>
  </div>
  </div>}
  </div>
  );
}

