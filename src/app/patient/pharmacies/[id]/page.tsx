// frontend/src/app/patient/pharmacies/[id]/page.tsx

'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { useCart } from '@/context/CartContext';
import { ArrowLeftIcon, BeakerIcon, MapPinIcon, PhoneIcon, ShoppingCartIcon } from '@heroicons/react/24/outline';
import { Medication, Pharmacy, Branch } from '@/types';
import { formatCurrency } from '@/lib/currency';
import { Button, EmptyState, Input, Panel, Tag } from '@/components/ui';
import toast from 'react-hot-toast';

/**
 * One pharmacy, and what it can dispense.
 *
 * Corrections beyond the paint:
 *
 *  1. The filter called `med.category.toLowerCase()` unguarded. A medication with
 *     no category threw inside the render and blanked the whole list, which looked
 *     like "this pharmacy stocks nothing".
 *  2. The page added its own padding and max-width inside a layout that already
 *     sets both, so it sat inset from every other screen.
 *  3. The price used `toLocaleString()` plus a hand-written "RWF"; it now uses the
 *     shared formatter like every other amount.
 */

type MedRow = Omit<Medication, 'category'> & { category?: string };

export default function PharmacyDetailsPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();
  const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
  const [branchId, setBranchId] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pharmacyRes, branchesRes] = await Promise.all([
          api.get<Pharmacy>(`/pharmacies/${params.id}`),
          api.get<Branch[]>(`/branches/pharmacy/${params.id}`).catch(() => ({ data: [] })),
        ]);
        if (cancelled) return;

        const p = (pharmacyRes.data as unknown as { data?: Pharmacy })?.data ?? pharmacyRes.data;
        setPharmacy(p);

        const raw = (branchesRes.data as unknown as { data?: Branch[] })?.data ?? branchesRes.data;
        const branches = Array.isArray(raw) ? raw : [];
        const approved = branches.find((b) => b.branchStatus === 'APPROVED') ?? branches[0];
        if (approved) setBranchId(approved.id);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  const handleAddToCart = (medication: MedRow) => {
    const resolvedPharmacyId = medication.pharmacyId || pharmacy?.pharmacyId || pharmacy?.id || '';
    const resolvedBranchId =
      pharmacy?.pharmacyId ? pharmacy.id : medication.branchId || medication.branch?.id || branchId;

    addToCart({
      medicationId: medication.id,
      name: medication.name,
      price: medication.price,
      quantity: 1,
      pharmacyId: resolvedPharmacyId,
      pharmacyName: pharmacy?.name || '',
      branchId: resolvedBranchId,
      requiresPrescription: Boolean(medication.requiresPrescription),
      imageUrl: medication.imageUrl,
    });
    toast.success(`${medication.name} ${t('cart.added', 'added to cart')}`);
  };

  const meds = (pharmacy?.medications ?? []) as MedRow[];

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(meds.map((m) => m.category).filter(Boolean) as string[]))],
    [meds],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return meds.filter((m) => {
      const name = (m.name ?? '').toLowerCase();
      const cat = (m.category ?? '').toLowerCase();
      const matchesSearch = !q || name.includes(q) || cat.includes(q);
      const matchesCategory = category === 'ALL' || m.category === category;
      return matchesSearch && matchesCategory && (m.quantity ?? 0) > 0;
    });
  }, [meds, query, category]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  if (failed || !pharmacy) {
    return (
      <div className="space-y-2.5">
        <button
          onClick={() => router.push('/patient/pharmacies')}
          className="flex items-center gap-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
          {t('pharmacies.allPharmacies', 'All pharmacies')}
        </button>
        <Panel>
          <EmptyState
            title={t('pharmacies.notFound', 'This pharmacy is not available')}
            description={t('pharmacies.notFoundHint', 'It may have been removed, or the link is out of date.')}
            action={
              <Button variant="secondary" onClick={() => router.push('/patient/pharmacies')}>
                {t('pharmacies.allPharmacies', 'All pharmacies')}
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push('/patient/pharmacies')}
        className="flex items-center gap-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
        {t('pharmacies.allPharmacies', 'All pharmacies')}
      </button>

      <div>
        <h1 className="font-display text-[20px] leading-tight tracking-[-0.02em] text-ink">{pharmacy.name}</h1>
        <div className="mt-1 flex flex-col gap-1 text-[11.5px] text-muted">
          {pharmacy.address && (
            <p className="flex items-start gap-1.5">
              <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{pharmacy.address}</span>
            </p>
          )}
          {pharmacy.phone && (
            <a href={`tel:${pharmacy.phone}`} className="flex items-center gap-1.5 text-action underline-offset-2 hover:underline">
              <PhoneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{pharmacy.phone}</span>
            </a>
          )}
        </div>
      </div>

      <div className="relative">
        <BeakerIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('pharmacies.searchMedicationsPlaceholder', 'Search this pharmacy')}
          aria-label={t('pharmacies.searchMedicationsPlaceholder', 'Search this pharmacy')}
          className="pl-8"
        />
      </div>

      {categories.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={
                'shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition-colors ' +
                (category === c
                  ? 'border-action bg-wash font-semibold text-action'
                  : 'border-rule bg-tile text-muted hover:border-muted')
              }
            >
              {c === 'ALL' ? t('common.all', 'All') : c}
            </button>
          ))}
        </div>
      )}

      <p className="text-[11px] text-muted">
        <span className="font-semibold text-ink">{visible.length}</span>{' '}
        {visible.length === 1
          ? t('medications.medication', 'medicine')
          : t('medications.medications', 'medicines')}{' '}
        {t('pharmacies.inStockHere', 'in stock here')}
      </p>

      {visible.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<BeakerIcon className="h-7 w-7" aria-hidden />}
            title={
              query || category !== 'ALL'
                ? t('pharmacies.noMedicationsMatch', 'Nothing matches')
                : t('pharmacies.emptyStock', 'Nothing in stock right now')
            }
            description={
              query || category !== 'ALL'
                ? t('pharmacies.noMatchHint', 'Try another name, or clear the category.')
                : t('pharmacies.emptyStockHint', 'This pharmacy has no medications available at the moment.')
            }
          />
        </Panel>
      ) : (
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((medication) => (
            <li key={medication.id}>
              <Panel className="flex h-full flex-col overflow-hidden">
                {/* Seeded medications have no photo. Reserving 144px for a picture
                    that does not exist turned a 20-item list into mostly blank cards. */}
                {medication.imageUrl && (
                  <div className="relative h-36 bg-canvas">
                    <Image unoptimized src={medication.imageUrl} alt={medication.name} fill className="object-cover" />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-semibold leading-snug text-ink">{medication.name}</p>
                    {medication.category && <Tag>{medication.category}</Tag>}
                  </div>

                  {medication.description && (
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                      {medication.description}
                    </p>
                  )}

                  {medication.requiresPrescription && (
                    <p className="mt-1.5 inline-block w-fit rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">
                      {t('medications.prescriptionRequired', 'Prescription required')}
                    </p>
                  )}

                  <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
                    <p className="text-[14px] font-semibold tabular-nums text-ink">
                      {formatCurrency(Number(medication.price ?? 0))}
                      <span className="ml-1 text-[10px] font-normal text-muted">
                        {medication.quantity} {t('pharmacy.units', 'left')}
                      </span>
                    </p>
                    <Button size="sm" onClick={() => handleAddToCart(medication)}>
                      <ShoppingCartIcon className="h-3.5 w-3.5" aria-hidden />
                      {t('medications.addToCart', 'Add')}
                    </Button>
                  </div>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
