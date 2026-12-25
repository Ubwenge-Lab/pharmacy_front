// frontend/src/app/pharmacy/patients/page.tsx

'use client';

import PageHeader from '@/components/shell/PageHeader';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { 
  UserGroupIcon,
  MagnifyingGlassIcon,
  ShoppingBagIcon,
  CurrencyDollarIcon,
  LockClosedIcon,
  AdjustmentsHorizontalIcon,
  Bars3BottomRightIcon,
  CalendarDaysIcon,
  ClockIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  EyeIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';
import { CheckBadgeIcon } from '@heroicons/react/24/solid';
import { isPatientEnabled } from '@/lib/features';
import StatusBadge from '@/components/shared/StatusBadge';
import { Button, Dialog } from '@/components/ui';

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
  gender: string;
  dateOfBirth: string;
  address: string;
  city: string;
  postalCode: string;
  registeredDate: string;
  preferredBranch: string;
  memberStatus: string;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    total: number;
    createdAt: string;
    itemCount: number;
    itemsSummary: string;
  }>;
  prescriptions: Array<{
    id: string;
    rxNumber: string;
    uploadedDate: string;
    type: string;
  }>;
}

export default function PharmacyPatientsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [activeTab, setActiveTab] = useState<'orders' | 'prescriptions'>('orders');
  
  const [sortOrder, setSortOrder] = useState<'recent' | 'oldest' | 'spent-high' | 'spent-low' | 'orders-high'>('recent');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [viewingPrescription, setViewingPrescription] = useState<any | null>(null);

  // Order History Tab state
  const [orderSearchTerm, setOrderSearchTerm] = useState('');
  const [orderFilterStatus, setOrderFilterStatus] = useState<string>('all');
  const [orderSortOrder, setOrderSortOrder] = useState<'recent' | 'oldest' | 'highest' | 'lowest'>('recent');
  const [showOrderFilterMenu, setShowOrderFilterMenu] = useState(false);
  const [showOrderSortMenu, setShowOrderSortMenu] = useState(false);

  const getFilteredSortedOrders = () => {
    if (!selectedPatient) return [];
    
    const filtered = selectedPatient.orders.filter(order => {
      const searchLower = orderSearchTerm.toLowerCase();
      const matchesSearch = order.orderNumber.toLowerCase().includes(searchLower) || 
                            order.itemsSummary.toLowerCase().includes(searchLower);
      const matchesStatus = orderFilterStatus === 'all' ? true : order.status === orderFilterStatus;
      return matchesSearch && matchesStatus;
    });

    return filtered.sort((a, b) => {
      switch (orderSortOrder) {
        case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'highest': return b.total - a.total;
        case 'lowest': return a.total - b.total;
        case 'recent':
        default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  };


  const fetchPatientsData = useCallback(
    async (signal: AbortSignal) => {
      const res = await api.get('/pharmacies/dashboard/patients', { signal });
     
      const raw = res.data?.data ?? res.data;
      const totalPatients = raw.totalPatients ?? 0;
      const normalizedPatients = (raw.patients ?? []).map((p: any) => ({
        ...p,
        email: p.email ?? '',
        phone: p.phone ?? '',
        gender: p.gender ?? '—',
        dateOfBirth: p.dateOfBirth ?? '—',
        address: p.address ?? '—',
        city: p.city ?? '—',
        postalCode: p.postalCode ?? '—',
        registeredDate: p.registeredDate ?? p.lastOrderDate ?? '—',
        preferredBranch: p.preferredBranch ?? '—',
        memberStatus: p.memberStatus ?? 'ACTIVE',
        prescriptions: p.prescriptions ?? [], // Workaround: Backend provides no prescriptions yet
        orders: (p.orders ?? []).map((o: any) => ({
          ...o,
          // Workaround to fallback 
          orderNumber: o.orderNumber ?? o.id?.slice(0, 8) ?? '',
          itemsSummary: o.itemsSummary ?? `${o.itemCount ?? 0} item(s)`,
        })),
      }));
     
      return {
        patients: res.data.patients,
        totalPatients,
      };
    },
    []
  );

  const { data, loading, error } = useFetch<{
    patients: Patient[];
    totalPatients: number;
  }>(fetchPatientsData, []);

  const patients = data?.patients ?? [];
  const totalPatients = data?.totalPatients ?? 0;

  useEffect(() => {
    if (error) toast.error(t('errors.failedToLoadPatients'));
  }, [error, t]);

  const filteredPatients = patients.filter(patient => {
    const matchesSearch = `${patient.firstName} ${patient.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      patient.phone.includes(searchTerm);
      
    const matchesStatus = filterStatus === 'all' ? true : patient.memberStatus === filterStatus;
    
    return matchesSearch && matchesStatus;
  }).sort((a, b) => {
    switch (sortOrder) {
      case 'oldest':
        return new Date(a.registeredDate).getTime() - new Date(b.registeredDate).getTime();
      case 'spent-high':
        return b.totalSpent - a.totalSpent;
      case 'spent-low':
        return a.totalSpent - b.totalSpent;
      case 'orders-high':
        return b.totalOrders - a.totalOrders;
      case 'recent':
      default:
        return new Date(b.registeredDate).getTime() - new Date(a.registeredDate).getTime();
    }
  });

  const getSortLabel = () => {
    switch (sortOrder) {
      case 'recent': return 'Sort: Recent';
      case 'oldest': return 'Sort: Oldest';
      case 'spent-high': return 'Sort: Highest Spent';
      case 'spent-low': return 'Sort: Lowest Spent';
      case 'orders-high': return 'Sort: Most Orders';
      default: return 'Sort: Recent';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!loading && patients.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted">
        <p>{t('common.noData')}</p>
      </div>
    );
  }

  if (!isPatientEnabled()) {
    return (
      <div className="space-y-3">
        <div className="rounded-tile border border-rule bg-tile p-4">
          <h1 className="text-2xl lg:font-display text-[24px] tracking-[-0.02em] mb-2">{t('patients.patientsAndCustomers')}</h1>
          <p className="text-muted text-sm lg:text-base">{t('patients.orderIntegration')}</p>
        </div>

        <div className="bg-tile rounded-tile border border-rule p-12 lg:p-20 text-center">
          <div className="w-20 h-20 bg-wash rounded-full flex items-center justify-center mx-auto mb-6">
            <LockClosedIcon className="h-10 w-10 text-muted" />
          </div>
          <h2 className="font-display text-[19px] tracking-[-0.01em] text-ink mb-4">{t('patients.featureArrivingSoon')}</h2>
          <p className="text-muted max-w-lg mx-auto leading-relaxed">
            {t('patients.featureArrivingSoonDesc')}
          </p>
          <div className="mt-8 inline-flex items-center gap-2 px-4 py-2 bg-canvas rounded-full text-xs font-semibold text-muted border border-rule">
            <span className="h-2 w-2 rounded-full bg-accent" />
            {t('patients.awaitingRFDAApproval')}
          </div>
        </div>
      </div>
    );
  }

  // --- PATIENT DETAIL VIEW ---
  if (selectedPatient) {
    return (
      <div className="space-y-6">
        <div className="flex items-center text-sm mb-6">
          <button onClick={() => setSelectedPatient(null)} className="text-action font-semibold hover:underline">
            {t('patientPageUI.patientList') || t('pOwn.patientList', 'Patient List')}
          </button>
          <ChevronRightIcon className="w-4 h-4 mx-2 text-muted" />
          <span className="text-muted">{selectedPatient.firstName} {selectedPatient.lastName}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Profile Card */}
          <div className="lg:col-span-5 xl:col-span-4 bg-tile rounded-tile border border-rule p-8 text-center">
            <div 
              className="w-16 h-16 rounded-full mx-auto flex items-center justify-center bg-action text-white text-xl font-semibold mb-4"
              
            >
              {selectedPatient.firstName[0]}{selectedPatient.lastName[0]}
            </div>
            <h2 className="font-display text-[19px] text-ink mb-1">{selectedPatient.firstName} {selectedPatient.lastName}</h2>
            <p className="text-muted text-sm mb-8">{selectedPatient.email}</p>
            
            <div className="flex justify-center gap-12 border-t border-rule pt-6">
              <div>
                <p className="text-2xl font-semibold text-ink">{selectedPatient.totalOrders}</p>
                <p className="text-sm text-muted">{t('patientPageUI.orders') || t('pOwn.orders', 'Orders')}</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-ink">{selectedPatient.memberStatus === 'VIP' ? 'VIP' : '-'}</p>
                <p className="text-sm text-muted">{t('patientPageUI.status') || t('pOwn.status', 'Status')}</p>
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <div className="lg:col-span-7 xl:col-span-8 bg-tile rounded-tile border border-rule p-8">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-y-10 gap-x-6">
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.gender') || t('pOwn.gender', 'Gender')}</p>
                <p className="text-ink font-bold">{selectedPatient.gender}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.birthday') || t('pOwn.birthday', 'Birthday')}</p>
                <p className="text-ink font-bold">{selectedPatient.dateOfBirth}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.phoneNumber') || t('pOwn.phoneNumber', 'Phone Number')}</p>
                <p className="text-ink font-bold">{selectedPatient.phone}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.streetAddress') || t('pOwn.streetAddress', 'Street Address')}</p>
                <p className="text-ink font-bold">{selectedPatient.address}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.city') || t('pOwn.city', 'City')}</p>
                <p className="text-ink font-bold">{selectedPatient.city}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.postalCode') || t('pOwn.postalCode', 'Postal Code')}</p>
                <p className="text-ink font-bold">{selectedPatient.postalCode}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.memberStatus') || t('pOwn.memberStatus', 'Member Status')}</p>
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${selectedPatient.memberStatus === 'VIP' ? 'bg-action' : 'bg-muted'}`}></div>
                  <p className="text-ink font-bold">{selectedPatient.memberStatus === 'VIP' ? t('pOwn.vipMember', 'VIP Member') : t('patientPageUI.activeMember') || t('pOwn.activeMember', 'Active Member')}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.registeredDate') || t('pOwn.registeredDate', 'Registered Date')}</p>
                <p className="text-ink font-bold">{selectedPatient.registeredDate}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.preferredBranch') || t('pOwn.preferredBranch', 'Preferred Branch')}</p>
                <p className="text-ink font-bold">{selectedPatient.preferredBranch}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs & List Section */}
        <div className="bg-tile rounded-tile border border-rule overflow-hidden mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-rule px-8 pt-6 pb-2 gap-4">
            <div className="flex gap-8">
              <button 
                className={`pb-4 text-sm transition-colors relative ${activeTab === 'orders' ? 'text-action font-semibold' : 'text-muted font-semibold hover:text-ink'}`}
                onClick={() => setActiveTab('orders')}
              >
                {t('patientPageUI.orderHistory') || t('pOwn.orderHistory', 'Order History')}
                {activeTab === 'orders' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-action"></div>}
              </button>
              <button 
                className={`pb-4 text-sm transition-colors relative ${activeTab === 'prescriptions' ? 'text-action font-semibold' : 'text-muted font-semibold hover:text-ink'}`}
                onClick={() => setActiveTab('prescriptions')}
              >
                {t('patientPageUI.prescriptionsTab') || t('pOwn.prescriptions', 'Prescriptions')}
                {activeTab === 'prescriptions' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-action"></div>}
              </button>
            </div>

            {activeTab === 'orders' && (
              <div className="flex items-center gap-3 w-full sm:w-auto pb-2 sm:pb-0">
                <div className="relative hidden md:block">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted" />
                  <input
                    type="text"
                    placeholder={t('pOwn.searchOrders', 'Search orders...')}
                    value={orderSearchTerm}
                    onChange={(e) => setOrderSearchTerm(e.target.value)}
                    className="pl-9 pr-4 py-2 border border-rule rounded-tile text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30 w-full sm:w-64"
                  />
                </div>
                
                {/* Filter Dropdown */}
                <div className="relative">
                  <button 
                    onClick={() => {
                      setShowOrderFilterMenu(!showOrderFilterMenu);
                      setShowOrderSortMenu(false);
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-2 border border-rule rounded-tile text-ink text-sm font-bold hover:bg-canvas transition-colors whitespace-nowrap"
                  >
                    <AdjustmentsHorizontalIcon className="w-4 h-4" />
                    {t('pOwn.filter', 'Filter')}
                    {orderFilterStatus !== 'all' && <span className="ml-1 w-2 h-2 rounded-full bg-action"></span>}
                  </button>
                  {showOrderFilterMenu && (
                    <div className="absolute right-0 mt-2 w-40 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden">
                      <div className="p-2">
                        <button onClick={() => { setOrderFilterStatus('all'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'all' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.all', 'All')}</button>
                        <button onClick={() => { setOrderFilterStatus('PENDING'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'PENDING' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.pending', 'Pending')}</button>
                        <button onClick={() => { setOrderFilterStatus('ACCEPTED'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'ACCEPTED' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.accepted', 'Accepted')}</button>
                        <button onClick={() => { setOrderFilterStatus('COMPLETED'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'COMPLETED' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.completed', 'Completed')}</button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Sort Dropdown */}
                <div className="relative">
                  <button 
                    onClick={() => {
                      setShowOrderSortMenu(!showOrderSortMenu);
                      setShowOrderFilterMenu(false);
                    }}
                    className="flex items-center justify-center gap-2 px-4 py-2 border border-rule rounded-tile text-ink text-sm font-bold hover:bg-canvas transition-colors whitespace-nowrap"
                  >
                    <Bars3BottomRightIcon className="w-4 h-4" />
                    {t('pOwn.sort', 'Sort:')} {orderSortOrder === 'recent' ? t('pOwn.recent', 'Recent') : orderSortOrder === 'oldest' ? t('pOwn.oldest', 'Oldest') : orderSortOrder === 'highest' ? t('pOwn.highest', 'Highest') : t('pOwn.lowest', 'Lowest')}
                  </button>
                  {showOrderSortMenu && (
                    <div className="absolute right-0 mt-2 w-44 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden">
                      <div className="p-2">
                        <button onClick={() => { setOrderSortOrder('recent'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'recent' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.recent', 'Recent')}</button>
                        <button onClick={() => { setOrderSortOrder('oldest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'oldest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.oldest', 'Oldest')}</button>
                        <button onClick={() => { setOrderSortOrder('highest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'highest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.highestSpent', 'Highest Spent')}</button>
                        <button onClick={() => { setOrderSortOrder('lowest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'lowest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.lowestSpent', 'Lowest Spent')}</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          <div className="p-8 space-y-4">
            {activeTab === 'orders' && getFilteredSortedOrders().map(order => (
              <div key={order.id} className="flex items-center justify-between p-5 border border-rule rounded-tile hover:shadow-sm transition-shadow">
                <div className="flex items-center gap-5">
                  <div className={`p-2.5 rounded-full ${
                    order.status === 'COMPLETED' ? 'text-action bg-wash border border-action/30' :
                    order.status === 'ACCEPTED' ? 'text-action bg-wash border border-action/30' :
                    'text-alert bg-accent-wash border border-accent/30'
                  }`}>
                    {order.status === 'COMPLETED' ? <CheckBadgeIcon className="w-6 h-6" /> :
                     order.status === 'ACCEPTED' ? <CheckCircleIcon className="w-6 h-6" /> :
                     <ClockIcon className="w-6 h-6" />}
                  </div>
                  <div>
                    <h4 className="font-semibold text-ink text-lg">#ORD-{order.orderNumber}</h4>
                    <p className="text-sm text-muted mt-0.5">{order.itemsSummary}</p>
                    <p className="text-xs text-muted mt-1.5">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} • {new Date(order.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-ink mb-2 text-lg">{order.total.toLocaleString()} <span className="text-sm font-bold">RWF</span></p>
                  <StatusBadge
                    status={order.status}
                    label={order.status === 'COMPLETED' ? t('patientPageUI.completed') || t('pOwn.completed', 'Completed') :
                           order.status === 'ACCEPTED' ? t('patientPageUI.accepted') || t('pOwn.accepted', 'Accepted') :
                           t('patientPageUI.pending') || t('pOwn.pending', 'Pending')}
                  />
                </div>
              </div>
            ))}

            {activeTab === 'orders' && getFilteredSortedOrders().length === 0 && (
              <p className="text-muted py-4 text-center">{t('common.noData') || t('pOwn.noDataFound', 'No data found')}</p>
            )}
            
            {activeTab === 'prescriptions' && selectedPatient.prescriptions.map(rx => (
              <div key={rx.id} className="flex items-center justify-between p-5 border border-rule rounded-tile hover:shadow-sm transition-shadow">
                <div className="flex items-center gap-5">
                  <div className="p-3.5 bg-wash rounded-tile text-action border border-action/30">
                    <DocumentTextIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-ink text-lg">{rx.rxNumber}</h4>
                    <p className="text-sm text-muted mt-1">{t('patientPageUI.uploaded') || t('pOwn.uploaded', 'Uploaded:')} {rx.uploadedDate}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setViewingPrescription(rx)}
                  className="flex items-center gap-2 px-6 py-2.5 border border-action/30 text-action rounded-full text-sm font-semibold hover:bg-wash transition-colors"
                >
                  <EyeIcon className="w-4 h-4" />
                  {t('patientPageUI.viewBtn') || t('pOwn.view2', 'View')}
                </button>
              </div>
            ))}

            {activeTab === 'prescriptions' && selectedPatient.prescriptions.length === 0 && (
              <p className="text-muted py-4 text-center">{t('common.noData') || t('pOwn.noDataFound', 'No data found')}</p>
            )}
          </div>
        </div>

        {/* Prescription record */}
        <Dialog
          open={Boolean(viewingPrescription)}
          onClose={() => setViewingPrescription(null)}
          title={viewingPrescription?.rxNumber ?? t('pOwn.prescription2', 'Prescription')}
          description={
            viewingPrescription
              ? t('pOwn.uploadedUploadeddate', { defaultValue: 'Uploaded {{uploadedDate}}', uploadedDate: viewingPrescription.uploadedDate })
              : undefined
          }
          footer={
            <Button variant="secondary" onClick={() => setViewingPrescription(null)}>
              {t('common.close', 'Close')}
            </Button>
          }
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-control border border-rule bg-canvas px-2.5 py-2">
              <span className="text-[12px] text-muted">{t('patients.recordType', 'Record type')}</span>
              <span className="text-[14px] text-ink">{viewingPrescription?.type ?? 'not recorded'}</span>
            </div>

            {/* This used to render a made-up prescription: a invented clinic, two
                specific medicines with dosages and a fake signature - on a screen
                where a pharmacist decides whether to dispense. There is no scan URL
                on the record, so the honest thing is to say so. */}
            <div className="rounded-control bg-accent-wash px-2.5 py-2">
              <p className="text-[14px] leading-relaxed text-alert">
                {t(
                  'patients.noScanAttached',
                  'No scan is attached to this record. Only the reference and upload date are held.',
                )}
              </p>
            </div>

            <p className="text-[12px] leading-relaxed text-muted">
              {t(
                'patients.noScanHint',
                'Ask the patient for the physical document if you need to verify what was prescribed.',
              )}
            </p>
          </div>
        </Dialog>
      </div>
    );
  }

  // --- PATIENT LIST VIEW ---
  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('pOwn.pharmacyPatients', 'Pharmacy - patients')}
        title={t('patients.patientsAndCustomers', 'Patients')}
        lede={t('patientPageUI.browseAllPatients', 'Browse all patients who ordered from your pharmacy.')}
        facts={[
          { label: t('patients.totalPatients') || t('pOwn.patients', 'Patients'), value: String(totalPatients) },
          { label: t('patients.totalOrders') || t('pOwn.ordersLifetime', 'Orders (lifetime)'), value: String(patients.reduce((sum, p) => sum + p.totalOrders, 0)) },
          { label: t('patients.totalRevenue') || t('pOwn.revenueLifetime', 'Revenue (lifetime)'), value: `${patients.reduce((sum, p) => sum + p.totalSpent, 0).toLocaleString()} RWF` },
        ]}
      />

      {/* Toolbar */}
      <div className="bg-tile rounded-tile border border-rule p-2.5 flex flex-col sm:flex-row gap-2 items-center justify-between">
        <div className="relative flex-1 w-full max-w-lg">
          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder={t('patients.searchPlaceholder') || t('pOwn.searchPatientsByNameEmail', 'Search patients by name, email or phone...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full min-h-11 pl-10 pr-3 bg-tile border border-rule rounded-control focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30 text-[14px] font-medium"
          />
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Filter Dropdown */}
          <div className="relative w-full sm:w-auto">
            <button 
              onClick={() => {
                setShowFilterMenu(!showFilterMenu);
                setShowSortMenu(false);
              }}
              className="flex items-center justify-center gap-2 px-3 min-h-11 border border-rule rounded-control text-ink text-[14px] font-semibold hover:bg-canvas w-full sm:w-auto transition-colors"
            >
              <AdjustmentsHorizontalIcon className="w-5 h-5" />
              {t('patientPageUI.filter') || t('pOwn.filter', 'Filter')}
              {filterStatus !== 'all' && <span className="ml-1 w-2 h-2 rounded-full bg-action"></span>}
            </button>
            {showFilterMenu && (
              <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-48 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2">
                  <div className="text-xs font-bold text-muted uppercase px-3 py-2">{t('pOwn.memberStatus', 'Member Status')}</div>
                  <button onClick={() => { setFilterStatus('all'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'all' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.allStatuses', 'All Statuses')}</button>
                  <button onClick={() => { setFilterStatus('VIP'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'VIP' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.vipMembers', 'VIP Members')}</button>
                  <button onClick={() => { setFilterStatus('ACTIVE'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'ACTIVE' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.activeMembers', 'Active Members')}</button>
                  <button onClick={() => { setFilterStatus('NEW'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'NEW' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.newMembers', 'New Members')}</button>
                </div>
              </div>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="relative w-full sm:w-auto">
            <button 
              onClick={() => {
                setShowSortMenu(!showSortMenu);
                setShowFilterMenu(false);
              }}
              className="flex items-center justify-center gap-2 px-3 min-h-11 border border-rule rounded-control text-ink text-[14px] font-semibold hover:bg-canvas w-full sm:w-auto transition-colors"
            >
              <Bars3BottomRightIcon className="w-5 h-5" />
              {getSortLabel()}
            </button>
            {showSortMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2">
                  <div className="text-xs font-bold text-muted uppercase px-3 py-2">{t('pOwn.sortBy', 'Sort By')}</div>
                  <button onClick={() => { setSortOrder('recent'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'recent' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.mostRecent', 'Most Recent')}</button>
                  <button onClick={() => { setSortOrder('oldest'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'oldest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.oldest', 'Oldest')}</button>
                  <button onClick={() => { setSortOrder('spent-high'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'spent-high' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.highestSpent', 'Highest Spent')}</button>
                  <button onClick={() => { setSortOrder('spent-low'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'spent-low' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.lowestSpent', 'Lowest Spent')}</button>
                  <button onClick={() => { setSortOrder('orders-high'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'orders-high' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>{t('pOwn.mostOrders', 'Most Orders')}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-tile rounded-tile border border-rule overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ev-table w-full text-left text-[14px] md:whitespace-nowrap">
            <thead className="bg-tile text-muted font-semibold border-b border-rule uppercase text-[12px] tracking-[0.06em]">
              <tr>
                <th className="px-3 py-2">{t('patientPageUI.patient') || 'PATIENT'}</th>
                <th className="px-3 py-2">{t('patientPageUI.contact') || 'CONTACT'}</th>
                <th className="px-3 py-2">{t('patientPageUI.orders') || 'ORDERS'}</th>
                <th className="px-3 py-2">{t('patientPageUI.lastOrder') || t('pOwn.lastOrder', 'LAST ORDER')}</th>
                <th className="px-3 py-2">{t('patientPageUI.totalSpentTable') || t('pOwn.totalSpentRwf', 'TOTAL SPENT (RWF)')}</th>
                <th className="px-3 py-2">{t('patientPageUI.details') || 'DETAILS'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {filteredPatients.map((patient) => (
                <tr key={patient.id} className="hover:bg-canvas/50 transition-colors">
                  <td data-label="" className="px-3 py-2.5">
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-action text-white font-semibold text-[12px] shrink-0"
                        
                      >
                        {patient.firstName[0]}{patient.lastName[0]}
                      </div>
                      <div>
                        <p className="font-semibold text-ink text-[14px]">{patient.firstName} {patient.lastName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {patient.memberStatus === 'VIP' ? (
                            <span className="text-[12px] px-2 py-0.5 rounded-full bg-wash border border-rule text-action font-bold">
                              {t('patientPageUI.statusVip') || 'VIP'}
                            </span>
                          ) : patient.memberStatus === 'NEW' ? (
                            <span className="text-[12px] px-2 py-0.5 rounded-full bg-wash border border-action/30 text-action font-bold">
                              {t('patientPageUI.statusNew') || t('pOwn.new', 'New')}
                            </span>
                          ) : null}
                          
                          <span className="text-[12px] px-2 py-0.5 rounded-full bg-wash border border-action/30 text-action-press font-bold">
                            {t('patientPageUI.statusActive') || t('pOwn.active2', 'Active')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td data-label={t('patientPageUI.contact') || t('pOwn.contact', 'Contact')} className="px-3 py-2.5 text-muted font-semibold">{patient.phone}</td>
                  <td data-label={t('patientPageUI.orders') || t('pOwn.orders', 'Orders')} className="px-3 py-2.5 font-semibold text-ink text-[14px]">{patient.totalOrders}</td>
                  <td data-label={t('patientPageUI.lastOrder') || t('pOwn.lastOrder2', 'Last order')} className="px-3 py-2.5 text-ink font-bold">{patient.lastOrderDate ? (new Date(patient.lastOrderDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) ) : ('—')} </td>
                  <td data-label={t('patientPageUI.totalSpentTable') || t('pOwn.totalSpentRwf2', 'Total spent (RWF)')} className="px-3 py-2.5 font-semibold text-action-press text-[14px]">{patient.totalSpent.toLocaleString()}</td>
                  <td data-label="" className="px-3 py-2.5">
                    <button 
                      onClick={() => setSelectedPatient(patient)}
                      className="ml-auto flex min-h-11 items-center gap-1 rounded-full border border-action/30 bg-wash px-4 font-bold text-action transition-colors hover:border-action md:ml-0"
                    >
                      {t('patientPageUI.viewDetailsTable') || t('pOwn.viewDetails', 'View Details')}
                      <ChevronRightIcon className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
              
              {filteredPatients.length === 0 && (
                <tr>
                  <td colSpan={6} data-label="" className="px-6 py-8 text-center text-muted">
                    {t('common.noData') || t('pOwn.noPatientsFound', 'No patients found')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Footer */}
        {filteredPatients.length > 0 && (
          <div className="px-3 py-2 border-t border-rule flex items-center justify-between text-sm">
            <p className="text-muted">
              {t('patientPageUI.showing') || t('pOwn.showing', 'Showing')} <span className="font-bold text-ink">1-{filteredPatients.length}</span> {t('patientPageUI.of') || 'of'} <span className="font-bold text-ink">{patients.length}</span> {t('pOwn.patients2', 'patients')}
            </p>
            <div className="flex items-center gap-2">
              <button className="px-4 py-2 border border-rule rounded-tile text-muted hover:bg-canvas font-bold transition-colors">
                {t('patientPageUI.previous') || t('pOwn.previous', 'Previous')}
              </button>
              <button className="px-4 py-2 border border-action bg-wash text-action rounded-tile font-semibold transition-colors">1</button>
              <button className="px-4 py-2 border border-rule rounded-tile text-muted hover:bg-canvas font-bold transition-colors">
                {t('patientPageUI.next') || t('pOwn.next', 'Next')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}