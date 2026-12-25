# Web staging (Vercel)

Staging tracks the `dev` branch.

Project settings
- Git > Production Branch: `dev` (the Production URL is then the stable staging address)
- Environment Variables (Production):
  - `NEXT_PUBLIC_API_URL` = `https://evuze-api-staging.onrender.com/api`
  - `NEXT_PUBLIC_ENABLE_PATIENT_FEATURES`: leave unset (patient portal is on by default); set `false` only to switch it off
  - `NEXT_PUBLIC_SENTRY_DSN` = web Sentry DSN (optional)
- `NEXT_PUBLIC_*` values are baked in at build time: redeploy after changing them.

After the first deploy, set `FRONTEND_URL` on the Render API service to the Production URL.

Demo data only. Demo users share the seed password; never enter real patient data here.
