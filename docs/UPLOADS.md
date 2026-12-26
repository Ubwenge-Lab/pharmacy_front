# Uploads (web)

The back end's `POST /upload/*` answers in one of two shapes. The web app handles both through `src/lib/uploads.ts`.

| | storage "object" | storage "inline" (storage off or `?legacy=1`) |
|---|---|---|
| `url` / `ref` | the same signed reference `evzdoc:v1:<sig>:<key>` | `url` is a `data:` URI, no `ref` |
| `previewUrl` | signed link, valid 5 minutes | none |

Rules in the code:
1. Attach with `ref ?? url` (`fileUrl` of a prescription). Never send or store `previewUrl`.
2. Show with `previewUrl ?? url` (`UploadPreview`). When the image fails or the link has expired, one new link is fetched from `GET /upload/preview?ref=`.
3. 503 (storage down) shows "File storage is not available right now" (`upload.unavailable`) and nothing is saved.
4. An upload that was not attached (the record failed to save) is dropped with `DELETE /upload/file`.
5. Signed previews live on R2: the CSP allows `https://*.r2.cloudflarestorage.com` for `img-src`. A custom host: set `NEXT_PUBLIC_UPLOAD_PREVIEW_ORIGIN`.

Callers: patient checkout (prescription), branch prescription upload (prescription), pharmacy profile photo (`medication-image`, always inline). The verification documents (`/verification/.../documents`), the clinical scans (`/scans`) and the leave attachment (a link typed in by the user) do not use `/upload/*`.

Check: `node scripts/qa-pages.mjs --base http://localhost:3900 --cases scripts/qa/cases-uploads.mjs`.
