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

- **`app/` (Route wiring only):** Keep `app/layout.tsx` minimal (`html`, `body`, fonts, `globals.css`, `OceanVN.png` favicon/icons). Use Route Groups (`app/(public)/`, `app/(private)/`) so public and private (admin + auth sharing a layout) do not nest/overlap.
- **`src/layouts/<scope>/` (Layout shells + colocated components):** Place layout shells here (e.g., `src/layouts/public/PublicLayout.tsx`, `src/layouts/private/`). Components belonging to a layout go inside a `components/` subfolder directly inside that layout folder (e.g., `src/layouts/public/components/PublicHeader.tsx`, `PublicFooter.tsx`).
- **`src/screens/`:** Page/screen UI implementations imported by `app/` routes. Screen-specific components go in a colocated `components/` subfolder (e.g., `src/screens/Home/components/`, `src/screens/About/components/`).
- **`src/config/`:** Static configuration, option lists, and UI metadata mappings (e.g., `src/config/activities.ts`, re-exported via `src/config/index.ts`).
- **`src/types/`:** Centralized TypeScript types and interfaces shared across the project, named with the `.type.ts` suffix (e.g., `src/types/home.type.ts`, `src/types/about.type.ts`, `src/types/activities.type.ts`, re-exported via `src/types/index.ts`). Do not scatter shared domain types inside screen or component files.
- **`src/lib/`:** Shared utilities (e.g., `src/lib/cn.ts`, `src/lib/format.ts`).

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
