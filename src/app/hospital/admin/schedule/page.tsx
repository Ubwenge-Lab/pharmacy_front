'use client';

import { appointmentInstant, formatKigaliTime, kigaliDayKey } from '@/lib/time';
import { tr } from '@/lib/tr';
import { useEffect, useMemo, useState } from 'react';
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  addDays,
  addWeeks,
  subWeeks,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  format,
} from 'date-fns';
import { ChevronLeftIcon, ChevronRightIcon, VideoCameraIcon, UserIcon } from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { btnGhost, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

// GET /hospitals/:id/doctors row
interface BackendDoctor {
  id: string;
  firstName: string | null;
  lastName: string | null;
  specialization: string;
}

// GET /appointments (HOSPITAL_ADMIN-scoped) row
interface BackendAppointment {
  id: string;
  date: string;
  startsAt?: string;
  status: string;
  type?: string;
  doctorId: string;
  patient: { firstName: string; lastName: string };
  doctor: { id: string; firstName: string | null; lastName: string | null } | null;
}

// Deterministic colour per doctor id, same idea as the old mock's
// DOCTOR_COLORS lookup, but generated instead of hand-listed so it works for
// any real doctor id.
const PALETTE = ['#1F5D4C', '#B4552D', '#8A6A1F', '#17463A'];
function colorForDoctor(doctorId: string) {
  let hash = 0;
  for (let i = 0; i < doctorId.length; i++) hash = (hash * 31 + doctorId.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16];

function hourLabel(h: number) {
  const period = h < 12 ? 'AM' : 'PM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display} ${period}`;
}

function doctorName(doc: { firstName: string | null; lastName: string | null } | null | undefined) {
  if (!doc) return tr('hosA.unassigned', 'Unassigned');
  const name = [doc.firstName, doc.lastName].filter(Boolean).join(' ');
  return name ? tr('hosC.drV', 'Dr. {{v}}', { v: name }) : tr('hosA.unassigned', 'Unassigned');
}

function MiniCalendar({ selected, onSelect }: { selected: Date; onSelect: (d: Date) => void }) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(selected);
  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  return (
  <div>
  <div className="flex items-center justify-between mb-2">
  <span className="text-[14px] font-semibold text-ink">{format(month, 'MMMM yyyy')}</span>
  <div className="flex items-center gap-1">
  <button onClick={() => setMonth(subMonths(month, 1))} aria-label={t('hosA.previousMonth', 'Previous month')} className="rounded p-1 hover:bg-canvas">
  <ChevronLeftIcon className="w-3.5 h-3.5 text-muted" />
  </button>
  <button onClick={() => setMonth(addMonths(month, 1))} aria-label={t('hosA.nextMonth', 'Next month')} className="rounded p-1 hover:bg-canvas">
  <ChevronRightIcon className="w-3.5 h-3.5 text-muted" />
  </button>
  </div>
  </div>
  <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-muted mb-1">
  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
  </div>
  <div className="grid grid-cols-7 gap-y-1 text-center text-[12px]">
  {days.map((day) => {
  const muted = !isSameMonth(day, month);
  const sel = isSameDay(day, selected);
  const today = format(day, 'yyyy-MM-dd') === kigaliDayKey();
  return (
  <button
  key={day.toISOString()}
  onClick={() => onSelect(day)}
  className={`w-6 h-6 mx-auto rounded-full flex items-center justify-center transition-colors ${
  sel ? 'bg-action font-semibold text-white'
  : today ? 'font-semibold text-action'
  : muted ? 'text-muted'
  : 'text-muted hover:bg-canvas'
  }`}
  >
  {format(day, 'd')}
  </button>
  );
  })}
  </div>
  </div>
  );
}

export default function HospitalAdminSchedulePage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'WEEK' | 'MONTH'>('WEEK');

  const [doctors, setDoctors] = useState<BackendDoctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>(null);
  const [doctorSearch, setDoctorSearch] = useState('');

  const [appointments, setAppointments] = useState<BackendAppointment[]>([]);
  const [apptsLoading, setApptsLoading] = useState(true);

  // GET /doctors/:doctorId/slots?date=YYYY-MM-DD for the selected doctor and
  // the currently-selected calendar day. NOTE: this returns *available*
  // (bookable) slots, not existing bookings — a genuinely different thing
  // from the hourly grid below, which shows real appointments. See
  // src/docs/HOSPITAL_FRONTEND_BACKEND_GAPS.md (Gap SC-1) for why these are
  // kept as two separate panels rather than merged into one, and why month
  // view doesn't use this endpoint at all (it has no date-range mode, only
  // a single date per call).
  const [openSlots, setOpenSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState(false);

  useEffect(() => {
  if (!hospitalId) { setDoctorsLoading(false); setApptsLoading(false); return; }
  api.get<BackendDoctor[]>(`/hospitals/${hospitalId}/doctors`)
  .then(res => setDoctors(Array.isArray(res.data) ? res.data : []))
  .catch(() => setDoctors([]))
  .finally(() => setDoctorsLoading(false));

  api.get<BackendAppointment[]>('/appointments')
  .then(res => setAppointments(Array.isArray(res.data) ? res.data : []))
  .catch(() => setAppointments([]))
  .finally(() => setApptsLoading(false));
  }, [hospitalId]);

  useEffect(() => {
  if (!selectedDoctorId) { setOpenSlots([]); return; }
  setSlotsLoading(true);
  setSlotsError(false);
  api.get(`/doctors/${selectedDoctorId}/slots`, { params: { date: format(currentDate, 'yyyy-MM-dd') } })
  .then(res => setOpenSlots(Array.isArray(res.data?.slots) ? res.data.slots : []))
  .catch(() => setSlotsError(true))
  .finally(() => setSlotsLoading(false));
  }, [selectedDoctorId, currentDate]);

  const filteredDoctors = useMemo(
  () => doctors.filter(d => doctorName(d).toLowerCase().includes(doctorSearch.toLowerCase())),
  [doctors, doctorSearch]
  );

  const visibleAppointments = useMemo(
  () => selectedDoctorId ? appointments.filter(a => a.doctorId === selectedDoctorId) : appointments,
  [appointments, selectedDoctorId]
  );

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const monthDays = eachDayOfInterval({ start: startOfMonth(currentDate), end: endOfMonth(currentDate) });

  const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
  const entriesAt = (d: Date, hour: number) =>
  visibleAppointments.filter((a) => {
  const at = appointmentInstant(a);
  return !!at && kigaliDayKey(at) === dayKey(d) && Number(formatKigaliTime(at).slice(0, 2)) === hour;
  });
  const entriesForDay = (d: Date) => visibleAppointments.filter((a) => kigaliDayKey(appointmentInstant(a)) === dayKey(d));

  const typeMeta = (type?: string) =>
  type === 'ONLINE'
  ? { label: t('hosA.videoCall', 'Video call'), Icon: VideoCameraIcon }
  : { label: t('hosA.inPerson', 'In person'), Icon: UserIcon };

  const goPrev = () => viewMode === 'WEEK' ? setCurrentDate(subWeeks(currentDate, 1)) : setCurrentDate(subMonths(currentDate, 1));
  const goNext = () => viewMode === 'WEEK' ? setCurrentDate(addWeeks(currentDate, 1)) : setCurrentDate(addMonths(currentDate, 1));

  const periodLabel = viewMode === 'WEEK' ? `${format(weekDays[0], 'MMM d')} - ${format(weekDays[6], 'MMM d, yyyy')}` : format(currentDate, 'MMMM yyyy');
  const periodCount = visibleAppointments.filter((a) => {
    const key = kigaliDayKey(appointmentInstant(a));
    return viewMode === 'WEEK' ? key >= dayKey(weekDays[0]) && key <= dayKey(weekDays[6]) : key.slice(0, 7) === format(currentDate, 'yyyy-MM');
  }).length;
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosA.hospitalAdminSchedule', 'Hospital admin - schedule')}
        title={t('hosA.schedule', 'Schedule')}
        lede={t('hosA.bookedAppointmentsByDayAnd', 'Booked appointments by day and hour, for every doctor or one at a time.')}
        facts={[
          { label: viewMode === 'WEEK' ? t('hosA.thisWeek', 'This week') : t('hosA.thisMonth', 'This month'), value: apptsLoading ? '-' : `${periodCount} appointments` },
          { label: t('hosA.doctors', 'Doctors'), value: doctorsLoading ? '-' : String(doctors.length) },
          { label: t('hosA.showing', 'Showing'), value: selectedDoctor ? doctorName(selectedDoctor) : t('hosA.allDoctors', 'All doctors') },
          { label: t('hosA.period', 'Period'), value: periodLabel },
        ]}
        actions={<button onClick={() => setCurrentDate(new Date())} className={btnGhost}>{t('hosA.today', 'Today')}</button>}
      />

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2">
          <div className="flex items-center gap-1.5">
            {(['WEEK', 'MONTH'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`min-h-[44px] rounded-full border px-3 text-[12px] sm:min-h-0 sm:px-2.5 sm:py-1 ${viewMode === m ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'}`}
              >
                {m === 'WEEK' ? t('hosA.week', 'Week') : t('hosA.month', 'Month')}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={goPrev} aria-label={t('hosA.previousPeriod', 'Previous period')} className={`${btnGhost} !px-2.5`}><ChevronLeftIcon className="h-3.5 w-3.5" /></button>
            <span className="min-w-[150px] text-center text-[14px] font-semibold tabular-nums text-ink">{periodLabel}</span>
            <button onClick={goNext} aria-label={t('hosA.nextPeriod', 'Next period')} className={`${btnGhost} !px-2.5`}><ChevronRightIcon className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row">
          <aside className="w-full shrink-0 space-y-4 border-b border-rule p-4 lg:w-60 lg:border-b-0 lg:border-r">
            <MiniCalendar selected={currentDate} onSelect={setCurrentDate} />

            <div>
              <label htmlFor="sched-doctor-search" className={label}>{t('hosA.doctors', 'Doctors')}</label>
              <input
                id="sched-doctor-search"
                type="text"
                placeholder={t('hosA.searchDoctors', 'Search doctors')}
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                className={field}
              />
              <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                <button
                  onClick={() => setSelectedDoctorId(null)}
                  className={`min-h-[44px] w-full rounded-control px-2 py-1.5 text-left text-[12px] font-semibold transition-colors sm:min-h-0 ${!selectedDoctorId ? 'bg-wash text-action' : 'text-muted hover:bg-canvas'}`}
                >
                  {t('hosA.allDoctors', 'All doctors')}
                </button>
                {doctorsLoading ? (
                  Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-6 animate-pulse rounded bg-canvas" />)
                ) : filteredDoctors.length === 0 ? (
                  <p className="px-2 text-[12px] text-muted">{t('hosA.noDoctorsRecordedForThis', 'No doctors recorded for this hospital.')}</p>
                ) : filteredDoctors.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDoctorId(d.id)}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-[12px] transition-colors sm:min-h-0 ${selectedDoctorId === d.id ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas'}`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorForDoctor(d.id) }} />
                    <span className="truncate">{doctorName(d)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* GET /doctors/:doctorId/slots: availability, not bookings */}
            {selectedDoctorId && (
              <div>
                <p className={label}>{t('hosA.openSlotsFormat', { defaultValue: 'Open slots - {{format}}', format: format(currentDate, 'MMM d') })}</p>
                <div className="mt-1.5">
                  {slotsLoading ? (
                    <div className="h-6 animate-pulse rounded bg-canvas" />
                  ) : slotsError ? (
                    <p className="text-[12px] text-alert">{t('hosA.openSlotsDidNotLoad', 'Open slots did not load.')}</p>
                  ) : openSlots.length === 0 ? (
                    <p className="text-[12px] text-muted">{t('hosA.noOpenSlotsThisDay', 'No open slots this day.')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {openSlots.map((s) => (
                        <span key={s} className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action-press">{s}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>

          <div className="min-w-0 flex-1 overflow-x-auto" tabIndex={0} role="region" aria-label={t('hosA.appointmentsCalendar', 'Appointments calendar')}>
            {apptsLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-8 animate-pulse rounded bg-canvas" />)}
              </div>
            ) : viewMode === 'WEEK' ? (
              <div className="min-w-[640px]">
                <div className="grid border-b border-rule" style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
                  <div className="py-2" />
                  {weekDays.map((day) => {
                    const todayCol = dayKey(day) === kigaliDayKey();
                    return (
                      <div key={day.toISOString()} className="flex items-center justify-center gap-1.5 border-l border-rule py-2 text-center">
                        <span className={`text-[12px] font-semibold uppercase tracking-[0.12em] ${todayCol ? 'text-action' : 'text-muted'}`}>{format(day, 'EEE')}</span>
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[14px] font-semibold ${todayCol ? 'bg-action text-white' : 'text-ink'}`}>{format(day, 'd')}</span>
                      </div>
                    );
                  })}
                </div>
                {HOURS.map((hour) => (
                  <div key={hour} className="grid border-b border-rule last:border-0" style={{ gridTemplateColumns: '52px repeat(7, 1fr)' }}>
                    <div className="py-3 pr-2 text-right text-[12px] font-semibold text-muted">{hourLabel(hour)}</div>
                    {weekDays.map((day) => {
                      const entries = entriesAt(day, hour);
                      return (
                        <div key={day.toISOString()} className="min-h-[60px] space-y-1 border-l border-rule p-1">
                          {entries.map((entry) => {
                            const meta = typeMeta(entry.type);
                            const color = colorForDoctor(entry.doctorId);
                            const patientName = `${entry.patient?.firstName ?? ''} ${entry.patient?.lastName ?? ''}`.trim();
                            return (
                              <div
                                key={entry.id}
                                className="rounded-control border p-1.5"
                                style={{ background: `${color}14`, borderColor: `${color}55`, color }}
                              >
                                <p className="text-[12px] font-semibold tabular-nums opacity-80">{formatKigaliTime(appointmentInstant(entry))}</p>
                                <p className="mt-0.5 truncate text-[12px] font-semibold leading-tight">{patientName || doctorName(entry.doctor)}</p>
                                <p className="mt-0.5 flex items-center gap-1 text-[12px] opacity-80"><meta.Icon className="h-3 w-3" />{meta.label}</p>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : (
              <div className="min-w-[560px]">
                <div className="grid grid-cols-7 border-b border-rule bg-canvas">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d} className="py-2 text-center text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {Array.from({ length: (startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 }).getDay() + 6) % 7 }).map((_, i) => (
                    <div key={`pad-${i}`} className="h-20 border-b border-r border-rule" />
                  ))}
                  {monthDays.map((day) => {
                    const entries = entriesForDay(day);
                    const todayCell = dayKey(day) === kigaliDayKey();
                    return (
                      <div key={day.toISOString()} className={`h-20 border-b border-r border-rule p-1.5 ${todayCell ? 'bg-wash/40' : ''}`}>
                        <span className={`text-[14px] font-semibold ${todayCell ? 'text-action' : 'text-ink'}`}>{format(day, 'd')}</span>
                        {entries.length > 0 && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action-press">
                            {entries.length} {entries.length === 1 ? 'visit' : 'visits'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-rule px-4 py-2.5">
          <ListFooter noun="appointments" shown={periodCount} total={visibleAppointments.length} />
        </div>
      </div>
    </div>
  );
}
