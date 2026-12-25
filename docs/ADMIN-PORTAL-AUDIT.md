# Admin portal audit: super admin and system admin vs the other portals

Method: every admin page opened with the mocked-API runner (`scripts/qa-pages.mjs --cases scripts/qa/cases-admin.mjs`) at 390x844 and 1440x900, next to the pharmacy owner and hospital admin home pages. Status column: what each fix PR did.

## Shell

| # | Finding | Where | Fix |
|---|---|---|---|
| S1 | Two different top bars. Super admin bar was 56 px with 32 px icon buttons; system admin bar was about 69 px with 44 px buttons, a different bell and no theme toggle. | `SuperAdminTopbar`, `SystemAdminTopbar` | One `AdminTopbar` (56 px, same order as the pharmacy bar, 44 px targets) |
| S2 | Super admin bell showed a hard-coded "3" and three made-up notifications ("10 min ago"). | `SuperAdminTopbar` | Real notifications (`GET /notifications`) and a real unread count |
| S3 | Super admin bar subtitle read "System administration" (wrong portal); person menu showed "Super Admin" twice and initials "US". System admin bar hard-coded "System Admin / Engineer / SA". | both bars | Name from the profile, role label translated, initials from the name |
| S4 | Sidebar and bar copy hard-coded in English ("Overview", "Platform", "Account", "Settings", "User management", "Engineer portal"); super admin home was labelled "Super Admin Dashboard", system admin "Dashboard". | `portalNav.tsx` | `adminShell.*` keys in en/fr/rw; both homes are "Dashboard" |
| S5 | Theme toggle only worked in the super admin portal (no `data-theme-scope` in the system admin layout). Toggle was 32 px. | layout, `ThemeToggle` | Scope added; 36 px, 44 px on touch |
| S6 | Both portals have the same mobile drawer as the other portals (checked: fine). | `AppShell` | none needed |

## Page pattern

| # | Finding | Fix |
|---|---|---|
| P1 | (fixed in the system admin PR) System admin pages use a private kit (`system-admin/kit.tsx`: `PageHead`, `Card`, `Tile`, `StatusChip`, `Skeleton`, hand-made buttons) instead of `PageHeader`, `Panel`, `Kpi`, `Tag`, `Button`, `Skeleton`. Title 28 px with no eyebrow, a raw `#B08A3E` in class names, its own `sa-*` animation classes. | Kit becomes a thin layer over the shared components; same header, cards, tags, buttons |
| P2 | System admin dashboard: three ad hoc icon cards and one quick link; health summary is three chips. | Rebuilt as "is the platform healthy" |
| P3 | Super admin dashboard is the generic DashKit with "Platform" as a title, a tenant list, and system error counts read from `/system-admin/stats` (a system admin endpoint; breaks the super/system separation). | Rebuilt as "what needs me today" from the pending queues |
| P4 | Setup check: one long "Services" list, no summary, no grouping, no way to copy the variable name, "Not set up" shown for required items inconsistently. | Summary header, Required / Recommended / Optional groups, copyable variable names, Re-check with last-checked time |
| P5 | Page header facts strip uses 14 px uppercase labels in `PageHeader` (other pages use 12 px). Super admin list pages and the system admin pages otherwise already use `PageHeader`, `Panel`, `DataTable`, `Tag`, `EmptyState`. | Left as is (shared component) |

## Already consistent (no change)

Super admin pharmacies / hospitals / branches queues, patients, analytics, map, notifications and profile use `PageHeader`, `Panel`, `DataTable` (stacked cards under 768 px), `Tag`, `SkeletonRows` and `EmptyState`. System admin users and audit logs do too.

## Separation kept

Verification reviews and the pending queues are SUPER_ADMIN only. Audit logs, platform health, setup check, usage and error lookup are SYSTEM_ADMIN only. The super admin dashboard no longer calls any `/system-admin/*` route.

## Help and guide

Both bars already carry the "?" Help button. Admin has no guide of its own (`HELP.admin` points at the patient, pharmacy and hospital steps).
