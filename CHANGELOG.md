# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/); versions follow Conventional Commits wording used in the Git history.

**Documentation updated:** 2026-12-29

> **Versioning note (verified):** the repository contains **no Git tags**. The version `2.0.0` below is taken from `CITATION.cff` (`version: 2.0.0`, `date-released: 2026-11-21`). Older releases were never tagged in Git.

---

## [Unreleased]

Changes committed after 2026-11-21 that are not part of a released version.

### Fixed
- **Agent JSON endpoint and deep-link SEO metadata blocked by a poisoned 24-hour edge cache** (2026-12-29, `worker/index.js` router `6.2.1-agent-index-cache-fix`): `?format=json` returned `503 {"error":"AI index unavailable"}` and `/?page=N` on subdomains served the generic edition title with canonical `/`, even though `/ai/pages.json` itself served `200`. Cause: both `pageJsonResponse` and `pageMetaFor` fetched `ai/pages.json` with `cf: { cacheEverything: true, cacheTtl: 86400 }` and default `redirect: 'follow'`; during the `ly.id.ly` origin-redirect window they followed the 301 to `http://ly.id.ly/hafs/ai/pages.json` (404) and Cloudflare cached that failure under the original URL key for 24 hours. Fix: shared `loadAiPagesIndex()` with a new cache-busting query key (`qcv`), `redirect: 'manual'`, `cacheTtlByStatus: { '200-299': 3600, '404': 15, '500-599': 0 }` (failures never cached for a day), per-isolate memory cache, page-range validation returning `404` `page out of range` (previously `200` with `surah: null`), and human edition labels in titles. Docs also corrected for retired sitemaps and the non-existent `TEXT_TRIAL_EDITIONS` `<dialog>` trial. Local verification: 17/17 Worker checks, `npm run typecheck`, `wrangler deploy --dry-run`. Deployed manually to production Worker `aether` (Version ID `bae2fea0-1620-441a-9927-1310b6268972`) with explicit user authorization.

### Added
- **Shared Telegram contact bot** (2026-12-21, `1c7bfeed`): one bot for all subdomains with `site` and `section` labels; endpoints `POST /api/feedback`, `/api/message`, `/api/comment` (see `API.md`).
- **Deeper SEO metadata** (2026-12-22, `1eb1327c`): `FAQPage` schema, `Article` metadata, fuller `robots` directives.
- **Madinah mushaf PDF cross-links** (2026-12-22, `978cd3b0`): `archive.qurancomplex.ly/mushaf-pdf/` linked from all 21 riwayah index pages and `/riwayat`.
- **IndexNow re-submission** (2026-12-28): `npm run indexnow` (`scripts/submit-indexnow.mjs`) reads live per-host sitemaps, verifies `/<key>.txt` on each of the 22 hosts, and POSTs same-host canonical URLs to `https://api.indexnow.org/indexnow` (supports `--dry-run` and `--host=`). The public verification key is served at the root of every host by the Worker.

### Changed
- **Clearer juz titles, "open in reader" CTA, prev/next pager with index link** (2026-12-18, `f36182d3`).
- **App-like reading mode** (2026-12-05, `76c8643d`): always fit to screen, browser zoom lock, double-tap to refit, compact landscape bars.
- **One-time riwayah note** (2026-12-05, `95e4a474`) explaining Qaloon/Warsh script differences.
- **Explicit subdomain routes and live worker name** (2026-12-02, `5821a46f`): Worker renamed to `aether`, routes switched to explicit per-subdomain patterns.
- **Strictly single-host sitemaps and `robots.txt`** (2026-12-28): `/sitemap.xml` on `www` becomes a sitemap index of `www`-only URLs (`/sitemaps/main.xml` + three image sitemaps); every edition subdomain serves its own `<urlset>` of `/` and `/page/<n>` URLs with same-host image tags. Each host's `robots.txt` advertises only that host's sitemap. Mixed-host `sitemap-mushafs.xml` and `sitemap-pages.xml` are retired. Canonical links standardized to `https://www.qurancomplex.ly` (`www`) and `https://<edition>.qurancomplex.ly/page/<n>` (editions).

### Fixed
- **Corrupted line that broke the Worker build** (2026-12-25, `41d43871`): a previously committed line contained literal escape text (`\|\| \x27hafs\x27`), which failed `wrangler deploy` with `Syntax error "|"`. A stray UTF-8 BOM at the start of `worker/index.js` was removed in the same commit. *This is what made the automated Worker deploy fail on 2026-12-24; see `KNOWN_ISSUES.md` #1.*
- **Hafs edition default** (2026-12-24, `a7a3b833`): `mushaf = ROUTES[hostname] || 'hafs'` so an unmapped host falls back to the Hafs edition instead of `undefined`.
- **Douri host typo and broken juz pages** (2026-12-28): `duri.qurancomplex.ly` corrected to `douri.qurancomplex.ly` in `README.md`, `src/App.tsx`, `src/seo.ts`, `scripts/build-seo.mjs`, and `worker/index.js` (`ROUTES` now matches `wrangler.toml` exactly); `/juz-29` and `/juz-30` 301 to `/juz-tabarak` and `/juz-amma`; `/riwayah/duri` 301 to `/riwayah/douri`; `/page/<id>/<n>` on `www` 301 to the edition's canonical page.
- **True 404 instead of soft-404** (2026-12-28): unknown `www` paths now return an Arabic 404 page with HTTP 404; the landing page is served only at `/`.
- **Reader origin `ly.id.ly` redirect eliminated at its real source** (2026-12-29): `ly.id.ly` was not in this repository — it was the custom domain (and root `CNAME` file) of the user-site repository `Gamingmonster2/Gamingmonster2.github.io`, which made GitHub 301-redirect every `gamingmonster2.github.io/hafs/*` request to `http://ly.id.ly/hafs/*` (404). Moved `ly.id.ly` (and PEARL `index.html`) to dedicated project repository `Gamingmonster2/pearl`, removed `CNAME`/`cname` from `Gamingmonster2.github.io` (Pages left enabled), and requested a fresh Pages build for `hafs` (`gh-pages`). `https://gamingmonster2.github.io/hafs/` now serves 200 directly over HTTPS with no redirect; `ly.id.ly` serves PEARL with 200.

### Deployed / Operations (2026-12-29)
- **Worker `6.2-per-host-sitemaps` live on production** (`aether`, Version ID `faceb9f6-6fab-445c-b3b6-2ef50f34c63f`): manual `npx wrangler deploy --config wrangler.toml` after `pages-preview.yml` published the new sitemaps to `gh-pages`. Verified live on all 22 hosts: strict single-host `robots.txt` and `sitemap.xml`, canonical links, 301 legacy/juz redirects, real 404s, and `/<INDEXNOW_KEY>.txt` = 200.
- **IndexNow submission completed for all 22 hosts**: initial run returned `202` (`www`) and `403 SiteVerificationNotCompleted` (21 subdomains) pending async key verification; retry after ~3 minutes returned **HTTP 200 on all 22 hosts** (18,922 URLs total).

---

## [2.0.0] — 2026-11-21

The rebuild: a unified React/Vite application replacing the single-file v1 reader.

### Added
- **Unified React + Vite + TypeScript reader** (2026-11-18, `Rebuild mushaf reader…`): surah/juz index, lazy-loaded edition data, theme filters, focus mode, PWA icons, responsive layout.
- **Cloudflare Worker gateway** with an Arabic landing page and unified subdomain routing (2026-11-18), then polished with glass-card styling.
- **SEO generation** (2026-11-18): sitemaps, image sitemaps, 30 juz pages, per-edition metadata; later extended to **18,847 per-page SEO pages for all 21 editions** (2026-11-20, `feat(seo): per-page indexable SEO…`).
- **Comfortable reading features** (2026-11-18/19): fit mode, hideable UI, page-turn sound with mute, gentle zoom steps, clearer page arrows, Android zoom/fullscreen fixes, installable PWA.
- **pdfquran editions** (2026-11-19, `feat(reader): add pdfquran editions, SEO and worker routes`): three Arabic editions plus per-riwayah SEO metadata on subdomains.
- **Translation image assets** (2026-11-19 → 2026-11-20): 12 translations converted to WebP and committed in ~80 batch commits (`assets(pdfquran): WebP pages …`), plus covers.
- **Machine-readable discovery layer** (2026-11-21, `7e5848c5`): `llms.txt`, `llms-full.txt`, `/ai/*.json` for chat agents and search.
- **Text-based image names and deep-link metadata** (2026-11-21, `bb9879a3`).
- **Glass cards with compressed first-page previews** for all 21 editions (2026-11-20, `56cacb05`).
- **Local landing preview generator** (`make-preview-html.mjs` → `preview.html`, 2026-11-21).

### Changed
- **AI crawlers allowed** in `robots.txt`; corrected the Al-Kahf example index (2026-11-21, `04b85707`).

### Archived
- **Original v1 single-edition PWA** preserved verbatim in `legacy/index.html` and on the `legacy-v1` branch (2026-11-20). It is not built or deployed.

### Documentation
- **Preservation plan and MIT license** (2026-11-27, `2d8c46ff`): `ARCHIVING.md`, `ASSETS-LICENSE.md`, `LICENSE`.

---

## [1.x] — legacy

The first version (single-file Hafs reader) predates this repository's history; the repository's first commit is the v2 rebuild on 2026-11-18. Its source is preserved in `legacy/index.html` and on the `legacy-v1` branch. **Detailed 1.x history is not available in this repository — treat any 1.x detail as unverified.**

---

## Documentation

| Date | Change |
| --- | --- |
| 2026-12-25 | Initial AI-ready documentation set: `AGENTS.md`, `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `DEVELOPMENT.md`, `CHANGELOG.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`, `DEPLOYMENT.md`, `CONFIGURATION.md`, `API.md`, `TESTING.md`, `SECURITY.md`, `INTEGRATIONS.md` |
