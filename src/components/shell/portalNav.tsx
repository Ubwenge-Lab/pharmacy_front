'use client';

import { useTranslation } from 'react-i18next';
import { roleLabel } from '@/lib/statusLabels';
import { hospitalRoleCaption } from '@/lib/hospital';
import {
  ArrowsRightLeftIcon,
  BellIcon,
  BuildingOffice2Icon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ChatBubbleLeftRightIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  Cog6ToothIcon,
  CreditCardIcon,
  CubeIcon,
  DocumentArrowUpIcon,
  DocumentCheckIcon,
  LockClosedIcon,
  MagnifyingGlassIcon,
  MapIcon,
  MapPinIcon,
  ServerStackIcon,
  SignalIcon,
  BellAlertIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  Squares2X2Icon,
  UserCircleIcon,
  UserGroupIcon,
  UserIcon,
  UsersIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import {
  BarChart2,
  Bell,
  CalendarDays,
  ClipboardList,
  Clock,
  DollarSign,
  LayoutDashboard,
  MessageSquare,
  Network,
  Package,
  Pill,
  Search,
  Settings,
  ShieldCheck,
  User,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import { useStaffIdentity } from '@/hooks/useStaffIdentity';
import { isPatientEnabled } from '@/lib/features';
import type { NavGroup, SidebarIdentity } from './AppSidebar';
import type { SidebarNav } from './AppShell';

/**
 * Navigation content for every portal. The frame is AppSidebar; this file is
 * the only place that says which destinations a role sees.
 */

type AuthUser = ReturnType<typeof useAuth>['user'];

function titleCase(value: string) {
  return value.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

function nameFromEmail(email?: string) {
  const local = (email ?? '').split('@')[0] ?? '';
  return local
    .split(/[._-]/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

function identityOf(user: AuthUser, roleLabel: string): SidebarIdentity {
  const profile = user?.profile as { firstName?: string; lastName?: string; name?: string } | undefined;
  const name =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || profile?.name || nameFromEmail(user?.email) || roleLabel;
  return { name, subtitle: roleLabel };
}

export function usePatientNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const groups: NavGroup[] = [
    { title: t('patientNav.overview', 'Overview'), items: [{ href: '/patient/dashboard', label: t('patientNav.dashboard', 'Dashboard'), icon: Squares2X2Icon }] },
    {
      title: t('patientNav.care', 'Care'),
      items: [
        { href: '/patient/find', label: t('patientNav.find', 'Find medicine'), icon: MagnifyingGlassIcon },
        { href: '/patient/search', label: t('patientNav.pharmacies', 'Pharmacies'), icon: MapPinIcon },
        { href: '/patient/orders', label: t('patientNav.orders', 'Orders'), icon: ClipboardDocumentListIcon },
        { href: '/patient/prescriptions', label: t('rxPatient.nav', 'Prescriptions'), icon: DocumentTextIcon },
        { href: '/patient/appointments', label: t('patientNav.appointments', 'Appointments'), icon: CalendarDaysIcon },
        { href: '/patient/cart', label: t('patientNav.cart', 'Cart'), icon: ShoppingCartIcon },
        { href: '/patient/messages', label: t('patientNav.messages', 'Messages'), icon: ChatBubbleLeftRightIcon },
      ],
    },
    {
      title: t('patientNav.account', 'Account'),
      items: [
        { href: '/patient/notifications', label: t('patientNav.notifications', 'Notifications'), icon: BellIcon },
        { href: '/patient/profile', label: t('patientNav.profile', 'Profile'), icon: UserCircleIcon },
      ],
    },
  ];
  return {
    portalLabel: t('ptPatientTopbar.patientPortal', 'Patient portal'),
    homeHref: '/patient/dashboard',
    groups,
    identity: identityOf(user, t('ptPatientTopbar.patient', 'Patient')),
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

export function usePharmacyNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const groups: NavGroup[] = [
    {
      title: t('pharmacyOwner.groupToday', 'Today'),
      items: [
        { href: '/pharmacy/dashboard', icon: Squares2X2Icon, label: t('pharmacyOwner.dashboard', 'Dashboard') },
        { href: '/pharmacy/orders', icon: ClipboardDocumentListIcon, label: t('pharmacyOwner.orderOverview', 'Orders') },
        { href: '/pharmacy/notifications', icon: BellIcon, label: t('pharmacyOwner.notifications', 'Notifications') },
      ],
    },
    {
      title: t('pharmacyOwner.groupOperation', 'Operation'),
      items: [
        { href: '/pharmacy/branches', icon: BuildingOffice2Icon, label: t('pharmacyOwner.branchManagement', 'Branches') },
        { href: '/pharmacy/map', icon: MapIcon, label: t('pharmacyOwner.branchMap', 'Branch map') },
        { href: '/pharmacy/inventory', icon: CubeIcon, label: t('pharmacyOwner.inventory', 'Inventory') },
        {
          href: '/pharmacy/patients',
          icon: UsersIcon,
          label: t('pharmacyOwner.patients', 'Patients'),
          badge: isPatientEnabled() ? undefined : t('common.soon', 'Soon'),
        },
      ],
    },
    {
      title: t('pharmacyOwner.groupBusiness', 'Business'),
      items: [
        { href: '/pharmacy/analytics', icon: ChartBarIcon, label: t('pharmacyOwner.analytics', 'Analytics') },
        { href: '/pharmacy/leave', icon: CalendarDaysIcon, label: t('pharmacyOwner.leave', 'Leave') },
      ],
    },
    {
      title: t('pharmacyOwner.groupAccount', 'Account'),
      items: [
        { href: '/pharmacy/verification', icon: ShieldCheckIcon, label: t('verification.nav', 'Verification') },
        { href: '/pharmacy/profile', icon: UserCircleIcon, label: t('pharmacyOwner.profile', 'Profile') },
      ],
    },
  ];
  return {
    portalLabel: t('pharmacyOwner.portal', 'Pharmacy portal'),
    homeHref: '/pharmacy/dashboard',
    groups,
    identity: identityOf(user, t('pharmacyOwner.ownerRole', 'Pharmacy owner')),
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

export function useBranchNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const identity = useStaffIdentity();
  const isManager = user?.role === 'BRANCH_MANAGER';
  const groups: NavGroup[] = [
    {
      title: t('staff.groupOverview', 'Overview'),
      items: isManager ? [{ href: '/branch/dashboard', icon: Squares2X2Icon, label: t('branch.dashboard', 'Dashboard') }] : [],
    },
    {
      title: t('branch.groupCounter', 'Counter'),
      items: [
        { href: '/branch/pos', icon: ShoppingCartIcon, label: t('branch.posSale', 'POS sale') },
        { href: '/branch/prescription-upload', icon: DocumentArrowUpIcon, label: t('branch.uploadRx', 'Upload Rx') },
        { href: '/branch/prescriptions', icon: ClipboardDocumentCheckIcon, label: t('branch.rxQueue', 'Rx queue') },
      ],
    },
    {
      title: t('branch.groupManagement', 'Management'),
      items: isManager
        ? [
            { href: '/branch/staff', icon: UsersIcon, label: t('branch.staff', 'Staff') },
            { href: '/branch/attendance', icon: ClockIcon, label: t('branch.attendance', 'Attendance') },
            { href: '/branch/leave', icon: CalendarDaysIcon, label: t('staffLeave.branchTitle', 'Leave') },
            { href: '/branch/analytics', icon: ChartBarIcon, label: t('branch.analytics', 'Analytics') },
            { href: '/branch/inventory', icon: CubeIcon, label: t('branch.inventory', 'Inventory') },
            { href: '/branch/transfers', icon: ArrowsRightLeftIcon, label: t('branch.transfers', 'Transfers') },
            { href: '/branch/map', icon: MapIcon, label: t('branch.networkMap', 'Network map') },
            { href: '/branch/verification', icon: ShieldCheckIcon, label: t('verification.nav', 'Verification') },
          ]
        : [],
    },
    {
      title: t('staff.groupAccount', 'Account'),
      items: [{ href: '/branch/change-password', icon: LockClosedIcon, label: t('branch.changePassword', 'Password') }],
    },
  ];
  return {
    portalLabel: isManager ? t('branch.portal', 'Branch portal') : t('branch.counter', 'Counter'),
    homeHref: isManager ? '/branch/dashboard' : '/branch/pos',
    groups,
    identity: { name: identity.name, subtitle: roleLabel(t, user?.role, titleCase(user?.role ?? '')), initials: identity.initials },
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

export function useStaffNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { can } = useStaffPermissions();
  const identity = useStaffIdentity();
  const isCashier = user?.role === 'CASHIER';
  const groups: NavGroup[] = [
    { title: t('staff.groupOverview', 'Overview'), items: [{ href: '/staff/dashboard', icon: Squares2X2Icon, label: t('staff.counter', 'Counter') }] },
    {
      title: t('staff.groupWork', 'Work'),
      items: [
        ...(isCashier && (can('VIEW_PAYMENTS') || can('PROCESS_PAYMENTS'))
          ? [{ href: '/staff/orders', icon: CreditCardIcon, label: t('cashier.paymentsNav', 'Payments') }]
          : []),
        ...(!isCashier && can('VIEW_PRESCRIPTIONS')
          ? [{ href: '/staff/prescriptions', icon: ClipboardDocumentListIcon, label: t('staff.prescriptions', 'Prescriptions') }]
          : []),
        ...(can('VIEW_INVENTORY') ? [{ href: '/staff/inventory', icon: CubeIcon, label: t('staff.inventory', 'Inventory') }] : []),
        { href: '/staff/attendance', icon: ClockIcon, label: t('staff.attendance', 'Attendance') },
        { href: '/staff/leave', icon: CalendarDaysIcon, label: t('staffLeave.title', 'Leave') },
      ],
    },
    {
      title: t('staff.groupAccount', 'Account'),
      items: [
        { href: '/staff/profile', icon: UserIcon, label: t('staff.profile', 'Profile') },
        { href: '/staff/change-password', icon: LockClosedIcon, label: t('staff.changePassword', 'Password') },
      ],
    },
  ];
  return {
    portalLabel: t('topbar.staffPortal', 'Staff portal'),
    homeHref: '/staff/dashboard',
    groups,
    identity: { name: identity.name, subtitle: identity.role, initials: identity.initials },
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

export function useSuperAdminNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const groups: NavGroup[] = [
    { title: t('adminShell.overview', 'Overview'), items: [{ href: '/super-admin/dashboard', label: t('adminShell.dashboard', 'Dashboard'), icon: Squares2X2Icon }] },
    {
      title: t('adminShell.platform', 'Platform'),
      items: [
        { href: '/super-admin/pharmacies', label: t('superAdmin.pharmacies'), icon: BuildingStorefrontIcon },
        { href: '/super-admin/hospitals', label: t('pendingApps.navHospitals', 'Hospitals'), icon: BuildingOffice2Icon },
        { href: '/super-admin/branches', label: t('pendingApps.navBranches', 'Branches'), icon: BuildingOffice2Icon },
        { href: '/super-admin/patients', label: t('superAdmin.patients'), icon: UserGroupIcon },
        { href: '/super-admin/analytics', label: t('superAdmin.analytics'), icon: ChartBarIcon },
        { href: '/super-admin/map', label: t('superAdmin.pharmacyMap'), icon: MapPinIcon },
        { href: '/super-admin/verification', label: t('verification.queueNav', 'Verification queue'), icon: DocumentCheckIcon },
      ],
    },
    {
      title: t('adminShell.account', 'Account'),
      items: [
        { href: '/super-admin/notifications', label: t('common.notifications'), icon: BellIcon },
        { href: '/super-admin/profile', label: t('common.profile'), icon: UserCircleIcon },
      ],
    },
  ];
  return {
    portalLabel: t('adminShell.roleSuper', 'Super admin'),
    homeHref: '/super-admin/dashboard',
    groups,
    identity: identityOf(user, t('adminShell.roleSuper', 'Super admin')),
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

export function useSystemAdminNav(): SidebarNav {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const groups: NavGroup[] = [
    { title: t('adminShell.overview', 'Overview'), items: [{ href: '/system-admin/dashboard', label: t('adminShell.dashboard', 'Dashboard'), icon: Squares2X2Icon }] },
    {
      title: t('sysAdmin.nav.maintenance', 'Maintenance'),
      items: [
        { href: '/system-admin/platform', label: t('sysAdmin.nav.platform', 'Platform health'), icon: SignalIcon },
        { href: '/system-admin/push-check', label: t('sysAdmin.nav.pushCheck', 'Push check'), icon: BellAlertIcon },
        { href: '/system-admin/health', label: t('sysAdmin.nav.health', 'System health'), icon: ServerStackIcon },
        { href: '/system-admin/setup-check', label: t('sysAdmin.nav.setup', 'Setup check'), icon: ClipboardDocumentCheckIcon },
        { href: '/system-admin/usage', label: t('sysAdmin.nav.usage', 'Usage'), icon: ChartBarIcon },
        { href: '/system-admin/errors', label: t('sysAdmin.nav.errors', 'Error lookup'), icon: MagnifyingGlassIcon },
      ],
    },
    {
      title: t('adminShell.platform', 'Platform'),
      items: [
        { href: '/system-admin/audit-logs', label: t('sysAdmin.nav.audit', 'Audit logs'), icon: ShieldCheckIcon },
        { href: '/system-admin/users', label: t('sysAdmin.nav.users', 'User management'), icon: UsersIcon },
      ],
    },
    { title: t('adminShell.account', 'Account'), items: [{ href: '/system-admin/settings', label: t('sysAdmin.nav.settings', 'Settings'), icon: Cog6ToothIcon }] },
  ];
  return {
    portalLabel: t('adminShell.roleSystem', 'System admin'),
    homeHref: '/system-admin/dashboard',
    groups,
    identity: identityOf(user, t('adminShell.roleSystem', 'System admin')),
    onSignOut: logout,
    signOutLabel: t('common.logout', 'Sign out'),
  };
}

type HospitalPortal = 'doctor' | 'admin' | 'nurse' | 'receptionist';

type HospitalItem = { href: string; icon: NavGroup['items'][number]['icon']; labelKey: string };

const HOSPITAL_NAV: Record<HospitalPortal, HospitalItem[]> = {
  doctor: [
    { href: '/hospital/doctor/dashboard', icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
    { href: '/hospital/doctor/appointments', icon: CalendarDays, labelKey: 'hospital.appointments' },
    { href: '/hospital/doctor/consultations', icon: ClipboardList, labelKey: 'hospital.consultations' },
    { href: '/hospital/doctor/patient', icon: Users, labelKey: 'hospital.patients' },
    { href: '/hospital/doctor/schedule', icon: Clock, labelKey: 'hospital.schedule' },
    { href: '/hospital/doctor/messages', icon: MessageSquare, labelKey: 'hospital.messages' },
    { href: '/hospital/doctor/prescription', icon: Pill, labelKey: 'hospital.prescriptions' },
    { href: '/hospital/doctor/settings', icon: Settings, labelKey: 'hospital.settings' },
  ],
  admin: [
    { href: '/hospital/admin/dashboard', icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
    { href: '/hospital/admin/staff', icon: UserCog, labelKey: 'hospital.staffManagement' },
    { href: '/hospital/admin/departments', icon: Network, labelKey: 'hospital.departments' },
    { href: '/hospital/admin/appointments', icon: CalendarDays, labelKey: 'hospital.appointments' },
    { href: '/hospital/admin/schedule', icon: Bell, labelKey: 'hospital.schedule' },
    { href: '/hospital/admin/finance', icon: DollarSign, labelKey: 'hospital.finance' },
    { href: '/hospital/admin/inventory', icon: Package, labelKey: 'hospital.inventoryProcurement' },
    { href: '/hospital/admin/reports', icon: BarChart2, labelKey: 'hospital.reports' },
    { href: '/hospital/admin/verification', icon: ShieldCheck, labelKey: 'verification.nav' },
    { href: '/hospital/admin/settings', icon: Settings, labelKey: 'hospital.settings' },
  ],
  nurse: [
    { href: '/hospital/nurse/dashboard', icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
    { href: '/hospital/nurse/schedule', icon: Clock, labelKey: 'hospital.schedule' },
    { href: '/hospital/nurse/patients', icon: Users, labelKey: 'hospital.patients' },
    { href: '/hospital/nurse/vitals', icon: ClipboardList, labelKey: 'hospital.vitalsAssessments' },
    { href: '/hospital/nurse/medications', icon: Pill, labelKey: 'hospital.medicationAdministration' },
    { href: '/hospital/nurse/notes', icon: MessageSquare, labelKey: 'hospital.nursingNotes' },
    { href: '/hospital/nurse/messages', icon: MessageSquare, labelKey: 'hospital.messages' },
    { href: '/hospital/nurse/settings', icon: Settings, labelKey: 'hospital.settings' },
  ],
  receptionist: [
    { href: '/hospital/receptionist/dashboard', icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
    { href: '/hospital/receptionist/appointment-list', icon: CalendarDays, labelKey: 'hospital.appointments' },
    { href: '/hospital/receptionist/checkingQueue', icon: Clock, labelKey: 'hospital.checkingQueue' },
    { href: '/hospital/receptionist/patient-list', icon: ClipboardList, labelKey: 'hospital.patientList' },
    { href: '/hospital/receptionist/patient-registration', icon: Search, labelKey: 'hospital.patientRegistration' },
    { href: '/hospital/receptionist/walkin-registration', icon: UserPlus, labelKey: 'hospital.walkinRegistration' },
    { href: '/hospital/receptionist/leave-request', icon: Users, labelKey: 'hospital.leaveRequest' },
    { href: '/hospital/receptionist/notifications', icon: Bell, labelKey: 'common.notifications' },
    { href: '/hospital/receptionist/profile', icon: User, labelKey: 'hospital.profile' },
    { href: '/hospital/receptionist/change-password', icon: UserCog, labelKey: 'common.changePassword' },
  ],
};

const HOSPITAL_PORTAL_KEY: Record<HospitalPortal, string> = {
  doctor: 'hospital.doctorPortal',
  admin: 'hospital.adminPortal',
  nurse: 'hospital.nursePortal',
  receptionist: 'hospital.receptionistPortal',
};

function hospitalGroupOf(href: string): 'Overview' | 'Clinic' | 'Account' {
  if (href.endsWith('/dashboard')) return 'Overview';
  if (/settings|notifications|profile|change-password|verification/.test(href)) return 'Account';
  return 'Clinic';
}

export function useHospitalNav(portal: HospitalPortal, who: { userName: string; roleLabel: string }): SidebarNav {
  const { logout } = useAuth();
  const { t } = useTranslation();
  const byGroup = new Map<string, NavGroup>();
  for (const item of HOSPITAL_NAV[portal]) {
    const key = hospitalGroupOf(item.href);
    if (!byGroup.has(key)) byGroup.set(key, { title: t(`hospital.group_${key}`, key), items: [] });
    byGroup.get(key)!.items.push({ href: item.href, icon: item.icon, label: t(item.labelKey) });
  }
  return {
    portalLabel: t(HOSPITAL_PORTAL_KEY[portal]),
    homeHref: HOSPITAL_NAV[portal][0].href,
    groups: Array.from(byGroup.values()),
    identity: { name: who.userName, subtitle: hospitalRoleCaption(t, who.roleLabel) },
    onSignOut: logout,
    signOutLabel: t('hospital.signOut', 'Sign out'),
  };
}
