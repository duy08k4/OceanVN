# OceanVN Workspace Guide (BE + FE)

This repository contains both the Rust backend (`ocean-server/`) and Next.js frontend (`ocean-vn/`). Do not hardcode secrets or production frontend URLs into source files, and never read or commit `.env` files or `ocean-server/PermCode.md`.

## 1. Architecture & Runtime Environments

- **Backend (`ocean-server/`):** Rust (Axum 0.8 + SQLx 0.9 + PostgreSQL on Aiven), deployed on Render.
  - Database connections (`src/config/db.rs`) do **not** run `sqlx::migrate!()` on boot; apply SQL migrations from `ocean-server/migrations/` manually on Aiven before deploying code that depends on new columns/tables.
  - Build/verify on Windows with `cargo check --all-targets`, `cargo test`, `cargo clippy --all-targets`.
- **Frontend (`ocean-vn/`):** Next.js 16 (React 19 + Tailwind CSS v4 + `@tanstack/react-query` + `sonner`), deployed on Cloudflare Workers (`@opennextjs/cloudflare`).
  - Use `npm.cmd` and `.\node_modules\.bin\*.cmd` (avoid bare `npm` on Windows PowerShell 5.1).
  - Verify with `tsc.cmd --noEmit`, `eslint.cmd . --max-warnings=0`, `next.cmd typegen`, `next.cmd build`.

### Required Environment Variables

- **`ocean-server` (configured in Render Dashboard → Environment / local `.env`):**
  - Boot-critical (panics with `NotPresent` if missing): `DATABASE_URL`, `JWT_SECRET_KEY`, `PORT` (Render supplies `PORT`).
  - CORS (`src/middleware/cors.rs`): `FE_LOCAL`, `FE_PRODUCTION`, optional comma-separated `CORS_ALLOWED_ORIGINS`. Never hardcode production domains in Rust code or tests.
  - Cloudinary (`src/modules/media/service.rs`): `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, optional `CLOUDINARY_FOLDER_PREFIX`.
  - Auth (`src/modules/auth/service.rs`): `COOKIE_SECURE` (`false` only when testing locally over `http://localhost:3000`; defaults to `true` + `SameSite=None` for HTTPS cross-site cookies), optional `AUTH_LOG_VERIFICATION_CODE=true` (logs 6-digit OTPs to stderr in `--release` until SMTP/Resend is connected).
- **`ocean-vn`:**
  - `NEXT_PUBLIC_API_BASE_URL` (used by `src/lib/apiClient.ts`).

## 2. Cloudinary Folder Structure (`svbvn_web/`)

- Images upload **directly from browser → Cloudinary** using short-lived SHA-1 signatures from `POST /admin/media/cloudinary-signature`, and orphan/deleted images are destroyed via `POST /admin/media/cloudinary-delete` using server-side `api_secret`.
- `normalize_folder_prefix` (`ocean-server/src/modules/media/service.rs`) ensures **every upload and delete path starts with `svbvn_web/`**:
  - Unset / empty `CLOUDINARY_FOLDER_PREFIX` → `svbvn_web`
  - Set `CLOUDINARY_FOLDER_PREFIX=staging` → `svbvn_web/staging`
  - Set `CLOUDINARY_FOLDER_PREFIX=svbvn_web/staging` → `svbvn_web/staging`
- **Scopes (`CloudinaryFolderScope` in `ocean-server/src/modules/media/dto.rs` & `ocean-vn/src/screens/AdminSpecies/service.ts`):**
  - `species` → `svbvn_web/species`
  - `posts` → `svbvn_web/posts`
  - `org_members` *(alias `org/members`)* → `svbvn_web/org/members`
  - `org_contributors` *(alias `org/contributors`)* → `svbvn_web/org/contributors`
  - `org_partners` *(alias `org/partners`)* → `svbvn_web/org/partners`
  - `org_qrs` *(alias `org/qrs`)* → `svbvn_web/org/qrs`
  - `documents` → `svbvn_web/documents`
- Deletion (`POST /admin/media/cloudinary-delete`) validates `validate_public_ids_with_prefix` so only `public_id`s under the configured `<folder_prefix>/` (`svbvn_web/...`) can be deleted.

## 3. Authentication, Passwords & RBAC Flow

- **Hashing:** `ocean-server` hashes and verifies passwords with **`argon2` (`Argon2::default()`, Argon2id PHC string)** in `src/modules/auth/service.rs`, not PostgreSQL `crypt()`.
- **Onboarding & First-Login Password Change:**
  - Account creation (`POST /auth/admin/register`) is restricted to `Superadmin` (role defaults to `operator`, rejects `superadmin`), creates accounts with `status = 'pending_verification'` and `must_change_password = true`, and issues a 6-digit email OTP.
  - User verifies OTP via `/admin/verify-email` (`POST /auth/verify-email`) → `status = 'active'` before login is allowed.
  - `POST /auth/admin/login` returns `{ message, access_token, must_change_password, user, permissions }` in a single response (plus HttpOnly rotating refresh cookie); `GET /auth/me` returns `{ must_change_password, user, permissions }`.
  - When `must_change_password = true`, BE blocks `/admin/*` (`403 "Password change required before accessing this resource"`) and `PATCH /auth/me` (`403 "Password change required before updating profile"`). FE `AdminLayout` renders `ForceChangePasswordScreen`; `POST /auth/change-password` revokes all sessions, clears refresh cookie, and FE redirects to `/admin/login?changed=1`.
- **RBAC:** Full endpoint permissions matrix lives in local gitignored `ocean-server/PermCode.md` and `ocean-server/src/modules/perm/perm_data.rs`. Wildcards `*`, `<module>::*`, `<module>::<entity>::*` are enforced in `src/modules/auth/middleware.rs` and mirrored for sidebar visibility in `ocean-vn/src/layouts/private/components/adminNav.ts` (`filterAdminNavGroups`).

## 4. API Integration Status (What Is Wired vs Mock)

- **Already wired BE ↔ FE:**
  - Auth & Session: `/admin/login`, `/admin/verify-email`, `/admin/forgot-password`, `AdminLayout` session guard + logout + `ForceChangePasswordScreen`, `AdminProfilePage` (`PATCH /auth/me` + password change), and `CreateAccountModal` (`POST /auth/admin/register` for `superadmin`).
  - Media + Batch Species Import: `/admin/species/import` (`read-excel-file` parsing, client matching against `species`, direct Cloudinary upload to `svbvn_web/species`, chunked `POST /admin/species/bulk` in batches of `30`, abort/rollback + Cloudinary cleanup). Shared Cloudinary helper lives in `ocean-vn/src/lib/cloudinary.ts`.
  - Organization & Contributions (Admin + Public): All `AdminOrg*Page` screens (`info`, `members`, `contributors`, `partners`, `qrs`, `forms`) + 3 public pages (`Home`, `About` including `contributors` section, `Contribution`), using `AdminImageUploadField` (`svbvn_web/org/{members|contributors|partners|qrs}`) and Option 2 `cloudinary_public_id` DB tracking (`removed_cloudinary_public_ids` / `deleted_cloudinary_public_ids`) with automatic Cloudinary cleanup (`20261219140000_add_org_cloudinary_public_id`).
  - Global Toast Notifications: `sonner` mounted in `ocean-vn/src/components/AppQueryProvider.tsx`.
  - All Admin Pages (mock data removed, `adminData.ts` deleted): `AdminDashboardPage`, `AdminUsersPage`, `AdminPermissionGroupsPage`, `AdminPermissionAssignPage`, `AdminSpeciesPage` (list/single CRUD/bulk edit/bulk delete with `removed_cloudinary_public_ids` cleanup + direct `"species"` Cloudinary upload), `AdminThreatenedLevelsPage` (`/admin/species/threatened-levels` CRUD for `threatened_levels` with `species::threatened_level::{create,update,delete}`), `AdminPostsPage` (list/detail/CRUD with `"posts"` Cloudinary upload & cleanup), `AdminDocumentsPage`, and `AdminAuditLogsPage`. Shared Admin helpers live in `ocean-vn/src/screens/Admin/adminConfig.ts` and `saveWithCloudinaryMediaList` in `ocean-vn/src/lib/cloudinary.ts`.
  - All Public Pages (`activitiesData.ts`, `documentData.ts`, `speciesData.ts` deleted): `HomePage` (`stats`, `news`, `articles`, `org`, `partners`), `ActivitiesPage` + `/activities/[id]` SSR, `SpeciesPage` + `/species/[id]` SSR + `SpeciesMapPage` (using live `/species/threatened-levels`), and `DocumentPage`. Shared query helpers live in `ocean-vn/src/lib/apiClient.ts`.
- **Remaining / Static Content (not yet backed by external services/APIs):**
  - Email delivery in `ocean-server`: OTP delivery logs to stderr (`AUTH_LOG_VERIFICATION_CODE=true` / debug build); SMTP/Resend not yet connected.
  - Static UI copy / config: `HomePage` banner slides (`hero`), `ContactPage` (`contactData.ts`), and `ContributionPage` intro letter (`contributionData.ts`).
