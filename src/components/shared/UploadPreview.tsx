'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { refreshPreview, previewExpired, type UploadedFile } from '@/lib/uploads';

/**
 * Shows a file that was just uploaded. Uses `previewUrl ?? url` (already merged in `upload.previewUrl`).
 * The preview address lives 5 minutes: when it has expired, or the image fails to load, a fresh one is
 * fetched once from /upload/preview. The address is kept in component state only, never saved.
 */
export function UploadPreview({ upload }: { upload: UploadedFile }) {
  const { t } = useTranslation();
  const [src, setSrc] = useState(upload.previewUrl);
  const [failed, setFailed] = useState(false);
  const retried = useRef(false);
  const isImage = (upload.fileType ?? '').startsWith('image/') || upload.previewUrl.startsWith('data:image/');

  useEffect(() => {
    setSrc(upload.previewUrl);
    setFailed(false);
    retried.current = false;
  }, [upload.previewUrl]);

  const renew = async (): Promise<string | null> => {
    try {
      const next = await refreshPreview(upload.ref);
      setSrc(next.previewUrl);
      return next.previewUrl;
    } catch {
      setFailed(true);
      return null;
    }
  };

  const open = async () => {
    let target = src;
    if (previewExpired(upload)) target = (await renew()) ?? src;
    if (target.startsWith('data:')) {
      const { openFile } = await import('@/lib/openFile');
      openFile(target);
    } else {
      window.open(target, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="flex items-center gap-3">
      {isImage && !failed ? (
        <img
          src={src}
          alt={t('upload.previewAlt', 'Preview of the file you sent')}
          className="h-16 w-16 shrink-0 rounded-control border border-rule object-cover"
          onError={() => {
            if (retried.current) { setFailed(true); return; }
            retried.current = true;
            void renew();
          }}
        />
      ) : null}
      <div className="min-w-0">
        {upload.fileName && <p className="truncate text-[14px] text-ink">{upload.fileName}</p>}
        {failed && (
          <p role="status" className="text-[12px] text-muted">
            {t('upload.previewFailed', 'The preview is not available right now. The file was saved.')}
          </p>
        )}
        <button
          type="button"
          onClick={() => void open()}
          className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-action underline underline-offset-2"
        >
          {t('upload.openFile', 'Open file')}
        </button>
      </div>
    </div>
  );
}
