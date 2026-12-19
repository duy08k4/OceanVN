## OceanVN Design System & UI Theme

Before building or editing any UI in `ocean-vn`, read [`docs/THEME.md`](./docs/THEME.md). Key rules:
- **Mode:** Light-only (`#FFFFFF` background, `#000000` primary text). Do not add dark mode variants. Always use light-toned surfaces (`bg-white/...`) rather than dark overlays on public pages.
- **Brand Palette:** `#38A9F4` (`brand-sky`), `#5E85B1` (`brand-steel`), `#F64E45` (`brand-coral` — keep to ~5% of UI for key CTAs, alerts, and endangered IUCN status), plus Neutral Zinc grays (`surface`, `surface-muted`, `border`, `foreground-muted`) so field photographs stay color-accurate.
- **Typography & Alignment:** `Inter` (`font-sans`, use `italic` for Latin scientific names) + `JetBrains Mono` (`font-mono` for coordinates, taxonomic IDs, metrics). Use `text-justify` for all body paragraphs and descriptive text blocks.
- **Photos, Glass & Anti-Slop Rules:**
  - Never blur or tint field photographs. When placing a box over a photo (e.g., Hero intro box), do **not** use `backdrop-blur` (it smears the photo behind); use a crisp light translucent background (`bg-white/65`) positioned low so photo subjects remain unobstructed, and support clicking the banner photo for a fullscreen lightbox view.
  - Avoid generic AI-template patterns: no repetitive uppercase eyebrows on every section, no decorative `border-l-4` clutter where clean typography works better, no pastel icon/monogram boxes for sponsor cards (use a clean `1px` hairline 4-column grid instead), and keep `card-elevated` / `glass-panel` restrained.
- **Container Edges:** Use `mx-auto max-w-7xl px-4 sm:px-6 lg:px-8` consistently across header, page sections, and footer so left and right edges align.
- **Utilities & Icons:** Use `cn()` from `@/src/lib/cn` and icons from `lucide-react` (note: `lucide-react` v1+ does not export `Facebook` or `Youtube` — use inline SVGs for social icons).

## OceanVN Folder & Component Conventions

- **`app/` (Route wiring only):** Keep `app/layout.tsx` minimal (`html`, `body`, fonts, `globals.css`, `OceanVN.png` favicon/icons). Use Route Groups (`app/(website)/`, `app/(private)/`) so public website and private (admin + auth sharing a layout) do not nest/overlap.
- **`src/layouts/<scope>/` (Layout shells + colocated components):** Place layout shells here (e.g., `src/layouts/public/PublicLayout.tsx`, `src/layouts/private/`). Components belonging to a layout go inside a `components/` subfolder directly inside that layout folder (e.g., `src/layouts/public/components/PublicHeader.tsx`, `PublicFooter.tsx`).
- **`src/screens/`:** Page/screen UI implementations imported by `app/` routes. Keep screen-specific components in `components/` (e.g., `src/screens/Home/components/`, `src/screens/Activities/components/`), mock data in `*Data.ts`, and screen-specific domain helpers in `*Helpers.ts` (e.g., `postHelpers.ts`).
- **`src/config/`:** Static configuration, option lists, and UI metadata mappings (e.g., `src/config/activities.ts`, re-exported via `src/config/index.ts`).
- **`src/types/`:** Centralized TypeScript types and interfaces shared across the project, named with the `.type.ts` suffix (e.g., `src/types/home.type.ts`, `src/types/about.type.ts`, `src/types/activities.type.ts`, re-exported via `src/types/index.ts`). Do not scatter shared domain types inside screen or component files.
- **`src/lib/`:** Shared pure utilities and formatters used across screens (e.g., `src/lib/cn.ts`, `src/lib/format.ts`).

## Frontend API Integration, Notifications & Domain Rules

- **API & Service Layer (`@tanstack/react-query`):**
  - Use `src/lib/apiClient.ts` (`NEXT_PUBLIC_API_BASE_URL`, in-memory bearer token, single-flight `/auth/admin/refresh`, `credentials: "include"`) wrapped with `@tanstack/react-query` (`src/components/AppQueryProvider.tsx`).
  - Each connected screen defines its API functions in a colocated `service.ts` inside `src/screens/<Screen>/service.ts`. Screens not yet connected to `ocean-server` still read from `*Data.ts` mock data (check root `AGENTS.md` for current BE↔FE wiring status).
- **Toast Notifications (`sonner`):** `<Toaster theme="light" position="top-right" richColors closeButton />` is mounted globally in `src/components/AppQueryProvider.tsx`; trigger `toast.success` / `toast.warning` / `toast.error` / `toast.info` on API mutations and admin actions.
- **Static Export / SSR Safety:** Avoid `useSearchParams()` in client pages unless wrapped in `<Suspense>` (breaks Next.js static prerendering). Use `useClientSearchParams()` from `src/lib/useClientSearchParams.ts` (`useSyncExternalStore`) to read query params safely on the client.
- **Cloudinary & Species Batch Import:** Image uploads go directly browser → Cloudinary using signed requests from `POST /admin/media/cloudinary-signature` (`CloudinaryFolderScope` in `src/screens/AdminSpecies/service.ts`: `species`, `posts`, `org_members`, `org_contributors`, `org_partners`, `org_qrs`, `documents`, stored under `svbvn_web/...`). Species Excel batch import parses via `read-excel-file` and uploads in chunks of `30` with abort/rollback cleanup.
- **Search, Filters & Pagination:** Do not mutate the browser URL (`?q=...`) when filtering or searching on paginated pages unless asked. Backend integration calls APIs with filter/page params rather than filtering only the visible page slice.
- **Activities / Posts Schema (`src/types/activities.type.ts`):**
  - `PostType` has 6 values: 5 public (`news`, `activity`, `event`, `announcement`, `project`) + `draft` (admin-only). Public `/activities` routes must exclude both `post_type === "draft"` and `published_at === null`.
  - Time filtering and sorting uniformly use `published_at`.
  - `is_external = true` posts open `source_url` in a new tab and must remain visually distinct on cards (top-right domain `glass-badge` + external source attribution block with `source_author` and `source_published_at`); `is_external = false` posts link to `/activities/[id]` (`content` paragraphs + `post_assets` gallery with `is_primary` cover and Lightbox).
- **Legal Compliance & ICP Feature Gate (`docs/COMPLIANCE_NOTES.md`):**
  - OceanVN **does not yet have an ICP license** (*Giấy phép thiết lập trang thông tin điện tử tổng hợp* under Nghị định 147/2024/NĐ-CP). When developing future features involving external news aggregation (`is_external = true`), community submissions, or user comments/social features, remind the user of [`docs/COMPLIANCE_NOTES.md`](./docs/COMPLIANCE_NOTES.md) and **implement the feature with a lock/gate disabled publicly until ICP is obtained**.
  - On `/contribution`, frame the 2 static donation QR codes strictly as voluntary support for open-data infrastructure/maintenance (not charity fundraising under Nghị định 93/2021/NĐ-CP and not e-commerce under Nghị định 52/2013 & 85/2021).
  - Always enforce Vietnamese maritime sovereignty labels (Hoàng Sa — Đà Nẵng, Trường Sa — Khánh Hòa, Biển Đông) and strip third-party disputed layers on all maps.

## Public Routes, Content & Deployment Notes

- **Public Nav Routes:** `/` (`Trang chủ`), `/about` (`Về chúng tôi`), `/activities` (`Hoạt động`), `/species` (`Dữ liệu sinh vật`), `/document` (`Tài liệu`), `/contact` (`Liên hệ`), `/contribution` (`Đóng góp`).
- **Official Contact Channels (Footer):** Email `sinhvatbienvietnam@gmail.com`, Facebook `https://www.facebook.com/MarineBiologyOfVietnam/`, YouTube `https://www.youtube.com/@SinhvatbienVietNam`.
- **Content Integrity:** Do not rewrite or alter user-provided Vietnamese copy (such as the Foreword in `homeData.ts` or About intro in `aboutData.ts`) unless explicitly asked.
- **Cloudflare Workers (`@opennextjs/cloudflare`):** Keep `images: { unoptimized: true }` and do **not** enable `cacheComponents` or `partialPrefetching` in `next.config.ts` (unsupported on Cloudflare Workers, causes 500 / Error 1101). `open-next.config.ts` uses `kvIncrementalCache` with `enableCacheInterception: true`, and `wrangler.jsonc` configures `NEXT_INC_CACHE_KV` + `observability.enabled = true`. Use `npm run preview` / `npm run deploy`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
