'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { XMarkIcon } from '@heroicons/react/24/outline';

interface DetectedCode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedCode[]>;
}
type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike;

/** True only where the browser ships the BarcodeDetector API and a camera API. */
export function cameraScanSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Camera barcode scan. Feature-detected: the caller shows the button only when
 * cameraScanSupported() is true. The stream is stopped on close and on unmount.
 */
export default function CameraScan({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState(false);
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let stopped = false;
    let lastCode = '';
    let lastAt = 0;

    (async () => {
      try {
        const Ctor = (window as unknown as { BarcodeDetector: BarcodeDetectorCtor }).BarcodeDetector;
        const detector = new Ctor();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        timer = setInterval(async () => {
          if (video.readyState < 2) return;
          try {
            const found = await detector.detect(video);
            const code = found[0]?.rawValue;
            const now = Date.now();
            // the same code in view for a moment is one scan, not many
            if (code && (code !== lastCode || now - lastAt > 2000)) {
              lastCode = code;
              lastAt = now;
              onCodeRef.current(code);
            }
          } catch {
            /* a frame that cannot be read is skipped */
          }
        }, 300);
      } catch {
        setError(true);
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" role="dialog" aria-modal="true" aria-label={t('counter.scanCamera', 'Scan with camera')}>
      <div className="w-full max-w-[520px] rounded-tile border border-rule bg-tile p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[15px] font-semibold text-ink">{t('counter.pointCamera', 'Point the camera at the barcode')}</p>
          <button type="button" onClick={onClose} aria-label={t('counter.closeCamera', 'Close camera')} className="inline-flex h-12 w-12 items-center justify-center rounded-control text-muted hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-action">
            <XMarkIcon className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-3 rounded-control border border-accent/40 bg-accent-wash p-3 text-[14px] text-alert">
            {t('counter.cameraFailed', 'The camera could not start. Check the permission, or use the scanner or the search box.')}
          </p>
        ) : (
          <video ref={videoRef} muted playsInline className="mt-3 aspect-video w-full rounded-control bg-ink object-cover" />
        )}
      </div>
    </div>
  );
}
