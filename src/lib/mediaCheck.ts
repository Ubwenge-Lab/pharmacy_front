/** Result of trying to open the camera and microphone before a video visit. */
export type DeviceState = 'idle' | 'checking' | 'ready' | 'blocked' | 'missing' | 'busy' | 'error';

/** Map a getUserMedia failure to a state the pre-join screen can explain in plain words. */
export function deviceStateFromError(err: unknown): DeviceState {
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') return 'missing';
  if (name === 'NotReadableError' || name === 'AbortError' || name === 'TrackStartError') return 'busy';
  return 'error';
}

/** Whole-number 0..100 level from analyser byte data (time-domain, centred on 128). */
export function levelFromSamples(samples: ArrayLike<number>): number {
  if (!samples.length) return 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = Math.abs(samples[i] - 128);
    if (v > peak) peak = v;
  }
  return Math.min(100, Math.round((peak / 128) * 100 * 1.6));
}

/** mm:ss (or h:mm:ss) clock for the in-call timer. */
export function formatElapsed(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}
