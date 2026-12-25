# Development Guide

**Documentation updated:** 2026-12-25
Read `AGENTS.md` and `PROJECT_CONTEXT.md` first.

---

## 1. Prerequisites

| Tool | Version used | Notes |
| --- | --- | --- |
| Node.js | 22 (CI uses 22) | `.github/workflows/deploy.yml` L21 |
| npm | ships with Node | `package-lock.json` is committed; use `npm ci` in CI |
| Python | 3.x — only for the import scripts | `import:pdfquran`, `import:translations`, `import:covers` |
| Python packages | `Pillow` (pdfquran, covers), `pypdfium2` (translations) | not pinned anywhere; install manually if you run those scripts |
| Git | any recent | |
| Wrangler | installed on demand via `npx` (4.177.0 observed locally) | needed only for Worker work |

No `.env` file is required for local development. `wrangler` login is required only if you deploy the Worker.

---

## 2. Commands

### Everyday

```bash
npm ci                # clean install (preferred over npm install)
npm run dev           # Vite dev server
npm run typecheck     # tsc --noEmit — no output means success
npx vite build        # production build only (skips SEO/AI generation), ~2 min
npm run preview       # serve dist/ locally
```

### Full production build

```bash
npm run build
# = tsc -b && node scripts/build-seo.mjs && node scripts/build-ai.mjs && vite build
```

This writes:

- `public/robots.txt`, sitemaps, `public/seo/*.html` (53 tracked hub pages),
- `public/seo/pages/**` (18,847 **untracked** pages),
- `public/llms.txt`, `public/llms-full.txt`, `public/ai/*.json`,
- `dist/**` (untracked).

`npm run build` modifies tracked files under `public/` (robots + sitemaps). Run `git status` afterwards and revert unintended diffs.

### Verification and data checks

```bash
npm run check:mushaf                 # HEAD/GET every image URL in src/data/*-pages.json
npm run check:mushaf -- --id=hafs    # one edition
npm run check:mushaf -- --limit=50 --concurrency=4 --no-fail
```

Output goes to `reports/<id>-health.json` (gitignored). Exit code 1 means broken links were found — **but a network failure also produces exit 1**, so read the summary lines (`سليم` / `مكسور`) before concluding the data is bad.

### Importing / regenerating content (rare, network + Python heavy)

```bash
npm run import:mushaf -- --repo=owner/name      # extract image URLs from another repo
npm run import:pdfquran -- ...                  # 604 JPG → WebP, 3 Arabic editions
npm run import:translations -- --pdf-dir <dir> [--only <id>] [--workers 4]
npm run import:covers
npm run build:index -- --id=hafs                # fetch surah/juz index from Quran.com API v4
```

Not part of `npm run build`. `scripts/make-previews.py` and `scripts/make-icons.ps1` are also manual-only (no npm script).

### Worker

```bash
npx wrangler deploy --config wrangler.toml --dry-run   # validate without deploying
npx wrangler whoami                                     # confirm the logged-in account
```

There is **no** `npm run deploy` script (verified: `package.json` has none).

---

## 3. Repository layout (what to edit for what)

| I want to… | Edit |
| --- | --- |
| Change reader UI/behaviour | `src/App.tsx`, `src/components/*`, `src/styles.css` |
| Change edition metadata / add an edition | `src/data/mushafs.ts` + generated JSON files |
| Change the homepage | `worker/index.js` → `landingHtml` (L204–929), then `scripts/make-preview-html.mjs` |
| Change subdomain behaviour or SEO injection | `worker/index.js` |
| Change contact/messaging | `worker/telegram.js`, `src/contactApi.ts`, `src/components/ContactDialog.tsx` |
| Change SEO page output | `scripts/build-seo.mjs` |
| Change AI/LLM files | `scripts/build-ai.mjs` |
| Change routes / Worker config | `wrangler.toml` (and the `ROUTES` map in `worker/index.js`) |
| Change CI | `.github/workflows/*.yml` |

Generated, do not hand-edit: `public/seo/pages/**`, `public/sitemap-pages.xml`, `dist/**`, `reports/*`.

---

## 4. Conventions

- **Language:** product strings and existing docs are Arabic; contributor docs in this directory are English. Do not translate UI text.
- **Commits:** Conventional Commits — history uses `feat:`, `fix:`, `chore:`, `docs:`, `assets:`. Asset-only commits are named `assets(pdfquran): …`.
- **Branching:** development on `reader-preview`; `main` lags behind it (see `KNOWN_ISSUES.md` #7). Remote also has `gh-pages` (build output), `legacy-v1`, `assets-staging`.
- **Types:** `tsconfig.json` is `strict` with `noUnusedLocals` / `noUnusedParameters`; JSON imports are enabled (`resolveJsonModule`), so `src/data/*.json` is importable directly.
- **Vite:** `base: './'` — relative asset URLs, deliberate so the same build works under a subpath (GitHub Pages) (see `DECISIONS.md`).
- **No new dependencies** without an explicit request; runtime deps today are only `react` and `react-dom`.
- **No lint tool configured.** Match the surrounding style: no semicolons, single quotes, 2-space indent, JSDoc/header comments in Arabic.

---

## 5. Adding a new edition (end to end)

1. Produce page images and place them under `public/images/<new-id>/` (or obtain stable external URLs).
2. Generate `src/data/<new-id>-pages.json` (ordered URLs) and `<new-id>-index.json` (114 surahs, 30 juz) — use `scripts/import-translations.py` as the reference implementation.
3. Add the entry to `src/data/mushafs.ts` (registry, lazy loaders, cover, kind, accent).
4. Add a cover to `public/images/covers/<new-id>.webp` (180×260 WebP) and a preview to `public/images/previews/<new-id>.webp` (240×348).
5. Add the edition to `worker/index.js` (`EDITIONS` / `PDF_EDITIONS` / `TRANSLATIONS`) so the Worker can localise titles and expose it in `/health`.
6. Add `{ pattern = "<new-id>.qurancomplex.ly/*", zone_name = "qurancomplex.ly" }` to `wrangler.toml`.
7. Add the host to `mushafFromHost()` in `src/App.tsx` L25–51.
8. Run `npm run build`, `npm run typecheck`, `npx wrangler deploy --config wrangler.toml --dry-run`, and `npm run check:mushaf -- --id=<new-id>`.
9. Update the edition table in `README.md` and `PROJECT_CONTEXT.md`.

Skipping step 6 leaves a code mapping with no live route (the existing `duri.` bug). Skipping step 5 leaves a route that cannot be titled correctly.

---

## 6. Branches and CI in practice

| Branch | Purpose | Triggered workflows |
| --- | --- | --- |
| `reader-preview` | active development | `pages-preview.yml` (always), `deploy-worker.yml` (only when `worker/**` or `wrangler.toml` change) |
| `main` | default branch, currently behind | `deploy.yml` (Pages) and `deploy-worker.yml` |
| `gh-pages` | build output for GitHub Pages | published by `pages-preview.yml` |
| `legacy-v1` | archived v1 source | none |
| `assets-staging` | historical asset staging | none |

Details, secrets required, and manual fallbacks: `DEPLOYMENT.md`.

---

## 7. Troubleshooting

| Symptom | Likely cause | Check |
| --- | --- | --- |
| `tsc` errors after touching data | `resolveJsonModule` or missing file | `src/data/` file names must match `mushafs.ts` imports |
| Build writes thousands of files, feels slow | normal — 18,847 SEO pages | `git status` to confirm nothing unintended is tracked |
| `check:mushaf` exits 1 with "fetch failed" | network / hotlink blocking | look at `مكسور` count vs `سليم`; retry later |
| Subdomain shows the wrong edition | one of the three host maps out of sync | `ROUTES`, `wrangler.toml`, `mushafFromHost()` |
| Change to the homepage not visible | `landingHtml` requires a Worker deploy | `DEPLOYMENT.md` |
| Worker dry-run fails with a syntax error | `worker/index.js` is invalid JS | `npx wrangler deploy --config wrangler.toml --dry-run` prints the offending line |
