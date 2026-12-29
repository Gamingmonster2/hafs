# Architectural Decisions

**Documentation updated:** 2026-12-25
Each entry records a decision that later contributors (human or AI) are likely to question. **Status** says whether the decision still holds.

---

## D1 — Explicit subdomain routes, never a wildcard

**Date:** 2026-12-02 (`5821a46f`), documented in `wrangler.toml` L5–8
**Status:** active — do not change without checking live custom domains

`wrangler.toml` lists 22 explicit patterns (`www.qurancomplex.ly/*`, 6 riwayat, 3 pdf editions, 12 translations). There is **no** `*.qurancomplex.ly/*` and no bare `qurancomplex.ly/*`.

**Why:** the zone hosts other properties on separate projects — `archive.qurancomplex.ly`, `mp3.qurancomplex.ly`, `audio.qurancomplex.ly` (verified 2026-12-25: each serves its own application with no `X-QC-Router` header). A wildcard route would intercept them and break those sites.

**Consequence:** adding an edition requires editing `wrangler.toml`. Forgetting that step produces a dead host (see D2).

---

## D2 — Three independent host → edition maps

**Date:** original Worker design
**Status:** active, but a known source of bugs

The mapping exists in three places: `ROUTES` (`worker/index.js` L173–174), the `routes` array (`wrangler.toml`), and `mushafFromHost()` (`src/App.tsx` L25–51).

**Why:** the Worker needs it before any JS runs (for server-side meta), the frontend needs it after hydration, and Cloudflare needs it to route at all. There is no shared source because the Worker is plain JavaScript and the frontend is TypeScript.

**Consequence:** they must be kept in sync by hand. The un-routed alias `duri.qurancomplex.ly` (code has it, `wrangler.toml` does not) is the live example — `KNOWN_ISSUES.md` #4.

---

## D3 — `READER_BASE` points at GitHub Pages

**Date:** 2026-11-18; value in `wrangler.toml` L40
**Status:** active, with a documented fragility

The Worker proxies every reader asset from `https://gamingmonster2.github.io/hafs/`, published from the `gh-pages` branch by `pages-preview.yml`.

**Why:** the Worker is a thin edge router; the static build already needed a public host, and GitHub Pages is free and tied to the repository. `vite.config.ts` sets `base: './'` precisely so the same build works under a subpath.

**Trade-off accepted:** the Reader's availability depends on GitHub Pages and on `Gamingmonster2.github.io` keeping **no user-site custom domain**. On 2026-12-25/28 the origin `301`-redirected to `http://ly.id.ly/hafs/` (plain HTTP, then 404) only because `ly.id.ly` was set as custom domain on the user-site repository `Gamingmonster2/Gamingmonster2.github.io` (with a root `CNAME` file there). Fixed 2026-12-29 (see `KNOWN_ISSUES.md` Resolved table, former #10): `ly.id.ly` moved to project repository `Gamingmonster2/pearl`, user-site custom domain removed, and `https://gamingmonster2.github.io/hafs/` now serves 200 directly over HTTPS. **Rule:** never put a custom domain (or `CNAME` file) on `Gamingmonster2/Gamingmonster2.github.io`, because GitHub then 301-redirects all `gamingmonster2.github.io/*` paths including `/hafs/`. `wrangler.toml` L38–39 records the optional alternative: switch `READER_BASE` to a Cloudflare Pages project once `deploy.yml` works.

---

## D4 — Landing page embedded in the Worker bundle

**Date:** 2026-11-18
**Status:** active

`landingHtml` is a ~700-line template literal inside `worker/index.js` (L204–929), not a file in `dist/`.

**Why:** the homepage must be served for the main domain even when the reader build is unavailable, and it must be available before any asset fetch. Embedding it removes a round trip and a failure mode.

**Consequence:** homepage edits require a Worker deploy, not just a static build. The local preview generator (`scripts/make-preview-html.mjs` → `preview.html`) exists so the page can be reviewed without deploying.

---

## D5 — No router library; query parameters + subdomain

**Date:** 2026-11-18
**Status:** active

Navigation is `?mushaf=<id>&page=<n>` (plus `?image=`), read in `src/App.tsx` L20–66, with `history.replaceState` for updates (L223–227).

**Why:** the app has exactly one screen (the page viewer) and two parameters. A router would add a dependency (runtime deps are deliberately only `react` and `react-dom`) for no benefit.

**Consequence:** deep links are server-rendered as SEO pages by the Worker; there is no client-side route table to extend.

---

## D6 — Per-edition lazy JSON instead of one bundle

**Date:** 2026-11-18 (`Add … lazy-load data…`)
**Status:** active

Each edition's page URLs and index live in their own `<id>-pages.json` / `<id>-index.json`, imported through `loadPages()` / `loadIndex()` dynamic imports.

**Why:** 18,847 image URLs across 21 editions would dominate the initial bundle. Lazy loading keeps the main bundle at ~275 KB (85 KB gzip) while a riwayah page file is ~175 KB and only loads when selected.

**Consequence:** first selection of an edition costs an extra request; no prefetching is implemented.

---

## D7 — Page images are hosted outside the repository (mostly)

**Date:** 2026-11-19 → 2026-11-20
**Status:** active, deliberate

Riwayah pages are hot-linked from Blogger (`blogger.googleusercontent.com`). The 3 Arabic editions and 12 translations are stored **in** the repository as WebP under `public/images/<id>/`.

**Why:** GitHub's 1 GB repository limit. Full-resolution originals for all 21 editions would exceed it; conversions were scaled (translations: ~459×689, WebP q78, scale 0.85) to fit.

**Consequence:** riwayah availability depends on Blogger (observed breakage for `warsh` — `KNOWN_ISSUES.md` #9), while translations are self-hosted but make the repository large. `ARCHIVING.md` covers long-term mirroring.

---

## D8 — SEO pages generated at build time and gitignored

**Date:** 2026-11-20
**Status:** active

18,847 per-page HTML files are produced by `scripts/build-seo.mjs` on every build and excluded from Git (`.gitignore` L12–14). The 53 hub pages are tracked.

**Why:** committing ~18,847 generated files would bloat history and conflict on every regeneration; regenerating is deterministic and fast relative to the full build.

**Consequence:** a fresh clone has no page-level SEO files until `npm run build` runs; any process serving `public/seo/pages` directly from a clone will 404.

---

## D9 — Single plain CSS file, no framework

**Date:** 2026-11-18
**Status:** active

All styling lives in `src/styles.css` (661 lines) with design tokens on `:root` and a `[data-theme="dark"]` override.

**Why:** the visual language (glass cards, aurora/gold accents, RTL layout) is bespoke; a utility framework would add a build step and dependencies without reuse.

---

## D10 — Arabic-only UI, no i18n layer

**Date:** original
**Status:** active

UI strings are hardcoded Arabic in components; `src/seo.ts` and the Worker generate Arabic metadata.

**Why:** the product serves Arabic readers; the 12 translations change the *content*, not the interface.

**Consequence:** adding interface languages would require introducing an i18n mechanism — a real feature request, not a refactor.

---

## D11 — Development on `reader-preview`, `main` lags

**Date:** by 2026-11-27
**Status:** active, problematic

`origin/main` is 9 commits behind `origin/reader-preview` (verified 2026-12-25: `HEAD..origin/main` = 0, `origin/main..HEAD` = 9). The remote default branch is `main`.

**Why:** `reader-preview` became the integration branch for the GitHub Pages preview pipeline (`pages-preview.yml` triggers on it).

**Consequence:** workflows that trigger only on `main` (`deploy.yml`) build old code. See `KNOWN_ISSUES.md` #7 for the recommended resolution.

---

## D12 — Legacy v1 archived, not deleted

**Date:** 2026-11-20
**Status:** active

`legacy/index.html` (415 KB) and `legacy/README.md` keep the original single-edition PWA; branch `legacy-v1` keeps its history. Nothing in the build references it.

**Why:** explicit project rule — the archive must not affect the current build or image links.

**Consequence:** the file exists in the tree but is dead code; do not "clean it up".

---

## D13 — Explicit routes for the Worker instead of a Cloudflare Pages project for the main site

**Date:** 2026-12-02
**Status:** active

**Why:** the main domain needs server-side per-edition title/meta injection and a landing page that does not depend on the static build; that logic lives in the Worker.

**Consequence:** two deployment pipelines exist for one product (Worker for the front door, GitHub Pages for the reader build, Cloudflare Pages intended but failing). This split is the root cause of several current issues in `KNOWN_ISSUES.md`.
