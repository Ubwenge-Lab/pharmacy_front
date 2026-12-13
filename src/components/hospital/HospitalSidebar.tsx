'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  UserCog,
  Clock,
  Bell,
  MessageSquare,
  Pill,
  Settings,
  DollarSign,
  Network,
  Package,
  BarChart2,
  LogOut,
  X,
  User,
  Search,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';


const DOCTOR_NAV = [
  { href: '/hospital/doctor/dashboard',     icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
  { href: '/hospital/doctor/appointments',  icon: CalendarDays,    labelKey: 'hospital.appointments' },
  { href: '/hospital/doctor/consultations', icon: ClipboardList,   labelKey: 'hospital.consultations' },
  { href: '/hospital/doctor/patient',       icon: Users,           labelKey: 'hospital.patients' },
  { href: '/hospital/doctor/schedule',      icon: Clock,           labelKey: 'hospital.schedule' },
  { href: '/hospital/doctor/messages',      icon: MessageSquare,   labelKey: 'hospital.messages' },
  { href: '/hospital/doctor/prescription',  icon: Pill,            labelKey: 'hospital.prescriptions' },
  { href: '/hospital/doctor/settings',      icon: Settings,        labelKey: 'hospital.settings' },
];

const ADMIN_NAV = [
  { href: '/hospital/admin/dashboard',    icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
  { href: '/hospital/admin/staff',        icon: UserCog,         labelKey: 'hospital.staffManagement' },
  { href: '/hospital/admin/departments',  icon: Network,         labelKey: 'hospital.departments' },
  { href: '/hospital/admin/appointments', icon: CalendarDays,    labelKey: 'hospital.appointments' },
  { href: '/hospital/admin/schedule',     icon: Bell,            labelKey: 'hospital.schedule' },
  { href: '/hospital/admin/finance',      icon: DollarSign,      labelKey: 'hospital.finance' },
  { href: '/hospital/admin/inventory',    icon: Package,         labelKey: 'hospital.inventoryProcurement' },
  { href: '/hospital/admin/reports',      icon: BarChart2,       labelKey: 'hospital.reports' },
  { href: '/hospital/admin/settings',     icon: Settings,        labelKey: 'hospital.settings' },
];

const NURSE_NAV = [
  { href: '/hospital/nurse/dashboard',   icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
  { href: '/hospital/nurse/schedule',    icon: Clock,           labelKey: 'hospital.schedule' },
  { href: '/hospital/nurse/patients',    icon: Users,           labelKey: 'hospital.patients' },
  { href: '/hospital/nurse/vitals',      icon: ClipboardList,   labelKey: 'hospital.vitalsAssessments' },
  { href: '/hospital/nurse/medications', icon: Pill,            labelKey: 'hospital.medicationAdministration' },
  { href: '/hospital/nurse/notes',       icon: MessageSquare,   labelKey: 'hospital.nursingNotes' },
  { href: '/hospital/nurse/messages',    icon: MessageSquare,   labelKey: 'hospital.messages' },
  { href: '/hospital/nurse/settings',    icon: Settings,        labelKey: 'hospital.settings' },
];

const RECEPTIONIST_NAV = [
  { href: '/hospital/receptionist/dashboard',            icon: LayoutDashboard, labelKey: 'hospital.dashboard' },
  { href: '/hospital/receptionist/appointment-list',     icon: CalendarDays,    labelKey: 'hospital.appointments' },
  { href: '/hospital/receptionist/checkingQueue',        icon: Clock,           labelKey: 'hospital.checkingQueue' },
  { href: '/hospital/receptionist/patient-list',          icon: ClipboardList,   labelKey: 'hospital.patientList' },
  { href: '/hospital/receptionist/patient-registration', icon: Search,          labelKey: 'hospital.patientRegistration' },
  { href: '/hospital/receptionist/walkin-registration',  icon: UserPlus,        labelKey: 'hospital.walkinRegistration' },
  { href: '/hospital/receptionist/leave-request',        icon: Users,           labelKey: 'hospital.leaveRequest' },
  { href: '/hospital/receptionist/notifications',        icon: Bell,            labelKey: 'common.notifications' },
  { href: '/hospital/receptionist/profile',              icon: User,            labelKey: 'hospital.profile' },
  { href: '/hospital/receptionist/change-password',      icon: UserCog,         labelKey: 'common.changePassword' },
];

const PORTAL_LABEL_KEY: Record<'doctor' | 'admin' | 'nurse' | 'receptionist', string> = {
  doctor:       'hospital.doctorPortal',
  admin:        'hospital.adminPortal',
  nurse:        'hospital.nursePortal',
  receptionist: 'hospital.receptionistPortal',
};

interface Props {
  portalType: 'doctor' | 'admin' | 'nurse' | 'receptionist';
  open?: boolean;
  onClose?: () => void;
}

function groupOf(href: string): string {
  if (href.endsWith('/dashboard')) return 'Overview';
  if (href.includes('settings') || href.includes('notifications')) return 'Account';
  return 'Clinic';
}

export default function HospitalSidebar({ portalType, open = false, onClose }: Props) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const { t } = useTranslation();

  const nav =
    portalType === 'doctor'       ? DOCTOR_NAV :
    portalType === 'nurse'        ? NURSE_NAV :
    portalType === 'receptionist' ? RECEPTIONIST_NAV :
    ADMIN_NAV;

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-[236px] flex-col border-r border-rule bg-tile transition-transform duration-300 ${
        open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      {/* Brand: full lockup in the mobile drawer, mark only on the rail */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-rule px-4 lg:justify-center lg:px-0">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-control bg-action font-display text-[13px] text-white">
          E
        </span>
        <span className="ml-2 min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-ink">E-Vuze</span>
          <span className="block truncate text-[10px] text-muted">{t(PORTAL_LABEL_KEY[portalType])}</span>
        </span>
        <button
          onClick={onClose}
          className="rounded-control p-1.5 text-muted hover:bg-canvas"
          aria-label={t('common.close', 'Close')}
        >
          <X size={16} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {nav.map(({ href, icon: Icon, labelKey }, index) => {
          const active = isActive(href);
          const label = t(labelKey);
          const group = groupOf(href);
          const prevGroup = index > 0 ? groupOf(nav[index - 1].href) : null;
          return (
            <div key={href}>
              {group !== prevGroup && (
                <p className="px-4 pb-1 pt-3 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                  {t(`hospital.group_${group}`, group)}
                </p>
              )}
              <Link
                href={href}
                onClick={onClose}
                title={label}
                className={`mx-2 flex items-center gap-2.5 rounded-control px-2.5 py-2 text-[12px] transition-colors ${
                  active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{label}</span>
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-rule px-3 py-3">
        <button
          onClick={logout}
          title={t('hospital.signOut', 'Sign out')}
          aria-label={t('hospital.signOut', 'Sign out')}
          className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-ink lg:justify-center lg:px-0"
        >
          <LogOut size={17} className="shrink-0" />
          <span className="truncate lg:hidden">{t('hospital.signOut', 'Sign out')}</span>
        </button>
      </div>
    </aside>
  );
}
