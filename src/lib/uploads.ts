// Client for the back-end `/upload/*` routes. Works with both response shapes:
//   storage "object": `url` and `ref` are the same signed reference (`evzdoc:v1:...`), `previewUrl` is a
//                     short-lived signed GET URL (5 minutes);
//   storage "inline": `url` is a data: URI (storage off, or `?legacy=1`), there is no `ref` or `previewUrl`.
// Rules: attach with `ref ?? url`, show with `previewUrl ?? url`, never store `previewUrl`.
import api from '@/lib/api';

export type UploadRoute = 'prescription' | 'license' | 'diagnostic-result' | 'medication-image';

export interface UploadedFile {
  /** What goes into the record field (`fileUrl`, `pharmacyLicense`, ...). A reference, or a data URI. */
  ref: string;
  /** What an <img> or link may show right now. Short-lived: never persist it. */
  previewUrl: string;
  /** ISO time when `previewUrl` stops working; null for data URIs. */
  previewExpiresAt: string | null;
  fileName?: string;
  fileType?: string;
  sizeKb?: number;
  storage: 'object' | 'inline';
}

/** Storage is down (503). The caller shows a retry message; nothing was stored. */
export class UploadUnavailableError extends Error {
  constructor() {
    super('upload-unavailable');
    this.name = 'UploadUnavailableError';
  }
}

type Raw = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** Several endpoints wrap their payload in `{ data: ... }`. */
export function normaliseUpload(body: unknown): UploadedFile {
  const o = ((body as { data?: Raw } | null)?.data ?? body ?? {}) as Raw;
  const url = str(o.url);
  const ref = str(o.ref) ?? url;
  if (!ref) throw new Error('The file uploaded but no address came back. Try again.');
  const previewUrl = str(o.previewUrl) ?? url ?? ref;
  const isObject = o.storage === 'object' || ref.startsWith('evzdoc:');
  return {
    ref,
    previewUrl,
    previewExpiresAt: str(o.previewExpiresAt) ?? null,
    fileName: str(o.fileName),
    fileType: str(o.fileType) ?? str(o.contentType),
    sizeKb: typeof o.sizeKb === 'number' ? o.sizeKb : undefined,
    storage: isObject ? 'object' : 'inline',
  };
}

export const isReference = (v: string | null | undefined): boolean => !!v && v.startsWith('evzdoc:');

export function isUnavailable(err: unknown): boolean {
  return (err as { response?: { status?: number } } | null)?.response?.status === 503;
}

export async function uploadFile(route: UploadRoute, file: File): Promise<UploadedFile> {
  const body = new FormData();
  body.append('file', file);
  try {
    const res = await api.post(`/upload/${route}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return normaliseUpload(res.data);
  } catch (e) {
    if (isUnavailable(e)) throw new UploadUnavailableError();
    throw e;
  }
}

/** New short-lived preview address for an upload (its first one expired). */
export async function refreshPreview(ref: string): Promise<{ previewUrl: string; previewExpiresAt: string | null }> {
  if (!isReference(ref)) return { previewUrl: ref, previewExpiresAt: null };
  try {
    const res = await api.get('/upload/preview', { params: { ref } });
    const o = ((res.data as { data?: Raw } | null)?.data ?? res.data ?? {}) as Raw;
    const previewUrl = str(o.previewUrl) ?? str(o.url);
    if (!previewUrl) throw new Error('no preview');
    return { previewUrl, previewExpiresAt: str(o.previewExpiresAt) ?? null };
  } catch (e) {
    if (isUnavailable(e)) throw new UploadUnavailableError();
    throw e;
  }
}

/** True when the preview address has already expired or will within `slackMs`. */
export function previewExpired(f: Pick<UploadedFile, 'previewExpiresAt'>, now = Date.now(), slackMs = 10_000): boolean {
  if (!f.previewExpiresAt) return false;
  const t = Date.parse(f.previewExpiresAt);
  return Number.isFinite(t) && t - slackMs <= now;
}

/** Throw away an upload that was never attached to a record. Best effort: never throws. */
export async function discardUpload(ref: string | null | undefined): Promise<void> {
  if (!ref || !isReference(ref)) return;
  try {
    await api.delete('/upload/file', { data: { fileUrl: ref } });
  } catch {
    /* already attached, expired or storage down: nothing the user can do */
  }
}

/** User-facing text for a failed upload: a friendly retry message when storage is down (503). */
export function uploadErrorText(
  err: unknown,
  t: (key: string, fallback: string) => string,
  fallback: (e: unknown) => string,
): string {
  if (err instanceof UploadUnavailableError || isUnavailable(err)) {
    return t('upload.unavailable', 'File storage is not available right now. Nothing was sent. Please try again in a minute.');
  }
  return fallback(err);
}
