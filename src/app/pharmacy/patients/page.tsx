// frontend/src/app/pharmacy/patients/page.tsx

'use client';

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
      <div className="space-y-6">
        <div className="rounded-tile border border-rule bg-tile p-6 lg:p-8">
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
            {t('patientPageUI.patientList') || 'Patient List'}
          </button>
          <ChevronRightIcon className="w-4 h-4 mx-2 text-muted" />
          <span className="text-muted">{selectedPatient.firstName} {selectedPatient.lastName}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Profile Card */}
          <div className="lg:col-span-5 xl:col-span-4 bg-tile rounded-tile shadow-sm border border-rule p-8 text-center">
            <div 
              className="w-28 h-28 rounded-full mx-auto flex items-center justify-center text-white text-4xl font-black shadow-sm mb-6 shadow-blue-900/20"
              
            >
              {selectedPatient.firstName[0]}{selectedPatient.lastName[0]}
            </div>
            <h2 className="text-2xl font-black text-ink mb-1">{selectedPatient.firstName} {selectedPatient.lastName}</h2>
            <p className="text-muted text-sm mb-8">{selectedPatient.email}</p>
            
            <div className="flex justify-center gap-12 border-t border-rule pt-6">
              <div>
                <p className="text-2xl font-extrabold text-ink">{selectedPatient.totalOrders}</p>
                <p className="text-sm text-muted">{t('patientPageUI.orders') || 'Orders'}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-ink">{selectedPatient.memberStatus === 'VIP' ? 'VIP' : '-'}</p>
                <p className="text-sm text-muted">{t('patientPageUI.status') || 'Status'}</p>
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <div className="lg:col-span-7 xl:col-span-8 bg-tile rounded-tile shadow-sm border border-rule p-8">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-y-10 gap-x-6">
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.gender') || 'Gender'}</p>
                <p className="text-ink font-bold">{selectedPatient.gender}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.birthday') || 'Birthday'}</p>
                <p className="text-ink font-bold">{selectedPatient.dateOfBirth}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.phoneNumber') || 'Phone Number'}</p>
                <p className="text-ink font-bold">{selectedPatient.phone}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.streetAddress') || 'Street Address'}</p>
                <p className="text-ink font-bold">{selectedPatient.address}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.city') || 'City'}</p>
                <p className="text-ink font-bold">{selectedPatient.city}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.postalCode') || 'Postal Code'}</p>
                <p className="text-ink font-bold">{selectedPatient.postalCode}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.memberStatus') || 'Member Status'}</p>
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${selectedPatient.memberStatus === 'VIP' ? 'bg-action' : 'bg-muted'}`}></div>
                  <p className="text-ink font-bold">{selectedPatient.memberStatus === 'VIP' ? 'VIP Member' : t('patientPageUI.activeMember') || 'Active Member'}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.registeredDate') || 'Registered Date'}</p>
                <p className="text-ink font-bold">{selectedPatient.registeredDate}</p>
              </div>
              <div>
                <p className="text-xs text-muted mb-2 uppercase font-semibold">{t('patientPageUI.preferredBranch') || 'Preferred Branch'}</p>
                <p className="text-ink font-bold">{selectedPatient.preferredBranch}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs & List Section */}
        <div className="bg-tile rounded-tile shadow-sm border border-rule overflow-hidden mt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-rule px-8 pt-6 pb-2 gap-4">
            <div className="flex gap-8">
              <button 
                className={`pb-4 text-sm transition-colors relative ${activeTab === 'orders' ? 'text-action font-black' : 'text-muted font-semibold hover:text-ink'}`}
                onClick={() => setActiveTab('orders')}
              >
                {t('patientPageUI.orderHistory') || 'Order History'}
                {activeTab === 'orders' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-action"></div>}
              </button>
              <button 
                className={`pb-4 text-sm transition-colors relative ${activeTab === 'prescriptions' ? 'text-action font-black' : 'text-muted font-semibold hover:text-ink'}`}
                onClick={() => setActiveTab('prescriptions')}
              >
                {t('patientPageUI.prescriptionsTab') || 'Prescriptions'}
                {activeTab === 'prescriptions' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-action"></div>}
              </button>
            </div>

            {activeTab === 'orders' && (
              <div className="flex items-center gap-3 w-full sm:w-auto pb-2 sm:pb-0">
                <div className="relative hidden md:block">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted" />
                  <input
                    type="text"
                    placeholder="Search orders..."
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
                    Filter
                    {orderFilterStatus !== 'all' && <span className="ml-1 w-2 h-2 rounded-full bg-action"></span>}
                  </button>
                  {showOrderFilterMenu && (
                    <div className="absolute right-0 mt-2 w-40 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden">
                      <div className="p-2">
                        <button onClick={() => { setOrderFilterStatus('all'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'all' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>All</button>
                        <button onClick={() => { setOrderFilterStatus('PENDING'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'PENDING' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Pending</button>
                        <button onClick={() => { setOrderFilterStatus('ACCEPTED'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'ACCEPTED' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Accepted</button>
                        <button onClick={() => { setOrderFilterStatus('COMPLETED'); setShowOrderFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderFilterStatus === 'COMPLETED' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Completed</button>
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
                    Sort: {orderSortOrder === 'recent' ? 'Recent' : orderSortOrder === 'oldest' ? 'Oldest' : orderSortOrder === 'highest' ? 'Highest' : 'Lowest'}
                  </button>
                  {showOrderSortMenu && (
                    <div className="absolute right-0 mt-2 w-44 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden">
                      <div className="p-2">
                        <button onClick={() => { setOrderSortOrder('recent'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'recent' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Recent</button>
                        <button onClick={() => { setOrderSortOrder('oldest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'oldest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Oldest</button>
                        <button onClick={() => { setOrderSortOrder('highest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'highest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Highest Spent</button>
                        <button onClick={() => { setOrderSortOrder('lowest'); setShowOrderSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control ${orderSortOrder === 'lowest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Lowest Spent</button>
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
                    'text-accent bg-accent-wash border border-accent/30'
                  }`}>
                    {order.status === 'COMPLETED' ? <CheckBadgeIcon className="w-6 h-6" /> :
                     order.status === 'ACCEPTED' ? <CheckCircleIcon className="w-6 h-6" /> :
                     <ClockIcon className="w-6 h-6" />}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-ink text-lg">#ORD-{order.orderNumber}</h4>
                    <p className="text-sm text-muted mt-0.5">{order.itemsSummary}</p>
                    <p className="text-xs text-muted mt-1.5">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} • {new Date(order.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-extrabold text-ink mb-2 text-lg">{order.total.toLocaleString()} <span className="text-sm font-bold">RWF</span></p>
                  <StatusBadge
                    status={order.status}
                    label={order.status === 'COMPLETED' ? t('patientPageUI.completed') || 'Completed' :
                           order.status === 'ACCEPTED' ? t('patientPageUI.accepted') || 'Accepted' :
                           t('patientPageUI.pending') || 'Pending'}
                  />
                </div>
              </div>
            ))}

            {activeTab === 'orders' && getFilteredSortedOrders().length === 0 && (
              <p className="text-muted py-4 text-center">{t('common.noData') || 'No data found'}</p>
            )}
            
            {activeTab === 'prescriptions' && selectedPatient.prescriptions.map(rx => (
              <div key={rx.id} className="flex items-center justify-between p-5 border border-rule rounded-tile hover:shadow-sm transition-shadow">
                <div className="flex items-center gap-5">
                  <div className="p-3.5 bg-wash rounded-tile text-action border border-action/30">
                    <DocumentTextIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-ink text-lg">{rx.rxNumber}</h4>
                    <p className="text-sm text-muted mt-1">{t('patientPageUI.uploaded') || 'Uploaded:'} {rx.uploadedDate}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setViewingPrescription(rx)}
                  className="flex items-center gap-2 px-6 py-2.5 border border-action/30 text-action rounded-full text-sm font-semibold hover:bg-wash transition-colors"
                >
                  <EyeIcon className="w-4 h-4" />
                  {t('patientPageUI.viewBtn') || 'View'}
                </button>
              </div>
            ))}

            {activeTab === 'prescriptions' && selectedPatient.prescriptions.length === 0 && (
              <p className="text-muted py-4 text-center">{t('common.noData') || 'No data found'}</p>
            )}
          </div>
        </div>

        {/* Prescription record */}
        <Dialog
          open={Boolean(viewingPrescription)}
          onClose={() => setViewingPrescription(null)}
          title={viewingPrescription?.rxNumber ?? 'Prescription'}
          description={
            viewingPrescription
              ? `Uploaded ${viewingPrescription.uploadedDate}`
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
              <span className="text-[11px] text-muted">{t('patients.recordType', 'Record type')}</span>
              <span className="text-[12px] text-ink">{viewingPrescription?.type ?? 'not recorded'}</span>
            </div>

            {/* This used to render a made-up prescription: a invented clinic, two
                specific medicines with dosages and a fake signature - on a screen
                where a pharmacist decides whether to dispense. There is no scan URL
                on the record, so the honest thing is to say so. */}
            <div className="rounded-control bg-accent-wash px-2.5 py-2">
              <p className="text-[11.5px] leading-relaxed text-accent">
                {t(
                  'patients.noScanAttached',
                  'No scan is attached to this record. Only the reference and upload date are held.',
                )}
              </p>
            </div>

            <p className="text-[10.5px] leading-relaxed text-muted">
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
      <p className="text-[11.5px] text-muted">
        {t('patientPageUI.browseAllPatients', 'Browse all patients who ordered from your pharmacy.')}
      </p>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-tile rounded-tile shadow-sm border border-rule p-6 flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-muted mb-2 uppercase">{t('patients.totalPatients') || 'Total Patients'}</p>
            <p className="text-4xl font-black text-ink mb-3">{totalPatients}</p>
            <span className="inline-flex items-center rounded-md bg-canvas px-2.5 py-1 text-[10.5px] font-semibold text-muted">
              {t('patients.everyoneWhoOrdered', 'everyone who has ordered')}
            </span>
          </div>
          <div className="w-12 h-12 bg-wash rounded-tile flex items-center justify-center text-action">
            <UserGroupIcon className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-tile rounded-tile shadow-sm border border-rule p-6 flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-muted mb-2 uppercase">{t('patients.totalOrders') || 'Total Orders'}</p>
            <p className="text-4xl font-black text-ink mb-3">
              {patients.reduce((sum, p) => sum + p.totalOrders, 0)}
            </p>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-canvas text-muted">
              {t('patientPageUI.lifetime') || 'Lifetime'}
            </span>
          </div>
          <div className="grid h-12 w-12 place-items-center rounded-tile bg-wash text-action">
            <CalendarDaysIcon className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-tile rounded-tile shadow-sm border border-rule p-6 flex items-start justify-between">
          <div>
            <p className="text-sm font-semibold text-muted mb-2 uppercase">{t('patients.totalRevenue') || 'Total Revenue'}</p>
            <p className="text-4xl font-black text-ink mb-3">
              {patients.reduce((sum, p) => sum + p.totalSpent, 0).toLocaleString()} <span className="text-xl">RWF</span>
            </p>
            <span className="inline-flex items-center rounded-md bg-canvas px-2.5 py-1 text-[10.5px] font-semibold text-muted">
              {t('patients.lifetimeSpend', 'lifetime, all branches')}
            </span>
          </div>
          <div className="w-12 h-12 bg-wash rounded-tile flex items-center justify-center text-action">
            <CurrencyDollarIcon className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-tile rounded-tile shadow-sm border border-rule p-4 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full max-w-lg">
          <MagnifyingGlassIcon className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted" />
          <input
            type="text"
            placeholder={t('patients.searchPlaceholder') || 'Search patients by name, email or phone...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-tile border border-rule rounded-tile focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30 text-sm font-medium"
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
              className="flex items-center justify-center gap-2 px-5 py-3 border border-rule rounded-tile text-ink text-sm font-bold hover:bg-canvas w-full sm:w-auto transition-colors"
            >
              <AdjustmentsHorizontalIcon className="w-5 h-5" />
              {t('patientPageUI.filter') || 'Filter'}
              {filterStatus !== 'all' && <span className="ml-1 w-2 h-2 rounded-full bg-action"></span>}
            </button>
            {showFilterMenu && (
              <div className="absolute right-0 sm:left-0 sm:right-auto mt-2 w-48 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2">
                  <div className="text-xs font-bold text-muted uppercase px-3 py-2">Member Status</div>
                  <button onClick={() => { setFilterStatus('all'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'all' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>All Statuses</button>
                  <button onClick={() => { setFilterStatus('VIP'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'VIP' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>VIP Members</button>
                  <button onClick={() => { setFilterStatus('ACTIVE'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'ACTIVE' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Active Members</button>
                  <button onClick={() => { setFilterStatus('NEW'); setShowFilterMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${filterStatus === 'NEW' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>New Members</button>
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
              className="flex items-center justify-center gap-2 px-5 py-3 border border-rule rounded-tile text-ink text-sm font-bold hover:bg-canvas w-full sm:w-auto transition-colors"
            >
              <Bars3BottomRightIcon className="w-5 h-5" />
              {getSortLabel()}
            </button>
            {showSortMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-tile border border-rule rounded-tile shadow-sm z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2">
                  <div className="text-xs font-bold text-muted uppercase px-3 py-2">Sort By</div>
                  <button onClick={() => { setSortOrder('recent'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'recent' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Most Recent</button>
                  <button onClick={() => { setSortOrder('oldest'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'oldest' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Oldest</button>
                  <button onClick={() => { setSortOrder('spent-high'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'spent-high' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Highest Spent</button>
                  <button onClick={() => { setSortOrder('spent-low'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'spent-low' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Lowest Spent</button>
                  <button onClick={() => { setSortOrder('orders-high'); setShowSortMenu(false); }} className={`w-full text-left px-3 py-2 text-sm font-semibold rounded-control transition-colors ${sortOrder === 'orders-high' ? 'bg-wash text-action' : 'text-ink hover:bg-canvas'}`}>Most Orders</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Patients Table */}
      <div className="bg-tile rounded-tile shadow-sm border border-rule overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-tile text-muted font-bold border-b border-rule uppercase text-xs tracking-wider">
              <tr>
                <th className="px-6 py-5">{t('patientPageUI.patient') || 'PATIENT'}</th>
                <th className="px-6 py-5">{t('patientPageUI.contact') || 'CONTACT'}</th>
                <th className="px-6 py-5">{t('patientPageUI.orders') || 'ORDERS'}</th>
                <th className="px-6 py-5">{t('patientPageUI.lastOrder') || 'LAST ORDER'}</th>
                <th className="px-6 py-5">{t('patientPageUI.totalSpentTable') || 'TOTAL SPENT (RWF)'}</th>
                <th className="px-6 py-5">{t('patientPageUI.details') || 'DETAILS'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {filteredPatients.map((patient) => (
                <tr key={patient.id} className="hover:bg-canvas/50 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0 shadow-sm"
                        
                      >
                        {patient.firstName[0]}{patient.lastName[0]}
                      </div>
                      <div>
                        <p className="font-extrabold text-ink text-base">{patient.firstName} {patient.lastName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {patient.memberStatus === 'VIP' ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-wash border border-rule text-action font-bold">
                              {t('patientPageUI.statusVip') || 'VIP'}
                            </span>
                          ) : patient.memberStatus === 'NEW' ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-wash border border-action/30 text-action font-bold">
                              {t('patientPageUI.statusNew') || 'New'}
                            </span>
                          ) : null}
                          
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-wash border border-action/30 text-action-press font-bold">
                            {t('patientPageUI.statusActive') || 'Active'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-muted font-semibold">{patient.phone}</td>
                  <td className="px-6 py-5 font-black text-ink text-base">{patient.totalOrders}</td>
                  <td className="px-6 py-5 text-ink font-bold">{patient.lastOrderDate ? (new Date(patient.lastOrderDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) ) : ('—')} </td>
                  <td className="px-6 py-5 font-black text-action text-base">{patient.totalSpent.toLocaleString()}</td>
                  <td className="px-6 py-5">
                    <button 
                      onClick={() => setSelectedPatient(patient)}
                      className="text-action font-bold hover:text-ink transition-colors flex items-center gap-1 bg-wash px-3 py-1.5 rounded-full border border-action/30 hover:bg-wash"
                    >
                      {t('patientPageUI.viewDetailsTable') || 'View Details'}
                      <ChevronRightIcon className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
              
              {filteredPatients.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-muted">
                    {t('common.noData') || 'No patients found'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Footer */}
        {filteredPatients.length > 0 && (
          <div className="px-8 py-5 border-t border-rule flex items-center justify-between text-sm">
            <p className="text-muted">
              {t('patientPageUI.showing') || 'Showing'} <span className="font-bold text-ink">1-{filteredPatients.length}</span> {t('patientPageUI.of') || 'of'} <span className="font-bold text-ink">{patients.length}</span> patients
            </p>
            <div className="flex items-center gap-2">
              <button className="px-4 py-2 border border-rule rounded-tile text-muted hover:bg-canvas font-bold transition-colors">
                {t('patientPageUI.previous') || 'Previous'}
              </button>
              <button className="px-4 py-2 border border-action bg-wash text-action rounded-tile font-black transition-colors">1</button>
              <button className="px-4 py-2 border border-rule rounded-tile text-muted hover:bg-canvas font-bold transition-colors">
                {t('patientPageUI.next') || 'Next'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}