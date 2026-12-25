# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/); versions follow Conventional Commits wording used in the Git history.

**Documentation updated:** 2026-12-25

> **Versioning note (verified):** the repository contains **no Git tags**. The version `2.0.0` below is taken from `CITATION.cff` (`version: 2.0.0`, `date-released: 2026-11-21`). Older releases were never tagged in Git.

---

## [Unreleased]

Changes committed after 2026-11-21 that are not part of a released version.

### Added
- **Shared Telegram contact bot** (2026-12-21, `1c7bfeed`): one bot for all subdomains with `site` and `section` labels; endpoints `POST /api/feedback`, `/api/message`, `/api/comment` (see `API.md`).
- **Deeper SEO metadata** (2026-12-22, `1eb1327c`): `FAQPage` schema, `Article` metadata, fuller `robots` directives.
- **Madinah mushaf PDF cross-links** (2026-12-22, `978cd3b0`): `archive.qurancomplex.ly/mushaf-pdf/` linked from all 21 riwayah index pages and `/riwayat`.

### Changed
- **Clearer juz titles, "open in reader" CTA, prev/next pager with index link** (2026-12-18, `f36182d3`).
- **App-like reading mode** (2026-12-05, `76c8643d`): always fit to screen, browser zoom lock, double-tap to refit, compact landscape bars.
- **One-time riwayah note** (2026-12-05, `95e4a474`) explaining Qaloon/Warsh script differences.
- **Explicit subdomain routes and live worker name** (2026-12-02, `5821a46f`): Worker renamed to `aether`, routes switched to explicit per-subdomain patterns.

### Fixed
- **Corrupted line that broke the Worker build** (2026-12-25, `41d43871`): a previously committed line contained literal escape text (`\|\| \x27hafs\x27`), which failed `wrangler deploy` with `Syntax error "|"`. A stray UTF-8 BOM at the start of `worker/index.js` was removed in the same commit. *This is what made the automated Worker deploy fail on 2026-12-24; see `KNOWN_ISSUES.md` #1.*
- **Hafs edition default** (2026-12-24, `a7a3b833`): `mushaf = ROUTES[hostname] || 'hafs'` so an unmapped host falls back to the Hafs edition instead of `undefined`.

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
