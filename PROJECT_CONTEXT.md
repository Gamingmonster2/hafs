# Project Context

**Documentation updated:** 2026-12-25
**Repository:** https://github.com/Gamingmonster2/hafs
**Live site:** https://qurancomplex.ly/ (redirects to `www.qurancomplex.ly`)
**Primary development branch:** `reader-preview`

---

## 1. What this project is

A **digital mushaf (Quran) reading platform** in Arabic that publishes **21 photographic editions** of the Qur'an and its translations, each on its own subdomain of `qurancomplex.ly`.

The 21 editions fall into three groups (source of truth: `src/data/mushafs.ts`, mirrored by `worker/index.js`):

| Group | Count | IDs | Pages each |
| --- | --- | --- | --- |
| Madinah mushaf riwayat | 6 | `hafs`, `qaloon`, `warsh`, `shubah`, `susi`, `douri` | 604 |
| Arabic editions from pdfquran.com | 3 | `standard1`, `standard2`, `big` | 604 |
| Translations | 12 | `anko`, `chinese`, `english`, `french`, `hausa`, `indonesian`, `portuguese`, `tamil`, `telugu`, `turkish`, `urdu`, `vietnami` | 646–1768 (own numbering) |

**Total: 18,847 page images.**

### What a visitor gets

- A single-page React reader: full-page image, surah/juz index, direct page navigation, zoom (75–200 %), light/sepia/dark themes, night mode, page-turn sound, bookmark, focus mode, PWA install.
- Per-page SEO: 18,847 generated HTML pages plus 53 hub pages, so search engines can index every page of every edition.
- A machine-readable layer (`llms.txt`, `llms.txt` full form, `/ai/*.json`) for chat assistants and search crawlers.
- A contact form that forwards feedback / messages / comments to a Telegram bot through the Worker.

### What it is *not*

- Not a text Qur'an: it serves **photographs of pages**, not an editable/verifiable text corpus.
- Not a translation engine: the 12 translations are converted from PDF files obtained from [pdfquran.com](https://www.pdfquran.com/).
- Not a multi-tenant CMS: all 21 editions are hardcoded in one registry.

---

## 2. Technology stack (verified from files)

| Layer | Technology | Evidence |
| --- | --- | --- |
| Frontend | React 19 + TypeScript 5.8 + Vite 6 | `package.json` L22–32 |
| Styling | One plain CSS file, no CSS framework | `src/styles.css` (661 lines) |
| Routing | None (no router library); query params + subdomain | `src/App.tsx` L20–66 |
| State | React `useState` + a `localStorage` hook | `src/hooks/usePersistentState.ts` |
| Edge / API | Cloudflare Worker (`aether`), plain JavaScript, no framework | `worker/index.js`, `wrangler.toml` |
| Build | `tsc -b` → `scripts/build-seo.mjs` → `scripts/build-ai.mjs` → `vite build` | `package.json` L10 |
| CI | GitHub Actions ×3 | `.github/workflows/` |
| Hosting | Cloudflare (zone + Worker + DNS) and GitHub Pages (preview build) | `DEPLOYMENT.md` |
| Runtime dependencies | **Only** `react`, `react-dom` | `package.json` L22–25 |

**There is no database.** All state is either (a) static JSON committed to the repository, (b) URLs in generated JSON files, or (c) `localStorage` in the browser. Nothing is written server-side except Telegram message forwarding.

---

## 3. Who it is for

- **Arabic-speaking readers** who want to read the Madinah mushaf in six riwayat or compare translations.
- **Search engines**, via per-page static SEO and sitemaps.
- **AI assistants**, via `llms.txt` and `/ai/*.json` indexes.
- **The maintainer**, who receives user contact through a single Telegram bot.

---

## 4. Repository at a glance

```
qurancomplex.ly/
├── index.html              Vite entry (Arabic RTL shell)
├── preview.html            Standalone local preview of the Worker landing page (not built)
├── src/                    React application
│   ├── App.tsx             entire app logic (state, URL sync, SEO, PWA)
│   ├── components/         PageViewer, Toolbar, BottomBar, PageIndexDrawer, ContactDialog
│   ├── data/               mushafs.ts registry + 42 JSON files (pages + indexes)
│   └── styles.css          all styling
├── worker/                 Cloudflare Worker front door
│   ├── index.js            routing, landing page, SEO proxy, page meta, JSON API (1,208 lines)
│   └── telegram.js         Telegram contact API + rate limiting (212 lines)
├── scripts/                build, SEO, AI, import and health-check scripts (11 files)
├── public/                 static assets copied into dist/ (images, audio, icons, AI files)
│   └── seo/                generated SEO HTML (18,847 page files are gitignored)
├── legacy/                 archived v1 single-edition PWA (not built, not deployed)
├── reports/                health-check output (gitignored, only .gitkeep tracked)
├── .github/workflows/      deploy.yml, deploy-worker.yml, pages-preview.yml
└── wrangler.toml           Worker config: name, routes, READER_BASE, observability
```

Full command reference: `DEVELOPMENT.md`. Deployment flows: `DEPLOYMENT.md`.

---

## 5. Current status (2026-12-25)

| Item | State |
| --- | --- |
| Reader build | ✅ `npm run typecheck` and `npx vite build` succeed locally |
| Live main site | ✅ `https://www.qurancomplex.ly/` serves the landing page |
| Live subdomains | ✅ 21 edition subdomains each return their own edition, and `www.qurancomplex.ly` returns the landing page — 22 route patterns in total (verified 2026-12-25) |
| Custom domains `archive` / `mp3` / `audio` | ✅ not intercepted by the Worker (verified 2026-12-25) |
| Automated Worker deploy | ❌ failing — see `KNOWN_ISSUES.md` #1 |
| Automated Cloudflare Pages deploy | ❌ last run failed 2026-11-27 — see `KNOWN_ISSUES.md` #2 |
| GitHub Pages preview | ✅ succeeding (`pages-preview.yml`) |
| Automated tests | ❌ none exist |
| Contact form | ⚠️ code complete; depends on Cloudflare secrets (status not verifiable from the repository) |

**Unverified / unknown:** whether Cloudflare secrets for the Telegram bot are set, the reason GitHub Actions logs report for the failing deploy (logs need repository admin), and the contents of the Cloudflare dashboard beyond what was reported in conversation.

---

## 6. Glossary

| Term | Meaning here |
| --- | --- |
| **riwayah** | A narration of the Madinah mushaf (Hafs, Qaloon, Warsh, Shubah, Susi, Douri) |
| **edition** | Any of the 21 published items, including translations |
| **Worker / front door** | Cloudflare Worker `aether`, the edge router in front of all subdomains |
| **READER_BASE** | The upstream origin the Worker proxies reader files from (currently GitHub Pages) |
| **landing page** | The Arabic homepage HTML embedded inside the Worker (`landingHtml`) |
| **SEO pages** | Static HTML generated by `scripts/build-seo.mjs` into `public/seo/` |
| **router version** | `ROUTER_VERSION` string in `worker/index.js`, echoed as `X-QC-Router` |

---

## 7. Related documents

- `ARCHITECTURE.md` — request flows, data model, component boundaries
- `DEVELOPMENT.md` — setup, commands, how to add an edition
- `KNOWN_ISSUES.md` — what is broken right now
- `DECISIONS.md` — why the design is the way it is
- `ARCHIVING.md` (Arabic) — long-term preservation plan
- `ASSETS-LICENSE.md` (Arabic) — MIT covers code only; images belong to their sources
