// frontend/src/app/patient/medications/page.tsx

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useCart } from '@/context/CartContext';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { MagnifyingGlassIcon, ShoppingCartIcon } from '@heroicons/react/24/outline';
import { formatCurrency } from '@/lib/currency';
import MedicineSearchBox from '@/components/patient/MedicineSearchBox';
import { rememberSearch } from '@/lib/recentMedicineSearches';
import { PageHeading } from '@/components/patient/PatientShell';
import { Button, EmptyState, Input, Panel, Tag } from '@/components/ui';

/**
 * Medicine search.
 *
 * Corrections beyond the paint:
 *
 *  1. Adding one item sent the patient straight to the cart, so adding a second
 *     medicine meant navigating back and searching again. It now stays on the
 *     results and confirms with a toast.
 *  2. `med.pharmacy.name` was read without a guard - a result without the relation
 *     would throw and blank the list.
 *  3. The search box's aria-label was an English sentence passed as a translation
 *     key, so screen readers got whatever the key fallback produced.
 */

interface SearchResult {
  id: string;
  name: string;
  category?: string;
  price: number;
  quantity?: number;
  requiresPrescription?: boolean;
  imageUrl?: string;
  pharmacyId?: string;
  branchId?: string;
  pharmacy?: { id?: string; name?: string };
  branch?: { id?: string };
}

export default function SearchMedications() {
  const { t } = useTranslation();
  const router = useRouter();
  const { addToCart } = useCart();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const runSearch = async (term: string) => {
    const q = term.trim();
    if (!q) return;
    rememberSearch(q);

    setLoading(true);
    setSearched(true);
    try {
      const res = await api.get(`/medications/search?query=${encodeURIComponent(q)}`);
      const body = res.data?.data ?? res.data;
      setResults(Array.isArray(body) ? body : []);
    } catch {
      toast.error(t('errors.searchFailed', 'Search failed. Try again.'));
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (med: SearchResult) => {
    addToCart({
      medicationId: med.id,
      name: med.name,
      price: med.price,
      quantity: 1,
      pharmacyId: med.pharmacyId || med.pharmacy?.id || '',
      branchId: med.branchId || med.branch?.id || '',
      pharmacyName: med.pharmacy?.name || '',
      requiresPrescription: Boolean(med.requiresPrescription),
      imageUrl: med.imageUrl,
    });
    toast.success(`${med.name} ${t('cart.added', 'added to cart')}`);
  };

  return (
    <div className="space-y-3">
      <PageHeading
        title={t('medications.title', 'Medicines')}
        lede={t('medications.subtitle', 'Search every pharmacy on E-Vuze at once.')}
      />

      <Panel className="p-2.5">
        <form onSubmit={handleSearch} className="flex gap-2">
          <MedicineSearchBox
            id="searchMedications"
            className="flex-1"
            value={query}
            onChange={setQuery}
            onSelect={(text) => void runSearch(text)}
            ariaLabel={t('medications.searchLabel', 'Search medicines')}
            placeholder={t('medications.searchShort', 'Medicine name')}
          />
          <Button type="submit" loading={loading} className="shrink-0">
            {loading ? t('medications.searching', 'Searching') : t('common.search', 'Search')}
          </Button>
        </form>
      </Panel>

      {loading && (
        <div className="flex justify-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {!loading && searched && (
        <>
          <p className="text-[11px] text-muted">
            {t('medications.found', 'Found')} <span className="font-semibold text-ink">{results.length}</span>{' '}
            {results.length === 1 ? t('medications.medication', 'medicine') : t('medications.medications', 'medicines')}
          </p>

          {results.length === 0 ? (
            <Panel>
              <EmptyState
                icon={<MagnifyingGlassIcon className="h-7 w-7" aria-hidden />}
                title={t('medications.noMedications', 'No medicine matches that')}
                description={t('medications.noMedicationsHint', 'Try a shorter name, or the chemical name.')}
              />
            </Panel>
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
              {results.map((med) => {
                const out = (med.quantity ?? 0) <= 0;
                return (
                  <li key={med.id}>
                    <Panel className="flex h-full flex-col p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold leading-snug text-ink">{med.name}</p>
                          <p className="mt-0.5 text-[10.5px] text-muted">
                            {[med.category, med.pharmacy?.name].filter(Boolean).join(' · ') ||
                              'no pharmacy recorded'}
                          </p>
                        </div>
                        <Tag tone={out ? 'alert' : 'positive'}>{out ? 'out' : 'in stock'}</Tag>
                      </div>

                      {med.requiresPrescription && (
                        <p className="mt-1.5 inline-block w-fit rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">
                          {t('medications.prescriptionRequired', 'Prescription required')}
                        </p>
                      )}

                      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                        <p className="text-[15px] font-semibold tabular-nums text-ink">
                          {formatCurrency(Number(med.price ?? 0))}
                          <span className="ml-1 text-[10px] font-normal text-muted">
                            {out ? 'unavailable' : `${med.quantity} left`}
                          </span>
                        </p>
                        <Button size="sm" disabled={out} onClick={() => handleAddToCart(med)}>
                          <ShoppingCartIcon className="h-3.5 w-3.5" aria-hidden />
                          {out ? t('medications.outOfStock', 'Out') : t('medications.addToCart', 'Add')}
                        </Button>
                      </div>
                    </Panel>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {!searched && !loading && (
        <Panel>
          <EmptyState
            icon={<ShoppingCartIcon className="h-7 w-7" aria-hidden />}
            title={t('search.enterMedicationName', 'Search for a medicine')}
            description={t('medications.searchHint', 'Results show which pharmacy has it and at what price.')}
          />
        </Panel>
      )}
    </div>
  );
}
