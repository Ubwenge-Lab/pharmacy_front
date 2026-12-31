'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Mic, ShieldAlert, VideoOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import PreJoinCheck from '@/components/consultation/PreJoinCheck';
import ConsultationFile from '@/components/consultation/ConsultationFile';
import RoomGate from '@/components/consultation/RoomGate';
import { Button, Skeleton } from '@/components/ui';
import { formatElapsed } from '@/lib/mediaCheck';
import api from '@/lib/api';
import { reportVideoScriptFailure } from '@/lib/videoErrorReport';
import { useAuth } from '@/context/AuthContext';
import {
  buildJitsiOptions,
  classifyRoomError,
  externalApiUrl,
  isPoorQuality,
  loadExternalApi,
  roomDomain,
  saveAudioOnly,
  type JoinChoices,
  type RoomConfig,
  type RoomError,
} from '@/lib/telemedicine';
import { reportFailure } from '@/lib/reportFailure';

/** The subset of the Jitsi IFrame API this page uses. */
interface JitsiApi {
  dispose: () => void;
  addEventListener: (name: string, fn: (payload?: never) => void) => void;
  executeCommand: (name: string, ...args: unknown[]) => void;
  isVideoMuted?: () => Promise<boolean>;
}

type Knocking = { id: string; name: string };

const RECONNECT_REFRESH_MS = 10 * 60_000;
const LOBBY_CHECK_MS = 5000;
const SLOW_CONNECT_MS = 8000;

type Props = {
  audience: 'doctor' | 'patient';
  appointmentId: string;
};

/**
 * The video room for both sides. Doctor and patient share the device check, the window handling,
 * the lobby and the leave flow; only the doctor gets the consultation file and the admit bar.
 */
export default function ConsultationRoom({ audience, appointmentId }: Props) {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useTranslation();
  const isDoctor = audience === 'doctor';
  const backHref = isDoctor ? '/hospital/doctor/appointments' : '/patient/appointments';

  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState<RoomError | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [config, setConfig] = useState<RoomConfig | null>(null);
  const [choices, setChoices] = useState<JoinChoices>({ audioMuted: false, videoMuted: false, audioOnly: false });
  const [joining, setJoining] = useState(false);
  const [callKey, setCallKey] = useState(0); // >0 once the person is in the room; bumps to rebuild it
  const [isJoined, setIsJoined] = useState(false);
  const [left, setLeft] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const [retryCooling, setRetryCooling] = useState(false);
  const scriptFailureReported = useRef(false);
  const [others, setOthers] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [knocking, setKnocking] = useState<Knocking[]>([]);
  const [lobbyNote, setLobbyNote] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [poor, setPoor] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [connectSlow, setConnectSlow] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<JitsiApi | null>(null);
  const configRef = useRef<RoomConfig | null>(null);
  const choicesRef = useRef(choices);
  const userRef = useRef(user);
  const joinLogged = useRef(false);
  const leaveLogged = useRef(true);
  const awaySince = useRef<number | null>(null);
  useEffect(() => {
    userRef.current = user;
    choicesRef.current = choices;
  }, [user, choices]);

  const isModerator = (config?.role ?? (isDoctor ? 'moderator' : 'participant')) === 'moderator';

  const fetchRoom = useCallback(async (): Promise<{ ok: true; room: RoomConfig } | { ok: false; error: RoomError }> => {
    try {
      const response = await api.get<RoomConfig>(`/appointments/${appointmentId}/telemedicine-room`);
      return { ok: true, room: response.data };
    } catch (err) {
      return { ok: false, error: classifyRoomError(err) };
    }
  }, [appointmentId]);

  const applyRoom = useCallback((room: RoomConfig) => {
    configRef.current = room;
    setConfig(room);
    setBlocked(null);
  }, []);

  // First load (and the auto retry from the countdown).
  const load = useCallback(async () => {
    setRetrying(true);
    const result = await fetchRoom();
    if (result.ok) applyRoom(result.room);
    else setBlocked(result.error);
    setLoading(false);
    setRetrying(false);
  }, [fetchRoom, applyRoom]);

  useEffect(() => {
    void load();
  }, [load]);

  // Join/leave telemetry is logged for the real signed-in participant only, and each leave once.
  const logSession = useCallback(
    async (action: 'JOIN' | 'LEAVE') => {
      const u = userRef.current;
      if (!u?.id) return;
      try {
        await api.post(`/appointments/${appointmentId}/consultation-session`, {
          userId: u.id,
          role: u.role === 'PATIENT' ? 'PATIENT' : 'DOCTOR',
          action,
        });
      } catch (err) {
        // Never blocks the call; reported (deduped) instead of one console error per join/leave.
        reportFailure('consultation', 'session-event', err);
      }
    },
    [appointmentId],
  );

  const logLeaveOnce = useCallback(() => {
    if (!joinLogged.current || leaveLogged.current) return;
    leaveLogged.current = true;
    void logSession('LEAVE');
  }, [logSession]);

  const endCall = useCallback(() => {
    logLeaveOnce();
    setIsJoined(false);
    setOthers(0);
    setKnocking([]);
    setConfirmLeave(false);
    setLeft(true);
  }, [logLeaveOnce]);

  // Build the room. A fresh config (new token) is read from configRef every time callKey changes.
  useEffect(() => {
    if (!callKey) return;
    const cfg = configRef.current;
    if (!cfg) return;
    let cancelled = false;
    let api: JitsiApi | null = null;
    let lobbyTimer: number | undefined;
    const moderator = (cfg.role ?? (isDoctor ? 'moderator' : 'participant')) === 'moderator';
    setScriptError(false);

    loadExternalApi(externalApiUrl(cfg))
      .then(() => {
        const parent = containerRef.current;
        if (cancelled || !parent) return;
        const Ctor = (window as unknown as { JitsiMeetExternalAPI: new (domain: string, options: object) => JitsiApi }).JitsiMeetExternalAPI;
        const created = new Ctor(
          roomDomain(cfg),
          buildJitsiOptions(cfg, choicesRef.current, {
            isDoctor: moderator && isDoctor,
            displayName: isDoctor ? cfg.doctorName : cfg.patientName,
            parentNode: parent,
          }),
        );
        api = created;
        apiRef.current = created;
        let selfId = '';
        let confirmedModerator = false;
        const enableLobby = () => {
          try {
            created.executeCommand('toggleLobby', true);
          } catch {
            setLobbyNote(true);
          }
        };

        created.addEventListener('videoConferenceJoined', ((p?: { id?: string }) => {
          selfId = p?.id ?? '';
          setIsJoined(true);
          setLeft(false);
          if (!joinLogged.current || leaveLogged.current) {
            joinLogged.current = true;
            leaveLogged.current = false;
            void logSession('JOIN');
          }
          if (moderator) {
            // Moderator only: ask for the waiting room. If no moderator role arrives, say so calmly.
            enableLobby();
            lobbyTimer = window.setTimeout(() => {
              if (!confirmedModerator) setLobbyNote(true);
            }, LOBBY_CHECK_MS);
          }
        }) as never);
        created.addEventListener('participantRoleChanged', ((p?: { id?: string; role?: string }) => {
          if (!moderator || p?.role !== 'moderator') return;
          if (!selfId || p.id === selfId) {
            confirmedModerator = true;
            enableLobby();
            setLobbyNote(false);
            if (lobbyTimer) window.clearTimeout(lobbyTimer);
          }
        }) as never);
        created.addEventListener('knockingParticipantFound', ((p?: { participant?: { id: string; name?: string }; id?: string; name?: string }) => {
          const who = p?.participant ?? (p?.id ? { id: p.id, name: p.name } : null);
          if (!who?.id) return;
          setKnocking((list) => (list.some((k) => k.id === who.id) ? list : [...list, { id: who.id, name: who.name ?? '' }]));
        }) as never);
        created.addEventListener('participantJoined', (() => setOthers((n) => n + 1)) as never);
        created.addEventListener('participantLeft', (() => setOthers((n) => Math.max(0, n - 1))) as never);
        created.addEventListener('connectionQualityChanged', ((p?: { connectionQuality?: number }) => {
          setPoor(isPoorQuality(p?.connectionQuality));
        }) as never);
        created.addEventListener('videoConferenceLeft', endCall as never);
        created.addEventListener('readyToClose', endCall as never);
      })
      .catch(() => {
        if (cancelled) return;
        setScriptError(true);
        if (!scriptFailureReported.current) {
          scriptFailureReported.current = true;
          reportVideoScriptFailure();
        }
      });

    return () => {
      cancelled = true;
      if (lobbyTimer) window.clearTimeout(lobbyTimer);
      logLeaveOnce();
      api?.dispose();
      if (apiRef.current === api) apiRef.current = null;
    };
  }, [callKey, isDoctor, logSession, logLeaveOnce, endCall]);

  // Closing the tab is a leave too (best effort), and a long gap offline or hidden means a new token.
  useEffect(() => {
    if (!callKey) return;
    const onHide = () => {
      logLeaveOnce();
    };
    const away = () => {
      if (awaySince.current === null) awaySince.current = Date.now();
    };
    const back = async () => {
      const since = awaySince.current;
      awaySince.current = null;
      if (since === null || Date.now() - since < RECONNECT_REFRESH_MS) return;
      if (!configRef.current?.jwt) return;
      const result = await fetchRoom();
      if (result.ok) {
        applyRoom(result.room);
        setCallKey((k) => k + 1);
      } else setBlocked(result.error);
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? away() : void back());
    window.addEventListener('pagehide', onHide);
    window.addEventListener('offline', away);
    window.addEventListener('online', back);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('offline', away);
      window.removeEventListener('online', back);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [callKey, logLeaveOnce, fetchRoom, applyRoom]);

  // If joining takes long (for example the video service asks for a sign-in), stop covering its own prompts.
  useEffect(() => {
    setConnectSlow(false);
    if (!callKey || isJoined) return;
    const id = window.setTimeout(() => setConnectSlow(true), SLOW_CONNECT_MS);
    return () => window.clearTimeout(id);
  }, [callKey, isJoined]);

  // Quiet call clock: counts only while connected.
  useEffect(() => {
    if (!isJoined) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [isJoined]);

  // A fresh room (and token) is requested on every join.
  const enter = async (picked: JoinChoices) => {
    setJoining(true);
    const result = await fetchRoom();
    setJoining(false);
    if (!result.ok) {
      setBlocked(result.error);
      return;
    }
    applyRoom(result.room);
    setChoices(picked);
    setAudioOnly(picked.audioOnly);
    setLeft(false);
    setKnocking([]);
    setLobbyNote(false);
    setCallKey((k) => k + 1);
  };

  const rejoin = () => {
    void enter(choices);
  };

  const answer = (id: string, admit: boolean) => {
    try {
      apiRef.current?.executeCommand('answerKnockingParticipant', id, admit);
    } catch {
      /* the person can still use the controls inside the room */
    }
    setKnocking((list) => list.filter((k) => k.id !== id));
  };

  const toggleAudioOnly = async () => {
    const next = !audioOnly;
    setAudioOnly(next);
    saveAudioOnly(next);
    setPoor(false);
    const room = apiRef.current;
    if (!room) return;
    try {
      room.executeCommand('setVideoQuality', next ? 180 : 720);
      const muted = room.isVideoMuted ? await room.isVideoMuted() : false;
      if (next !== muted) room.executeCommand('toggleVideo');
    } catch {
      /* the in-room camera button still works */
    }
  };

  const leave = () => {
    const room = apiRef.current;
    if (room) {
      try {
        room.executeCommand('hangup');
      } catch {
        /* fall through */
      }
    }
    endCall();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-4" role="status" aria-live="polite">
        <div className="w-full max-w-[880px] overflow-hidden rounded-tile border border-rule bg-tile lg:grid lg:grid-cols-[1.15fr_1fr]">
          <Skeleton className="aspect-video w-full rounded-none" />
          <div className="space-y-3 p-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
        <span className="sr-only">{t('room.opening')}</span>
      </div>
    );
  }

  if (blocked) {
    return <RoomGate error={blocked} backHref={backHref} onRetry={() => void load()} retrying={retrying} />;
  }

  if (!config) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-sm rounded-tile border border-rule bg-tile p-6 text-center">
          <ShieldAlert className="mx-auto mb-3 text-alert" size={28} aria-hidden />
          <h1 className="font-display text-[19px] text-ink">{t('room.gate.otherTitle')}</h1>
          <p className="mt-1 text-[14px] text-muted">{t('room.gate.otherBody')}</p>
          <Button className="mt-4 w-full" onClick={() => router.push(backHref)}>
            <ArrowLeft size={14} aria-hidden /> {t('room.backToAppointments')}
          </Button>
        </div>
      </div>
    );
  }

  if (!callKey) {
    return (
      <PreJoinCheck
        patientName={config.patientName}
        doctorName={config.doctorName}
        onJoin={(picked) => void enter(picked)}
        joining={joining}
        onBack={() => router.back()}
      />
    );
  }

  const counterpart = isDoctor ? config.patientName : config.doctorName;
  const waitingForDoctor = !isDoctor && !isJoined && !left && !scriptError;
  const chip = !isJoined
    ? { text: waitingForDoctor ? t('room.status.waitingLobby') : t('room.status.notConnected'), cls: waitingForDoctor ? 'bg-amber-wash text-amber' : 'border border-rule text-muted', dot: waitingForDoctor ? 'bg-amber' : 'bg-muted' }
    : others === 0
      ? { text: t('room.status.waitingFor', { name: counterpart }), cls: 'bg-amber-wash text-amber', dot: 'bg-amber' }
      : { text: t('room.status.connected', { time: formatElapsed(elapsed) }), cls: 'bg-wash text-action-press', dot: 'bg-action' };

  const patientEnded = !isDoctor && left;

  if (patientEnded) {
    return (
      <div className="ev-page flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md rounded-tile border border-rule bg-tile p-6 text-center">
          <span aria-hidden className="mx-auto mb-3 block h-2 w-2 rounded-full bg-brass" />
          <h1 className="font-display text-[22px] leading-tight text-ink">{t('room.ended.title')}</h1>
          <p className="mt-1 text-[14px] text-muted">{t('room.ended.patientBody')}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Link href={backHref} className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              {t('room.backToAppointments')}
            </Link>
            <Button variant="secondary" onClick={rejoin} loading={joining}>{t('room.ended.rejoin')}</Button>
          </div>
        </div>
      </div>
    );
  }

  const overlay = scriptError
    ? { icon: <ShieldAlert size={28} className="mb-2 text-alert" aria-hidden />, title: t('room.scriptError'), hint: t('room.scriptErrorHint') }
    : left
      ? { icon: <VideoOff size={28} className="mb-2 text-muted" aria-hidden />, title: t('room.ended.doctorTitle'), hint: t('room.ended.doctorBody') }
      : waitingForDoctor
        ? { icon: <span aria-hidden className="mb-3 h-2 w-2 rounded-full bg-brass" />, title: t('room.lobby.waitingTitle'), hint: t('room.lobby.waitingHint') }
        : !isJoined && !connectSlow
          ? { icon: <VideoOff size={28} className="mb-2 text-muted" aria-hidden />, title: t('room.connecting'), hint: t('room.connectingHint') }
          : null;

  return (
    <div className={`flex h-dvh flex-col overflow-y-auto bg-canvas text-ink lg:flex-row lg:overflow-hidden ${isDoctor ? '' : 'fixed inset-0 z-50'}`}>
      <div className={`relative flex min-w-0 flex-col lg:min-h-0 lg:flex-1 ${isDoctor ? 'h-[72dvh] shrink-0 lg:h-auto' : 'flex-1'}`}>
        <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-rule bg-tile px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => router.back()}
              className="grid h-11 w-11 place-items-center rounded-control text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-action"
              aria-label={t('room.back')}
            >
              <ArrowLeft size={16} aria-hidden />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[15px] leading-tight text-ink">{isDoctor ? t('room.roomTitle') : t('room.eyebrow')}</h1>
              <p className="truncate text-[12px] text-muted">
                {isDoctor ? `${config.patientName} · ${config.appointmentType?.replace(/_/g, ' ').toLowerCase()}` : config.doctorName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span role="status" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${chip.cls}`}>
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${chip.dot}`} />
              {chip.text}
            </span>
            {!left && (
              <Button variant="secondary" size="sm" onClick={() => setConfirmLeave(true)}>
                {t('room.leave.button')}
              </Button>
            )}
          </div>
        </header>

        {knocking.length > 0 && isModerator && (
          <div className="shrink-0 border-b border-rule bg-amber-wash px-3 py-2" role="region" aria-label={t('room.lobby.region')}>
            <ul className="space-y-2">
              {knocking.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-2">
                  <p role="status" className="text-[14px] font-semibold text-ink">
                    {k.name ? t('room.lobby.waitingNamed', { name: k.name }) : t('room.lobby.waiting')}
                  </p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => answer(k.id, false)}>{t('room.lobby.deny')}</Button>
                    <Button size="sm" onClick={() => answer(k.id, true)}>{t('room.lobby.admit')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {isModerator && lobbyNote && (
          <p className="shrink-0 border-b border-rule bg-canvas px-3 py-2 text-[14px] text-muted" role="note">
            {t('room.lobby.note')}
          </p>
        )}

        {confirmLeave && (
          <div className="shrink-0 border-b border-rule bg-tile px-3 py-3" role="alertdialog" aria-label={t('room.leave.title')}>
            <p className="text-[14px] font-semibold text-ink">{t('room.leave.title')}</p>
            <p className="mt-0.5 text-[14px] text-muted">{isDoctor ? t('room.leave.doctorBody') : t('room.leave.patientBody')}</p>
            <div className="mt-2 flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setConfirmLeave(false)}>{t('room.leave.stay')}</Button>
              <Button className="flex-1" onClick={leave}>{t('room.leave.confirm')}</Button>
            </div>
          </div>
        )}

        <div className="relative min-h-0 flex-1 p-3">
          <div ref={containerRef} className="relative h-full w-full overflow-hidden rounded-tile border border-rule bg-tile">
            {overlay && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-tile p-6 text-center">
                {overlay.icon}
                <p className="text-[14px] font-semibold text-ink">{overlay.title}</p>
                <p className="mt-1 max-w-xs text-[14px] text-muted">{overlay.hint}</p>
                {left && isDoctor && (
                  <Button className="mt-3" onClick={rejoin} loading={joining}>{t('room.ended.rejoin')}</Button>
                )}
                {scriptError && (
                  <Button
                    className="mt-3"
                    disabled={retryCooling}
                    onClick={() => {
                      setRetryCooling(true);
                      window.setTimeout(() => setRetryCooling(false), 4000);
                      setCallKey((k) => k + 1);
                    }}
                  >
                    {t('room.gate.retry')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-rule bg-tile px-3 py-2">
          <p className="flex items-center gap-2 text-[14px] text-muted">
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
            {t('room.notRecorded')}
          </p>
          {!left && (
            <button
              type="button"
              role="switch"
              aria-checked={audioOnly}
              onClick={() => void toggleAudioOnly()}
              className="inline-flex min-h-11 items-center gap-2 rounded-control border border-rule-strong px-3 text-[14px] font-semibold text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <Mic size={14} aria-hidden />
              {audioOnly ? t('room.audio.on') : t('room.audio.off')}
            </button>
          )}
        </div>
        {poor && !audioOnly && !left && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-rule bg-amber-wash px-3 py-2" role="status">
            <p className="text-[14px] text-ink">{t('room.audio.poor')}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="quiet" onClick={() => setPoor(false)}>{t('room.audio.dismiss')}</Button>
              <Button size="sm" onClick={() => void toggleAudioOnly()}>{t('room.audio.switch')}</Button>
            </div>
          </div>
        )}
      </div>

      {isDoctor && (
        <ConsultationFile
          config={config}
          appointmentId={appointmentId}
          isDoctor={user?.role === 'DOCTOR'}
          elapsed={elapsed}
          onDone={() => router.push(backHref)}
        />
      )}
    </div>
  );
}
