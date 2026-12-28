'use client';

import { formatKigaliDate } from '@/lib/time';
import { uiLang } from '@/lib/tr';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { formatCurrency } from '@/lib/currency';
import LocationPicker from '@/components/shared/LocationPicker';
import Link from 'next/link';
import { StatusChip } from '@/components/verification/parts';
import type { VerificationStatus } from '@/lib/verification';
import {
  Button,
  Dialog,
  EmptyState,
  Panel,
  PanelBody,
  Skeleton,
  PanelHeader,
  Table,
  Tag,
  Td,
  Th,
  Tr,
} from '@/components/ui';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  MapPinIcon,
  ShoppingCartIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

interface PharmacyOrder {
  id: string;
  total?: number;
  status?: string;
  createdAt?: string;
  patient?: { firstName?: string; lastName?: string };
}

interface PharmacyMedication {
  id: string;
  name?: string;
  quantity?: number;
  price?: number;
}

interface PharmacyDetail {
  id: string;
  name?: string;
  status?: string;
  verificationStatus?: VerificationStatus;
  address?: string;
  phone?: string;
  representativeName?: string;
  createdAt?: string;
  dateOfIncorporation?: string;
  rdbCertificate?: string;
  pharmacyLicense?: string;
  businessRegistration?: string;
  latitude?: number;
  longitude?: number;
  isLocationVerified?: boolean;
  locationVerifiedAt?: string;
  user?: { email?: string };
  orders?: PharmacyOrder[];
  medications?: PharmacyMedication[];
  _count?: { orders?: number; medications?: number };
}

const STATUS_TONE: Record<string, 'neutral' | 'positive' | 'alert'> = {
  PENDING: 'neutral',
  APPROVED: 'positive',
  REJECTED: 'alert',
};

// order states read differently from application states: delivered and completed are
// done, cancelled and failed are not
const ORDER_TONE: Record<string, 'neutral' | 'positive' | 'alert'> = {
  COMPLETED: 'positive',
  DELIVERED: 'positive',
  CANCELLED: 'alert',
  FAILED: 'alert',
  REJECTED: 'alert',
};

function Row({ label, value }: { label: string; value?: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 last:border-0">
      <span className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="max-w-[64%] break-words text-right text-[14px] text-ink">
        {value === 0 || value ? value : '\u2014'}
      </span>
    </div>
  );
}

export default function SuperAdminPharmacyDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();

  const [pharmacy, setPharmacy] = useState<PharmacyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const id = String(params.id);

  // data URIs (stored in the database) must become blob URLs before a browser will
  // open them; legacy S3 URLs open directly.
  const openDocument = (url: string) => {
    if (!url) {
      toast.error(t('form.documentUrlNotAvailable'));
      return;
    }
    if (url.startsWith('data:')) {
      const [header, base64] = url.split(',');
      const mime = header.replace('data:', '').replace(';base64', '');
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
      const win = window.open(blobUrl, '_blank');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      if (!win) toast.error(t('saPharmaciesId.popupBlockedAllowPopupsFor', 'Popup blocked. Allow popups for this site'));
    } else {
      window.open(url, '_blank');
    }
  };

  const fetchPharmacy = useCallback(async () => {
    try {
      const res = await api.get(`/super-admin/pharmacies/${id}`);
      setPharmacy(res.data);
    } catch {
      toast.error(t('pharmacies.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    fetchPharmacy();
  }, [fetchPharmacy]);

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      await api.patch(`/super-admin/pharmacies/${id}/approve`);
      toast.success(t('success.pharmacyApproved'));
      fetchPharmacy();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      toast.error(t('form.provideRejectionReason'));
      return;
    }
    setActionLoading(true);
    try {
      await api.patch(`/super-admin/pharmacies/${id}/reject`, { reason: rejectReason });
      toast.success(t('success.pharmacyRejected'));
      setShowReject(false);
      fetchPharmacy();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyLocation = async (verified: boolean) => {
    setLocationLoading(true);
    try {
      await api.patch(`/super-admin/pharmacies/${id}/verify-location`, { verified });
      toast.success(verified ? t('saPharmaciesId.locationMarkedAsVerified', 'Location marked as verified.') : t('saPharmaciesId.locationFlaggedAsUnverified', 'Location flagged as unverified.'));
      fetchPharmacy();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLocationLoading(false);
    }
  };

  const openDoc = async (endpoint: string) => {
    try {
      const res = await api.get(endpoint);
      const url = res.data?.documentUrl || res.data?.url || res.data;
      openDocument(url);
    } catch {
      toast.error(t('errors.couldNotFetchDocument'));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label={t('saPharmaciesId.loadingPharmacy', 'Loading pharmacy')}>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-1/2" />
        <div className="grid gap-3 lg:grid-cols-2">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!pharmacy) {
    return (
      <Panel>
        <EmptyState
          title={t('saPharmaciesId.pharmacyNotFound', 'Pharmacy not found')}
          description={t('saPharmaciesId.itMayHaveBeenRemoved', 'It may have been removed, or the link is wrong.')}
          action={
            <Button size="sm" variant="secondary" onClick={() => router.push('/super-admin/pharmacies')}>
              {t('saPharmaciesId.backToApplications', 'Back to applications')}
            </Button>
          }
        />
      </Panel>
    );
  }

  const documents = [
    { label: t('saPharmaciesId.rdbCertificate', 'RDB certificate'), value: pharmacy.rdbCertificate, endpoint: `/super-admin/pharmacies/${id}/documents/rdb-certificate` },
    { label: t('saPharmaciesId.pharmacyLicence', 'Pharmacy licence'), value: pharmacy.pharmacyLicense, endpoint: `/super-admin/pharmacies/${id}/documents/pharmacy-license` },
    { label: t('saPharmaciesId.businessRegistration', 'Business registration'), value: pharmacy.businessRegistration, endpoint: null },
  ];

  const orders = pharmacy.orders ?? [];
  const medications = [...(pharmacy.medications ?? [])].sort((a, b) => (b.quantity ?? 0) - (a.quantity ?? 0));

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <button
            onClick={() => router.push('/super-admin/pharmacies')}
            className="mb-1 inline-flex min-h-11 items-center gap-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeftIcon className="h-3 w-3" aria-hidden />
            {t('saPharmaciesId.allApplications', 'All applications')}
          </button>
          <h1 className="font-display truncate text-[26px] leading-tight tracking-[-0.02em] text-ink">
            {pharmacy.name || 'Unnamed pharmacy'}
          </h1>
          <p className="mt-0.5 text-[14px] text-muted">
            {pharmacy.user?.email || t('saPharmaciesId.noEmail', 'no email on file')}
            {pharmacy.createdAt ? ` · ${t('saPharmaciesId.joinedOn', 'joined {{date}}', { date: formatKigaliDate(pharmacy.createdAt, uiLang()) })}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tag tone={STATUS_TONE[pharmacy.status ?? ''] ?? 'neutral'}>{pharmacy.status}</Tag>
          {pharmacy.verificationStatus && (
            <Link
              href={`/super-admin/verification/PHARMACY/${pharmacy.id}`}
              className="inline-flex min-h-11 items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <StatusChip status={pharmacy.verificationStatus} />
            </Link>
          )}
          {pharmacy.status === 'PENDING' && (
            <>
              <Button
                variant="secondary"
                disabled={actionLoading}
                onClick={() => setShowReject(true)}
              >
                <XCircleIcon className="h-4 w-4" aria-hidden />
                {t('saPharmaciesId.reject', 'Reject')}
              </Button>
              <Button loading={actionLoading} onClick={handleApprove}>
                <CheckCircleIcon className="h-4 w-4" aria-hidden />
                {t('saPharmaciesId.approve', 'Approve')}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left column */}
        <div className="space-y-3 lg:col-span-8">
          {/* Registration */}
          <Panel>
            <PanelHeader
              title={t('saPharmaciesId.registration', 'Registration')}
              action={<DocumentTextIcon className="h-4 w-4 text-muted" aria-hidden />}
            />
            <PanelBody className="pt-1">
              {documents.map((doc) => (
                <div
                  key={doc.label}
                  className="flex items-center justify-between gap-3 border-b border-rule py-2 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{doc.label}</p>
                    <p
                      className={
                        doc.value
                          ? 'truncate font-mono text-[14px] text-ink'
                          : 'text-[14px] text-muted'
                      }
                    >
                      {doc.value || 'Not provided'}
                    </p>
                  </div>
                  {doc.value && doc.endpoint && (
                    <Button size="sm" variant="quiet" onClick={() => openDoc(doc.endpoint as string)}>
                      {t('saPharmaciesId.openDocument', 'Open document')}
                    </Button>
                  )}
                </div>
              ))}
            </PanelBody>
          </Panel>

          {/* Location */}
          <Panel>
            <PanelHeader
              title={t('saPharmaciesId.location', 'Location')}
              action={
                <Tag tone={pharmacy.isLocationVerified ? 'positive' : 'alert'}>
                  {pharmacy.isLocationVerified ? 'Verified' : t('saPharmaciesId.notVerified', 'Not verified')}
                </Tag>
              }
            />
            <PanelBody className="space-y-3 pt-2">
              <div className="flex items-start gap-2">
                <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                    {t('saPharmaciesId.submittedAddress', 'Submitted address')}
                  </p>
                  <p className="text-[14px] text-ink">{pharmacy.address || 'No address submitted'}</p>
                </div>
              </div>

              {pharmacy.latitude && pharmacy.longitude ? (
                <>
                  <LocationPicker
                    latitude={pharmacy.latitude}
                    longitude={pharmacy.longitude}
                    onChange={() => {}}
                    readOnly
                    label={t('saPharmaciesId.submittedGpsCoordinates', 'Submitted GPS coordinates')}
                    height="260px"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-control border border-rule px-2.5 py-1.5">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('saPharmaciesId.latitude', 'Latitude')}</p>
                      <p className="font-mono text-[14px] tabular-nums text-ink">{pharmacy.latitude}</p>
                    </div>
                    <div className="rounded-control border border-rule px-2.5 py-1.5">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('saPharmaciesId.longitude', 'Longitude')}</p>
                      <p className="font-mono text-[14px] tabular-nums text-ink">{pharmacy.longitude}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      disabled={locationLoading || pharmacy.isLocationVerified}
                      onClick={() => handleVerifyLocation(true)}
                    >
                      <ShieldCheckIcon className="h-3.5 w-3.5" aria-hidden />
                      {pharmacy.isLocationVerified ? t('saPharmaciesId.alreadyVerified', 'Already verified') : t('saPharmaciesId.verifyLocation', 'Verify location')}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={locationLoading || !pharmacy.isLocationVerified}
                      onClick={() => handleVerifyLocation(false)}
                    >
                      {t('saPharmaciesId.flagAsUnverified', 'Flag as unverified')}
                    </Button>
                    {pharmacy.locationVerifiedAt && (
                      <span className="text-[12px] text-muted">
                        {t('saPharmaciesId.lastVerified', 'Last verified')} {new Date(pharmacy.locationVerifiedAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="rounded-control border border-rule bg-canvas px-2.5 py-2 text-[14px] leading-relaxed text-muted">
                  {t('saPharmaciesId.noGpsCoordinatesWereSubmitted', 'No GPS coordinates were submitted, so the pin cannot be checked against the address. Ask the owner to resubmit before approving.')}
                </p>
              )}
            </PanelBody>
          </Panel>

          {/* Recent orders */}
          <Panel>
            <PanelHeader
              title={t('saPharmaciesId.recentOrders', 'Recent orders')}
              action={
                <span className="text-[12px] tabular-nums text-muted">
                  {pharmacy._count?.orders ?? 0} total
                </span>
              }
            />
            {orders.length === 0 ? (
              <EmptyState
                icon={<ShoppingCartIcon className="h-6 w-6" aria-hidden />}
                title={t('saPharmaciesId.noOrdersYet', 'No orders yet')}
                description={t('saPharmaciesId.ordersPlacedWithThisPharmacy', 'Orders placed with this pharmacy will appear here.')}
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t('saPharmaciesId.patient', 'Patient')}</Th>
                    <Th>{t('saPharmaciesId.date', 'Date')}</Th>
                    <Th className="text-right">{t('saPharmaciesId.total', 'Total')}</Th>
                    <Th>{t('saPharmaciesId.status', 'Status')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 5).map((order) => (
                    <Tr key={order.id}>
                      <Td className="text-[14px] text-ink">
                        {order.patient
                          ? `${order.patient.firstName ?? ''} ${order.patient.lastName ?? ''}`.trim()
                          : 'Patient'}
                      </Td>
                      <Td className="whitespace-nowrap text-[12px] tabular-nums text-muted">
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '\u2014'}
                      </Td>
                      <Td className="whitespace-nowrap text-right text-[14px] tabular-nums text-ink">
                        {formatCurrency(order.total ?? 0)}
                      </Td>
                      <Td>
                        <Tag tone={ORDER_TONE[order.status ?? ''] ?? 'neutral'}>{order.status}</Tag>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>
        </div>

        {/* Right column */}
        <div className="space-y-3 lg:col-span-4">
          <Panel>
            <PanelHeader title={t('saPharmaciesId.details', 'Details')} />
            <PanelBody className="pt-1">
              <Row label={t('saPharmaciesId.representative', 'Representative')} value={pharmacy.representativeName} />
              <Row label={t('saPharmaciesId.phone', 'Phone')} value={pharmacy.phone} />
              <Row label={t('saPharmaciesId.email', 'Email')} value={pharmacy.user?.email} />
              <Row
                label={t('saPharmaciesId.incorporated', 'Incorporated')}
                value={
                  pharmacy.dateOfIncorporation
                    ? new Date(pharmacy.dateOfIncorporation).toLocaleDateString()
                    : undefined
                }
              />
              <Row label={t('saPharmaciesId.joined', 'Joined')} value={pharmacy.createdAt ? new Date(pharmacy.createdAt).toLocaleDateString() : undefined} />
            </PanelBody>
          </Panel>

          <Panel>
            <PanelHeader
              title={t('saPharmaciesId.stock', 'Stock')}
              action={
                <span className="text-[12px] tabular-nums text-muted">
                  {pharmacy._count?.medications ?? 0} items
                </span>
              }
            />
            <PanelBody className="pt-1">
              {medications.length === 0 ? (
                <p className="py-2 text-[14px] text-muted">{t('saPharmaciesId.noMedicinesOnFile', 'No medicines on file.')}</p>
              ) : (
                medications.slice(0, 6).map((med) => (
                  <div
                    key={med.id}
                    className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 last:border-0"
                  >
                    <span className="truncate text-[14px] text-ink">{med.name || 'Unnamed'}</span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">
                      {med.quantity ?? 0}
                      {med.price ? ` · ${formatCurrency(med.price)}` : ''}
                    </span>
                  </div>
                ))
              )}
            </PanelBody>
          </Panel>
        </div>
      </div>

      {/* Reject */}
      <Dialog
        open={showReject}
        onClose={() => {
          setShowReject(false);
          setRejectReason('');
        }}
        title={t('saPharmaciesId.rejectTitle', 'Reject {{name}}?', { name: pharmacy.name || t('saPharmaciesId.thisApplication', 'this application') })}
        description={t('saPharmaciesId.theReasonIsShownTo', 'The reason is shown to the owner so they can correct the application and resubmit.')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setShowReject(false);
                setRejectReason('');
              }}
            >
              {t('saPharmaciesId.cancel', 'Cancel')}
            </Button>
            <Button variant="danger" disabled={!rejectReason.trim()} loading={actionLoading} onClick={handleReject}>
              {t('saPharmaciesId.confirmRejection', 'Confirm rejection')}
            </Button>
          </>
        }
      >
        <label htmlFor="reject-reason-detail" className="block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
          {t('saPharmaciesId.reason', 'Reason')}
        </label>
        <textarea
          id="reject-reason-detail"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={4}
          placeholder={t('saPharmaciesId.eGTheLicenceNumber', 'e.g. The licence number does not match the RDB certificate.')}
          className="mt-1 w-full resize-none rounded-control border border-rule bg-canvas px-2.5 py-2 text-[14px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        />
      </Dialog>
    </div>
  );
}
