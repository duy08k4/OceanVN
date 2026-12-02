## OceanVN Design System & UI Theme

Before building or editing any UI in `ocean-vn`, read [`docs/THEME.md`](./docs/THEME.md). Key rules:
- **Mode:** Light-only (`#FFFFFF` background, `#000000` primary text). Do not add dark mode variants.
- **Brand Palette:** `#38A9F4` (`brand-sky`), `#5E85B1` (`brand-steel`), `#F64E45` (`brand-coral` — keep to ~5% of UI for key CTAs, alerts, and endangered IUCN status), plus Neutral Zinc grays (`surface`, `surface-muted`, `border`, `foreground-muted`) so field photographs stay color-accurate.
- **Typography:** `Inter` (`font-sans`, use `italic` for Latin scientific names) + `JetBrains Mono` (`font-mono` for coordinates, taxonomic IDs, metrics). Use `text-justify` for body paragraphs and descriptive text blocks.
- **Elevation & Glass:** Use `glass-panel` / `glass-badge` sparingly (sticky header, modals, popovers, photo corner tags); keep standard cards crisp with `card-elevated` (`rounded-xl`, `1px` border, subtle shadow) and never tint field photos.
- **Utilities:** Use `cn()` from `@/src/lib/cn` and icons from `lucide-react`.

## OceanVN Folder & Component Conventions

- **`app/` (Route wiring only):** Keep `app/layout.tsx` minimal (`html`, `body`, fonts, `globals.css`). Use Route Groups (`app/(public)/`, `app/(private)/`) so public and private/admin/auth layouts do not nest/overlap.
- **`src/layouts/<scope>/` (Layout shells + colocated components):** Place layout shells here (e.g., `src/layouts/public/PublicLayout.tsx`, `src/layouts/private/`). Components belonging to a layout go inside a `components/` subfolder directly inside that layout folder (e.g., `src/layouts/public/components/PublicHeader.tsx`, `src/layouts/public/components/PublicFooter.tsx`).
- **`src/screens/`:** Page/screen UI implementations imported by `app/` routes. Screen-specific components go in a colocated `components/` subfolder (e.g., `src/screens/Home/components/`).
- **`src/types/`:** Centralized TypeScript types and interfaces shared across the project (e.g., `src/types/home.ts`, re-exported via `src/types/index.ts`). Do not scatter shared domain types inside screen or component files.
- **`src/lib/`:** Shared utilities (e.g., `src/lib/cn.ts`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
