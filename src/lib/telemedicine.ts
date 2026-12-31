/**
 * Telemedicine web client helpers: room config, script URL, Jitsi options, window errors and
 * bandwidth hints. Pure functions, so the room component and the tests share one source of truth.
 * Contract: back-end docs/TELEMEDICINE.md.
 */

import { appointmentInstant, formatKigaliDateTime, type AppointmentTimeFields } from '@/lib/time';

export type VideoProvider = 'jitsi-public' | 'jaas';

export interface RoomWindow {
  opensAt: string;
  closesAt: string;
}

export interface TriageVitals {
  bloodPressure?: string;
  temperature?: number;
  weight?: number;
  heartRate?: number;
  oxygenSaturation?: number;
  nurseNotes?: string;
}

export interface RoomConfig {
  provider?: VideoProvider;
  domain: string;
  roomName: string;
  jitsiUrl: string;
  jwt?: string | null;
  role?: 'moderator' | 'participant';
  window?: RoomWindow;
  lobbyRequired?: boolean;
  recordingAllowed?: boolean;
  appointmentId: string;
  doctorName: string;
  patientName: string;
  appointmentType: string;
  triageVitals?: TriageVitals;
  reason?: string;
}

export const PUBLIC_DOMAIN = 'meet.jit.si';
export const JAAS_DOMAIN = '8x8.vc';
/** Only these hosts are in the CSP; anything else from the server is ignored. */
const ALLOWED_DOMAINS = [PUBLIC_DOMAIN, JAAS_DOMAIN];

export function roomDomain(config: Pick<RoomConfig, 'domain' | 'provider'>): string {
  if (config.provider === 'jaas') return JAAS_DOMAIN;
  return ALLOWED_DOMAINS.includes(config.domain) ? config.domain : PUBLIC_DOMAIN;
}

/** JaaS room names look like `<appId>/<room>`; the appId is public. */
export function jaasAppId(roomName: string): string | null {
  const i = roomName.indexOf('/');
  return i > 0 ? roomName.slice(0, i) : null;
}

/** Where to load the IFrame API from. JaaS: https://8x8.vc/<appId>/external_api.js */
export function externalApiUrl(config: Pick<RoomConfig, 'domain' | 'provider' | 'roomName'>): string {
  const domain = roomDomain(config);
  if (domain === JAAS_DOMAIN) {
    const appId = jaasAppId(config.roomName);
    if (appId && /^[\w-]+$/.test(appId)) return `https://${JAAS_DOMAIN}/${appId}/external_api.js`;
  }
  return `https://${domain}/external_api.js`;
}

export interface JoinChoices {
  audioMuted: boolean;
  videoMuted: boolean;
  audioOnly: boolean;
}

export const CONSULT_SUBJECT = 'E-Vuze consultation';

/** Everything except recording, livestreaming, shared video, invite and security. */
export function toolbarButtonsFor(isDoctor: boolean): string[] {
  const base = ['microphone', 'camera', 'chat', 'raisehand', 'tileview', 'hangup', 'settings', 'fullscreen'];
  return isDoctor ? ['microphone', 'camera', 'desktop', ...base.slice(2)] : base;
}

export function buildJitsiOptions(
  config: RoomConfig,
  choices: JoinChoices,
  opts: { isDoctor: boolean; displayName: string; parentNode: HTMLElement },
) {
  const options: Record<string, unknown> = {
    roomName: config.roomName,
    width: '100%',
    height: '100%',
    parentNode: opts.parentNode,
    configOverwrite: {
      startWithAudioMuted: choices.audioMuted,
      startWithVideoMuted: choices.videoMuted || choices.audioOnly,
      startAudioOnly: choices.audioOnly,
      prejoinConfig: { enabled: false },
      disableDeepLinking: true,
      disableInviteFunctions: true,
      subject: CONSULT_SUBJECT,
      toolbarButtons: toolbarButtonsFor(opts.isDoctor),
      // The room is never recorded: none of these are reachable from the toolbar either.
      fileRecordingsEnabled: false,
      liveStreamingEnabled: false,
      transcription: { enabled: false },
    },
    interfaceConfigOverwrite: {
      SHOW_JITSI_WATERMARK: false,
      SHOW_BRAND_WATERMARK: false,
      SHOW_POWERED_BY: false,
      MOBILE_APP_PROMO: false,
    },
    userInfo: { displayName: opts.displayName },
  };
  if (config.jwt) options.jwt = config.jwt;
  return options;
}

export type RoomErrorKind = 'not_open' | 'closed' | 'unauthorized' | 'forbidden' | 'network' | 'other';

export interface RoomError {
  kind: RoomErrorKind;
  opensAt?: string;
  closesAt?: string;
  message?: string;
}

/** Turn a failed GET telemedicine-room into a state the page can explain. */
export function classifyRoomError(err: unknown): RoomError {
  const e = err as { response?: { status?: number; data?: Record<string, unknown> }; message?: string } | null;
  const res = e?.response;
  if (!res) return { kind: 'network' };
  const raw = res.data ?? {};
  const nested = typeof raw.message === 'object' && raw.message ? (raw.message as Record<string, unknown>) : {};
  const body = { ...nested, ...raw };
  const code = typeof body.code === 'string' ? body.code : undefined;
  const opensAt = typeof body.opensAt === 'string' ? body.opensAt : undefined;
  const closesAt = typeof body.closesAt === 'string' ? body.closesAt : undefined;
  if (code === 'TELEMEDICINE_NOT_OPEN') return { kind: 'not_open', opensAt, closesAt };
  if (code === 'TELEMEDICINE_CLOSED') return { kind: 'closed', opensAt, closesAt };
  if (res.status === 401) return { kind: 'unauthorized' };
  if (res.status === 403) return { kind: 'forbidden', message: typeof raw.message === 'string' ? raw.message : undefined };
  return { kind: 'other', message: typeof raw.message === 'string' ? raw.message : undefined };
}

export interface CountdownParts {
  total: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function countdownParts(msLeft: number): CountdownParts {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** "1d 02:03:04" / "12:03" style clock for the waiting screen. */
export function formatCountdown(msLeft: number): string {
  const p = countdownParts(msLeft);
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = p.hours > 0 || p.days > 0 ? `${pad(p.hours)}:${pad(p.minutes)}:${pad(p.seconds)}` : `${pad(p.minutes)}:${pad(p.seconds)}`;
  return p.days > 0 ? `${p.days}d ${clock}` : clock;
}

/** A room or window time (a real instant) as Kigali time, e.g. "Mon 28 Dec, 09:00". */
export function formatLocalTime(iso: string, locale?: string): string {
  return formatKigaliDateTime(iso, locale ?? 'en');
}

/** UI hint only (the server decides): the same defaults as TELEMEDICINE_OPEN_BEFORE_MIN / CLOSE_AFTER_MIN. */
export const DEFAULT_OPEN_BEFORE_MIN = 15;
export const DEFAULT_CLOSE_AFTER_MIN = 90;

/** `startIso` is the real start instant (see appointmentInstant in src/lib/time.ts), never the stored wall clock `date`. */
export function hintWindow(startIso: string): RoomWindow | null {
  const t = new Date(startIso).getTime();
  if (Number.isNaN(t)) return null;
  return {
    opensAt: new Date(t - DEFAULT_OPEN_BEFORE_MIN * 60_000).toISOString(),
    closesAt: new Date(t + DEFAULT_CLOSE_AFTER_MIN * 60_000).toISOString(),
  };
}

/**
 * The join window for an appointment: the server's `telemedicine: { opensAt, closesAt }` when the
 * API sends a usable one, otherwise the 15/90 minute default. Either way it is only a hint; the
 * room endpoint decides when the room opens.
 */
export function joinWindow(
  appointment: AppointmentTimeFields,
  server?: { opensAt?: string | null; closesAt?: string | null } | null,
): RoomWindow | null {
  const o = server?.opensAt ? new Date(server.opensAt).getTime() : NaN;
  const c = server?.closesAt ? new Date(server.closesAt).getTime() : NaN;
  if (Number.isFinite(o) && Number.isFinite(c) && o < c) {
    return { opensAt: new Date(o).toISOString(), closesAt: new Date(c).toISOString() };
  }
  const start = appointmentInstant(appointment);
  return start ? hintWindow(start.toISOString()) : null;
}

interface NetworkInformationLike {
  effectiveType?: string;
  saveData?: boolean;
}

/** True on slow-2g/2g/3g or when the person turned on data saver. */
export function shouldSuggestAudioOnly(nav?: { connection?: NetworkInformationLike }): boolean {
  const n = nav ?? (typeof navigator !== 'undefined' ? (navigator as unknown as { connection?: NetworkInformationLike }) : undefined);
  const c = n?.connection;
  if (!c) return false;
  return c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? '');
}

/** Jitsi reports connection quality as 0..100; below this the call is struggling. */
export const POOR_QUALITY_BELOW = 30;
export function isPoorQuality(quality: unknown): boolean {
  return typeof quality === 'number' && quality >= 0 && quality < POOR_QUALITY_BELOW;
}

/** Session-only memory of the audio-only choice (never persisted). */
const AUDIO_ONLY_KEY = 'evuze.tele.audioOnly';
export function readAudioOnly(): boolean | null {
  try {
    const v = sessionStorage.getItem(AUDIO_ONLY_KEY);
    return v === null ? null : v === '1';
  } catch {
    return null;
  }
}
export function saveAudioOnly(on: boolean): void {
  try {
    sessionStorage.setItem(AUDIO_ONLY_KEY, on ? '1' : '0');
  } catch {
    /* private mode: fine */
  }
}

const scriptLoads = new Map<string, { promise: Promise<void>; el: HTMLScriptElement }>();
/** Load the IFrame API script once per URL. A failed or removed script is loaded again on the next call. */
export function loadExternalApi(url: string): Promise<void> {
  const cached = scriptLoads.get(url);
  if (cached?.el.isConnected) return cached.promise;
  const el = document.createElement('script');
  const promise = new Promise<void>((resolve, reject) => {
    el.src = url;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      el.remove();
      scriptLoads.delete(url);
      reject(new Error('script'));
    };
    document.body.appendChild(el);
  });
  scriptLoads.set(url, { promise, el });
  return promise;
}
