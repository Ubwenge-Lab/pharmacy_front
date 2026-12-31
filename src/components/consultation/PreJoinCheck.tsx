'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Tag } from '@/components/ui';
import { readAudioOnly, saveAudioOnly, shouldSuggestAudioOnly, type JoinChoices } from '@/lib/telemedicine';
import { deviceStateFromError, levelFromSamples, type DeviceState } from '@/lib/mediaCheck';

type Props = {
  patientName: string;
  doctorName: string;
  onJoin: (choices: JoinChoices) => void;
  joining?: boolean;
  onBack: () => void;
};

const TONE: Record<DeviceState, 'neutral' | 'positive' | 'caution' | 'alert'> = {
  idle: 'neutral',
  checking: 'neutral',
  ready: 'positive',
  blocked: 'alert',
  missing: 'caution',
  busy: 'caution',
  error: 'caution',
};

/**
 * Device check shown before the video room opens. Nothing is requested until the person presses
 * the test button; the preview stops as soon as they join or leave, so the room gets the devices.
 */
function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action"
      >
        <span className="min-w-0">
          <span className="block text-[14px] text-ink">{label}</span>
          {hint && <span className="block text-[12px] text-muted">{hint}</span>}
        </span>
        <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors motion-reduce:transition-none ${checked ? 'border-action bg-action' : 'border-rule-strong bg-canvas'}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full transition-[left] motion-reduce:transition-none ${checked ? 'left-[22px] bg-white' : 'left-0.5 bg-muted'}`} />
        </span>
      </button>
    </li>
  );
}

export default function PreJoinCheck({ patientName, doctorName, onJoin, joining, onBack }: Props) {
  const { t } = useTranslation();
  const [state, setState] = useState<DeviceState>('idle');
  const [level, setLevel] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [online, setOnline] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioOnly, setAudioOnly] = useState(false);
  const [slow, setSlow] = useState(false);

  // Slow network or data saver: suggest audio only (never forced). The session choice wins if there is one.
  useEffect(() => {
    const suggest = shouldSuggestAudioOnly();
    setSlow(suggest);
    const saved = readAudioOnly();
    setAudioOnly(saved ?? suggest);
  }, []);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
  }, []);

  useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      stop();
    };
  }, [stop]);

  const test = async () => {
    stop();
    setState('checking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setState('ready');
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          setLevel(levelFromSamples(data));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      }
    } catch (err) {
      setState(deviceStateFromError(err));
    }
  };

  const join = () => {
    stop();
    saveAudioOnly(audioOnly);
    onJoin({ audioMuted: !micOn, videoMuted: !camOn || audioOnly, audioOnly });
  };

  const back = () => {
    stop();
    onBack();
  };

  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  return (
    <div className="ev-page flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="ev-rise w-full max-w-[880px] overflow-hidden rounded-tile border border-rule bg-tile lg:grid lg:grid-cols-[1.15fr_1fr]">
        <div className="relative flex flex-col bg-forest">
          <div className="relative aspect-video w-full">
            <video ref={videoRef} autoPlay muted playsInline className={`h-full w-full object-cover ${state === 'ready' ? '' : 'invisible'}`} aria-label={t('room.previewLabel')} />
            {state !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                <span aria-hidden className="h-2 w-2 rounded-full bg-brass" />
                <p className="font-display text-[19px] leading-tight text-white">{t('room.previewIdle')}</p>
                <p className="max-w-[34ch] text-[14px] text-white/85">{t('room.previewHint')}</p>
              </div>
            )}
          </div>
          <div className="mt-auto flex items-center gap-3 border-t border-white/15 px-4 py-3" aria-hidden={state !== 'ready'}>
            <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-white/85">{t('room.micLevel')}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-brass transition-[width] duration-100" style={{ width: `${state === 'ready' ? level : 0}%` }} />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div>
            <p className="ev-eyebrow">{t('room.eyebrow')}</p>
            <h1 className="mt-1.5 font-display text-[24px] leading-[1.15] tracking-[-0.02em] text-ink">{t('room.title')}</h1>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
              {t('room.who', { patient: patientName, doctor: doctorName })}
            </p>
          </div>

          <ul className="divide-y divide-rule rounded-control border border-rule text-[14px]">
            <li className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="text-ink">{t('room.camMic')}</span>
              <Tag tone={TONE[state]}>{t(`room.state.${state}`)}</Tag>
            </li>
            <li className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="text-ink">{t('room.connection')}</span>
              <Tag tone={online ? 'positive' : 'alert'}>{online ? t('room.online') : t('room.offline')}</Tag>
            </li>
          </ul>

          {(state === 'blocked' || state === 'missing' || state === 'busy' || state === 'error') && (
            <p role="alert" className="text-[14px] leading-relaxed text-alert">{t(`room.fix.${state}`)}</p>
          )}
          {!supported && <p className="text-[14px] text-muted">{t('room.unsupported')}</p>}

          <ul className="divide-y divide-rule rounded-control border border-rule" aria-label={t('room.startWith')}>
            <Switch checked={micOn} onChange={setMicOn} label={t('room.micOn')} />
            <Switch checked={camOn && !audioOnly} onChange={(v) => { setCamOn(v); if (v) setAudioOnly(false); }} label={t('room.camOn')} />
            <Switch checked={audioOnly} onChange={setAudioOnly} label={t('room.audioOnly')} hint={slow ? t('room.audioOnlySuggested') : t('room.audioOnlyHint')} />
          </ul>
          <p className="flex items-start gap-2 text-[14px] text-muted">
            <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
            {t('room.notRecorded')}
          </p>

          <div className="mt-auto flex flex-col gap-2">
            <Button variant="secondary" onClick={test} loading={state === 'checking'} disabled={!supported}>
              {state === 'ready' ? t('room.testAgain') : t('room.test')}
            </Button>
            <Button onClick={join} disabled={!online} loading={joining}>{t('room.join')}</Button>
            <Button variant="quiet" onClick={back}>{t('room.back')}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
