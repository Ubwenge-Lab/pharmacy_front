// src/app/patient/find/page.tsx
'use client';

import { useTranslation } from 'react-i18next';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fetchDeliveryQuote, type DeliveryQuote } from '@/lib/availabilityApi';
import MedicineSearchBox from '@/components/patient/MedicineSearchBox';
import { rememberSearch } from '@/lib/recentMedicineSearches';
import { PageHeading } from '@/components/patient/PatientShell';
import { Button, EmptyState, Input, Panel } from '@/components/ui';
import { PopularSearches, ResultsSkeleton } from '@/components/find/FindBits';
import { MagnifyingGlassIcon, MapPinIcon, TruckIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';

/**
 * Find medicine — the patient's actual question.
 *
 * "Which pharmacy near me has this, how far, how much, can it come to me?"
 * Answers come from GET /availability, which joins stock to geography. The
 * location is only sent after an explicit tap, with the search request, and is
 * never stored server-side.
 *
 * Ordering here is deliberately plain: a single line item, cash on pickup or
 * delivery. Prepaid online payment is not offered here, so this screen
 * does not pretend to offer it.
 */

interface AvailabilityRow {
  medicationId: string;
  name: string;
  chemicalName?: string | null;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
  pharmacyId: string | null;
  pharmacyName: string;
  branchId: string;
  branchName: string;
  address: string;
  phone?: string | null;
  distanceKm: number;
  deliveryEligible: boolean;
}

const KIGALI_CENTRE: [number, number] = [-1.9441, 30.0619];

export default function FindMedicinePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<AvailabilityRow[]>([]);
  const [nearest, setNearest] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [origin, setOrigin] = useState<{ lat: number; lng: number; label: string }>({
    lat: KIGALI_CENTRE[0],
    lng: KIGALI_CENTRE[1],
    label: t('ptFind.kigaliCentre', 'Kigali centre'),
  });
  const [locating, setLocating] = useState(false);

  const [selected, setSelected] = useState<AvailabilityRow | null>(null);
  const [mode, setMode] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [address, setAddress] = useState('');
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [placing, setPlacing] = useState(false);

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error(t('ptFind.thisBrowserCannotShareA', 'This browser cannot share a location. Showing Kigali centre instead.'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setOrigin({ lat, lng, label: t('ptFind.yourCurrentLocation', 'your current location') });
        // The position stays in this component's memory and is sent only with
        // the search request. It is never written to the server.
        setLocating(false);
        if (query.trim().length >= 2) void search(query.trim(), lat, lng);
      },
      () => {
        setLocating(false);
        toast.error(t('ptFind.locationDeclinedShowingResultsAround', 'Location declined. Showing results around Kigali centre.'));
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const search = useCallback(async (term: string, lat = origin.lat, lng = origin.lng) => {
    rememberSearch(term);
    setLoading(true);
    setSearched(true);
    try {
      const res = await api.get(
        `/availability?q=${encodeURIComponent(term)}&lat=${lat}&lng=${lng}&radius=15`,
      );
      setRows(res.data.results ?? []);
      setNearest(res.data.nearestOutsideRadius ?? []);
    } catch {
      toast.error(t('ptFind.searchFailedTryAgain', 'Search failed. Try again.'));
      setRows([]);
      setNearest([]);
    } finally {
      setLoading(false);
    }
  }, [origin.lat, origin.lng]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2) {
      toast.error(t('ptFind.typeAtLeastTwoLetters', 'Type at least two letters of the medicine name.'));
      return;
    }
    void search(term);
  };

  const choose = async (row: AvailabilityRow, nextMode: 'PICKUP' | 'DELIVERY') => {
    setSelected(row);
    setMode(nextMode);
    setQuote(null);
    if (nextMode === 'DELIVERY') {
      try {
        setQuote(await fetchDeliveryQuote({ branchId: row.branchId, lat: origin.lat, lng: origin.lng }));
      } catch {
        setQuote({ deliverable: false, reason: t('ptFind.couldNotQuoteDeliveryFor', 'Could not quote delivery for this branch.') });
      }
    }
  };

  const placeOrder = async () => {
    if (!selected) return;
    if (mode === 'DELIVERY' && !address.trim()) {
      toast.error(t('ptFind.addADeliveryAddress', 'Add a delivery address.'));
      return;
    }
    setPlacing(true);
    try {
      await api.post('/orders', {
        pharmacyId: selected.pharmacyId,
        branchId: selected.branchId,
        type: mode,
        items: [{ medicationId: selected.medicationId, quantity: 1 }],
        paymentMethod: 'CASH',
        ...(mode === 'DELIVERY' ? { deliveryAddress: address.trim() } : {}),
      });
      toast.success(
        mode === 'DELIVERY'
          ? t('ptFind.placedDelivery', 'Order placed. Pay the courier on arrival.')
          : t('ptFind.placedPickup', 'Order placed. Pay at the counter when you collect.'),
      );
      router.push('/patient/orders');
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? 'The order could not be placed.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="space-y-3">
      <PageHeading
        eyebrow={t('ptFind.patientCare', 'Patient - Care')}
        title={t('ptFind.findYourMedicine', 'Find your medicine')}
        lede={t('ptFind.seeWhichPharmacyNearYou', 'See which pharmacy near you has it in stock, what it costs, and whether it can come to you.')}
        facts={[
          { label: t('ptFind.searchingAround', 'Searching around'), value: origin.label },
          { label: t('ptFind.location', 'Location'), value: t('ptFind.notSaved', 'Not saved') },
          { label: t('ptFind.branchesInStock', 'Branches in stock'), value: searched && !loading ? String(rows.length) : '-' },
        ]}
      />

      <Panel className="p-3">
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <MedicineSearchBox
            className="min-w-[160px] flex-1"
            value={query}
            onChange={setQuery}
            onSelect={(text) => void search(text)}
            placeholder={t('ptFind.amoxicillinMetforminInsulin', 'Amoxicillin, metformin, insulin…')}
            ariaLabel="Medicine name"
          />
          <Button type="submit" className="min-w-[7.5rem] shrink-0" disabled={loading}>
            {loading ? t('ptFind.searching', 'Searching…') : t('ptFind.search', 'Search')}
          </Button>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-rule pt-2.5 text-[12px] text-muted">
          <MapPinIcon className="h-3.5 w-3.5 text-action" aria-hidden />
          <span>
            {t('ptFind.showingAround', 'Showing around')} <b className="text-ink">{origin.label}</b>
            {' · '}{t('ptFind.locationNote', 'Your location is used for this search only and is not saved.')}
          </span>
          <button type="button" onClick={useMyLocation} disabled={locating} className="ml-auto font-semibold text-action underline-offset-2 hover:underline">
            {locating ? 'Locating…' : t('ptFind.useMyLocation', 'Use my location')}
          </button>
        </div>
      </Panel>

      {loading && <ResultsSkeleton />}

      {!searched && !loading && (
        <PopularSearches
          onPick={(term) => {
            setQuery(term);
            void search(term);
          }}
        />
      )}

      {searched && !loading && rows.length === 0 && nearest.length === 0 && (
        <EmptyState
          title={t('ptFind.nothingInStockWithin15', 'Nothing in stock within 15 km.')}
          description={t('ptFind.noApprovedBranchCurrentlyLists', 'No approved branch currently lists this medicine. Try another spelling, the generic name, or use your location.')}
          action={
            <Button variant="secondary" onClick={useMyLocation} disabled={locating}>
              {locating ? 'Locating…' : t('ptFind.useMyLocation', 'Use my location')}
            </Button>
          }
          className="rounded-tile border border-rule bg-tile py-8"
        />
      )}

      {searched && !loading && rows.length === 0 && nearest.length > 0 && (
        <Panel className="p-4">
          <p className="text-[14px] font-semibold text-ink">{t('ptFind.nothingInStockWithin15', 'Nothing in stock within 15 km.')}</p>
          {nearest.length > 0 ? (
            <>
              <p className="mt-1 text-[12px] text-muted">{t('ptFind.theNearestBranchesWithStock', 'The nearest branches with stock are further out:')}</p>
              <div className="mt-2 flex flex-col gap-1.5">
                {nearest.map((row) => (
                  <div key={`${row.branchId}-${row.medicationId}`} className="flex items-baseline justify-between gap-2 border-t border-rule pt-1.5 text-[12px]">
                    <span className="text-ink">{row.pharmacyName} · {row.branchName}</span>
                    <span className="text-muted">{row.distanceKm} km · {row.price.toLocaleString()} RWF</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-[12px] text-muted">{t('ptFind.noApprovedBranchCurrentlyLists2', 'No approved branch currently lists this medicine.')}</p>
          )}
        </Panel>
      )}

      {!loading && rows.length > 0 && (
        <Panel className="overflow-hidden p-0">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('ptFind.inStockNearYou', 'In stock near you')}</span>
            <span className="text-[12px] text-muted">{rows.length} branches</span>
          </div>

          <div className="ev-stagger divide-y divide-rule">
            {rows.map((row) => (
              <div key={`${row.branchId}-${row.medicationId}`} className="px-3 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">{row.name}</p>
                    <p className="truncate text-[12px] text-muted">
                      {row.pharmacyName} · {row.branchName} · {row.address}
                    </p>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-[12px] text-muted">{row.distanceKm} km</span>
                    <span className="text-[14px] font-semibold tabular-nums text-ink">{row.price.toLocaleString()} RWF</span>
                  </div>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action">
                    {row.quantity} {t('ptFind.inStock', 'in stock')}
                  </span>
                  {row.requiresPrescription && (
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-[12px] font-semibold text-muted">{t('ptFind.prescriptionRequired', 'Prescription required')}</span>
                  )}
                  {row.deliveryEligible && (
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-[12px] font-semibold text-muted">{t('ptFind.deliveryAvailable', 'Delivery available')}</span>
                  )}

                  <div className="ml-auto flex gap-1.5">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                        `${row.branchName}, ${row.address}`,
                      )}&travelmode=driving`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-control border border-rule px-2.5 py-1 text-[12px] font-semibold text-muted transition-colors duration-100 hover:bg-canvas sm:min-h-0"
                    >
                      <MapPinIcon className="h-3.5 w-3.5" aria-hidden />
                      {t('ptFind.directions', 'Directions')}
                    </a>
                    <button
                      type="button"
                      onClick={() => void choose(row, 'PICKUP')}
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-control border border-rule px-2.5 py-1 text-[12px] font-semibold text-action transition-colors duration-100 hover:bg-wash sm:min-h-0"
                    >
                      <ShoppingBagIcon className="h-3.5 w-3.5" aria-hidden />
                      {t('ptFind.collect', 'Collect')}
                    </button>
                    {row.deliveryEligible && (
                      <button
                        type="button"
                        onClick={() => void choose(row, 'DELIVERY')}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-control bg-action px-2.5 py-1 text-[12px] font-semibold text-white transition-colors duration-100 hover:bg-action-press sm:min-h-0"
                      >
                        <TruckIcon className="h-3.5 w-3.5" aria-hidden />
                        {t('ptFind.deliver', 'Deliver')}
                      </button>
                    )}
                  </div>
                </div>

                {selected?.branchId === row.branchId && selected?.medicationId === row.medicationId && (
                  <div className="mt-2 rounded-control border border-rule bg-canvas px-2.5 py-2">
                    <p className="text-[12px] font-semibold text-ink">
                      {mode === 'PICKUP' ? t('ptFind.collectAtTheCounter', 'Collect at the counter') : t('ptFind.deliverToYou', 'Deliver to you')}
                      <span className="ml-2 font-normal text-muted">{t('ptFind.cashOn', 'cash on')} {mode === 'PICKUP' ? 'collection' : 'delivery'}</span>
                    </p>

                    {mode === 'DELIVERY' && (
                      <>
                        {quote && !quote.deliverable && (
                          <p className="mt-1 text-[12px] text-alert">{quote.reason}</p>
                        )}
                        {quote?.deliverable && (
                          <p className="mt-1 text-[12px] text-muted">
                            {quote.distanceKm} {t('ptFind.kmFee', 'km · fee')} <b className="text-ink">{quote.fee?.toLocaleString()} RWF</b> {t('ptFind.about', '· about')} {quote.etaMinutes} min
                            <span className="ml-1">(estimate)</span>
                          </p>
                        )}
                        <input
                          value={address}
                          onChange={(event) => setAddress(event.target.value)}
                          placeholder={t('ptFind.deliveryAddressHouseStreetLandmark', 'Delivery address: house, street, landmark')}
                          aria-label={t('ptFind.deliveryAddress', 'Delivery address')}
                          autoComplete="street-address"
                          className="mt-1.5 w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[12px] text-ink"
                        />
                      </>
                    )}

                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={placeOrder}
                        disabled={placing || (mode === 'DELIVERY' && quote?.deliverable === false)}
                        className="rounded-control bg-action px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
                      >
                        {placing ? 'Placing…' : t('ptFind.placeOrderPrice', 'Place order · {{price}} RWF', { price: selected.price.toLocaleString() })}
                      </button>
                      <button type="button" onClick={() => setSelected(null)} className="text-[12px] text-muted">
                        {t('ptFind.cancel', 'Cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="border-t border-rule px-3 py-2 text-[12px] text-muted">
            {t('ptFind.pricesAndStockAreAs', 'Prices and stock are as listed by the branch. Prescription-only items are checked at hand-over.')}
          </div>
          <p className="border-t border-rule px-3 py-2 text-[12px] tabular-nums text-muted">{t('ptFind.endOfResults', 'End of results -')} {rows.length} of {rows.length}</p>
        </Panel>
      )}
    </div>
  );
}
