# Known Issues

**Documentation updated:** 2026-12-28
Every entry states **what is known** and **what is not**. Where a cause could not be verified it says so explicitly — do not invent one.

---

## Summary

| # | Severity | Issue | Status |
| --- | --- | --- | --- |
| 1 | Critical | Automated Worker deploy (`deploy-worker.yml`) fails on every run | Open — cause of failure not verified |
| 2 | Critical | Cloudflare Pages deploy (`deploy.yml`) has been failing since 2026-11-21 | Open — cause not verified |
| 3 | High | Live Worker is deployed manually (automated deploy broken); 6.2 sitemap changes pending deploy | Open |
| 4 | Medium | `duri.qurancomplex.ly` is mapped in code but has no route | Resolved 2026-12-28 (mapping removed) |
| 5 | Medium | `origin/main` is 9 commits behind `reader-preview` (default branch) | Open |
| 6 | Medium | `README.md` documents a feature that does not exist | Open |
| 7 | Low | `README.md` edition table lists the wrong host for `douri` | Resolved 2026-12-28 |
| 8 | Medium | No automated tests and no linter | Open |
| 9 | Medium | `npm run check:mushaf` fails for all `warsh` URLs | Open — may be transient/external |
| 10 | Medium | Reader origin redirects to plain HTTP | Open |
| 11 | Low | Helper scripts not wired to any npm script | Open |
| 12 | Low | `CONTACT.md` is an unfilled template | Open |
| 13 | Unknown | Telegram contact secrets may not be configured | Not verifiable from the repository |

---

## 1. Critical — Automated Worker deploy fails on every run

**Observed:** workflow `Deploy Cloudflare Worker (front door)` (`.github/workflows/deploy-worker.yml`) concluded `failure` on all six recorded runs:

| Run | Date (UTC) | Commit | Step that failed |
| --- | --- | --- | --- |
| 51810165735 | 2026-12-25 15:52 | `41d43871` | `Deploy Worker` (15 s) |
| 51671206774 | 2026-12-24 21:36 | `a7a3b833` | `Deploy Worker` |
| 51163057710 | 2026-12-22 20:33 | `1eb1327c` | `Deploy Worker` |
| 50901482422 | 2026-12-21 21:18 | `1c7bfeed` | `Deploy Worker` |
| 47550255260 | 2026-12-05 17:51 | `76c8643d` | `Deploy Worker` |
| 44620714552 | 2026-11-19 21:37 | `277eb82e` | `Deploy Worker` |

**Known:** the 2026-12-24 failure was caused by a genuine syntax error in `worker/index.js` (`Syntax error "|"`, reproduced locally with `npx wrangler deploy --dry-run` and fixed in `41d43871` on 2026-12-25). After that fix, `wrangler deploy --config wrangler.toml --dry-run` succeeds locally — **yet the 2026-12-25 run still failed at the same step**.

**Unknown:** the exact error message. Job logs are only visible to repository administrators (`GET …/actions/jobs/<id>/logs` returns 403 without admin rights), and no `gh` CLI is available in this environment.

**Most likely but UNVERIFIED:** the `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repository secrets are missing, expired, or lack the `Edit Cloudflare Workers` + `Edit Cloudflare Workers Routes` permissions. Alternative possibilities include a failure inside `wrangler-action@v3` itself. **Do not treat any of these as confirmed.**

**Impact:** every push to `reader-preview`/`main` that touches `worker/**` or `wrangler.toml` silently leaves production unchanged.

**Suggested fix (requires repository admin):**
1. Open the failing run in the GitHub UI → `Deploy Worker` step → read the error.
2. If it is an auth error, regenerate a Cloudflare API token with Workers edit permissions and update the `CLOUDFLARE_API_TOKEN` secret; confirm `CLOUDFLARE_ACCOUNT_ID` equals `a9509f6a5546f386be2fd780ba517efb` (the account shown by `npx wrangler whoami` in this environment — **verify this yourself before using it**).
3. Re-run the workflow with `workflow_dispatch` and confirm it reaches `success`.

---

## 2. Critical — Cloudflare Pages deploy fails

**Observed:** `Build & Deploy to Cloudflare Pages` (`deploy.yml`) has two recorded runs, both `failure`:

| Date (UTC) | Commit |
| --- | --- |
| 2026-11-27 19:26 | `2d8c46ff` |
| 2026-11-21 20:26 | `bb9879a3` |

**Unknown:** cause (same log-access limitation as #1). Likely the same secret problem.

**Impact:** the Cloudflare Pages project (`vars.CF_PAGES_PROJECT`, fallback `qurancomplex-preview`) is not being updated. The production main site is served by the **Worker's embedded landing page**, not by Pages, so the visible site is unaffected — but any plan to move `READER_BASE` to Pages (see `DECISIONS.md` D3) is blocked until this works.

---

## 3. High — Live Worker is deployed manually (automated deploy broken)

**Observed:**
- On 2026-12-25 a manual `npx wrangler deploy --config wrangler.toml` succeeded (Version ID `79232247-96d2-4ba5-83be-f9aeb037777f`) and brought the live Worker up to date with `worker/index.js` at that time (`6.1-glass-previews`).
- Automated deployment (#1) is still broken, so any later change to `worker/index.js` or `wrangler.toml` requires another manual deploy.
- As of 2026-12-28 the repository contains the un-deployed `6.2-per-host-sitemaps` changes (per-host sitemaps and robots, real 404, IndexNow key file, canonical fixes). They are verified locally but **not yet live**.

**Impact:** sitemap/SEO routing changes are not live until both (a) `pages-preview.yml` publishes the new `/sitemaps/*.xml` files to `gh-pages` and (b) the Worker is deployed manually.

**Fix:** repair #1, then deploy once from a trusted checkout: `npx wrangler deploy --config wrangler.toml` (requires explicit authorization — see `AGENTS.md` rule 3).

---

## 4. Resolved — `duri.qurancomplex.ly` was mapped but not routed

**Observed (2026-12-25):** `worker/index.js` mapped `duri.qurancomplex.ly → douri`, while `wrangler.toml` only routes `douri.qurancomplex.ly/*`; `https://duri.qurancomplex.ly/` returned 404 and `/health` listed the phantom host.

**Resolution (2026-12-28):** the phantom mapping was removed from `worker/index.js`; `ROUTES` now matches the 21 `wrangler.toml` subdomain patterns exactly. `README.md` #7 and `src/App.tsx`/`src/seo.ts`/`scripts/build-seo.mjs` were corrected to `douri`. Legacy `/riwayah/duri` and `/riwayah-duri` on `www` now 301 to `/riwayah/douri`, and no generated sitemap contains `duri.qurancomplex.ly`.

---

## 5. Medium — `origin/main` lags behind the development branch

**Observed (2026-12-25):** `origin/main` = `2d8c46ff` (2026-11-27); `origin/reader-preview` = `41d43871`; `origin/main..HEAD` = 9 commits, `HEAD..origin/main` = 0. The remote default branch is `main`.

**Impact:**
- `deploy.yml` triggers on `main` only, so it builds/deploys **old** code (and is failing anyway, #2).
- A contributor or agent that checks out the default branch sees a 9-commit-old project.

**Fix:** merge `reader-preview` into `main` (or fast-forward it) once, then decide which branch is canonical. This is a **decision for the maintainer**, not something an agent should do unilaterally.

---

## 6. Medium — `README.md` documents a feature that does not exist

**Observed:** `README.md` L197–198 describes a "page-text trial" using `TEXT_TRIAL_EDITIONS` in `scripts/build-seo.mjs`, `src/data/transcripts/<id>.json`, and a `PageTextDialog` component. **None of these exist** (verified by repository-wide search: no matches, no `src/data/transcripts/` directory).

**Impact:** misleading for humans and for AI agents, which may try to wire up a non-existent module.

**Fix:** delete that section from `README.md`, or restore the feature. Not changed in the documentation pass to avoid mixing a content decision with a docs commit.

---

## 7. Resolved — Wrong host in the `README.md` edition table

**Observed:** `README.md` L35 listed `duri.qurancomplex.ly` for the `douri` edition, while `wrangler.toml` routes `douri.qurancomplex.ly`.

**Resolution (2026-12-28):** corrected to `douri.qurancomplex.ly` together with #4.

---

## 8. Medium — No tests, no linter

**Observed:** no `*.test.*` / `*.spec.*` files, no test framework in `package.json`, no `test` or `lint` script, no ESLint/Prettier config anywhere.

**Impact:** regressions are caught only by `npm run typecheck`, the production build, and manual checks. `AGENTS.md` §4 defines the minimum verification expected in the meantime.

**Fix candidates (not started):** add Vitest for pure helpers (`src/seo.ts`, `src/zoom.ts`, `parsePagePath`, `localizeReaderHtml`) — these are testable without a DOM or network. Treat as a feature request, not a quick fix.

---

## 9. Medium — `check:mushaf` fails for all `warsh` pages

**Observed:** run on 2026-12-25. Summary for `warsh`: `سليم: 0 | مكسور: 640`, every failure `fetch failed` against `blogger.googleusercontent.com/.../warsh39-*.jpg`. Exit code 1. Other editions reported `مكسور: 0`.

**Unknown:** whether this is a real link rot, Blogger rate-limiting/hotlink protection, or a local network/proxy problem. A single run is not proof — the same script previously reported 0 broken links for other editions from this machine.

**Impact:** the `warsh` edition may be unusable for readers, or the check may be a false alarm.

**Suggested verification:** re-run `npm run check:mushaf -- --id=warsh --concurrency=2` later, and open `https://warsh.qurancomplex.ly/?mushaf=warsh&page=1` in a browser to see whether the page image actually loads. Only then decide whether the URLs need re-importing (`scripts/import-from-repo.mjs`).

---

## 10. Medium — Reader origin redirects to plain HTTP

**Observed (2026-12-25/28):**
- `https://gamingmonster2.github.io/hafs/` returns `301 → http://ly.id.ly/hafs/` (HTTP, not HTTPS). The Worker fetches `READER_BASE` from this origin and follows the redirect automatically, so the live reader works.
- `https://ly.id.ly/hafs/...` also returns `200` directly over HTTPS; `origin/gh-pages` in **this** repository has no `CNAME` file.
- `ly.id.ly` appears to be a custom domain configured in the GitHub Pages settings of the external repository `Gamingmonster2/hafs` (**not verifiable from this repository's files**, since that repo's settings are outside this checkout).

**Impact:** the reader's content source depends on a redirect to a third-party hostname that currently responds over plain HTTP; availability and integrity of every subdomain depend on it.

**Fix options (owner decision):** point `READER_BASE` at a stable HTTPS origin (a working Cloudflare Pages project, or fix the `gh-pages` custom-domain configuration), or remove the `ly.id.ly` redirect. Do not change `READER_BASE` blindly — verify the new origin serves the full `dist/` tree first.

---

## 11. Low — Helper scripts not wired up

**Observed:** no npm script and no workflow invokes `scripts/make-preview-html.mjs`, `scripts/make-previews.py`, or `scripts/make-icons.ps1`. `preview.html` is therefore only regenerated manually and can drift from `worker/index.js`.

**Fix:** add npm scripts (`preview:html`, `make:previews`, `make:icons`) so the commands are discoverable — or document them in `DEVELOPMENT.md` (done).

---

## 12. Low — `CONTACT.md` is an unfilled template

**Observed:** `CONTACT.md` explicitly says it is a template; email, successor, mirror and DOI fields are placeholders. Same for the commented-out DOI in `CITATION.cff`.

**Impact:** the handover document cannot be used in an emergency.

**Fix:** maintainer fills it in (see also `ARCHIVING.md`, whose mirrors are all still marked pending).

---

## 13. Unknown — Telegram secrets may be missing

**Observed:** `TELEGRAM-CONTACT.md` states that sending is disabled (HTTP 503) until `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are added as Cloudflare secrets for worker `aether`.

**Not verifiable from the repository:** whether those secrets are set (Cloudflare secrets are write-only by design). Test by POSTing to `/api/feedback` on a routed subdomain: `503` means missing, `200 {ok:true}` means configured.

---

## Resolved

| Date | Issue | Resolution |
| --- | --- | --- |
| 2026-12-25 | `worker/index.js` contained literal escape text (`\|\| \x27hafs\x27`) and a UTF-8 BOM, failing every Worker build with `Syntax error "\|"` | Fixed in `41d43871`; verified locally with `npx wrangler deploy --config wrangler.toml --dry-run` (build succeeds) |
| 2026-12-28 | Mixed-host `sitemap-mushafs.xml` / `sitemap-pages.xml` listed URLs on foreign hosts and `?mushaf=` query strings, 749 dead `duri.qurancomplex.ly` URLs, and cross-host canonicals | Replaced with strictly single-host sitemaps (`/sitemap.xml` + `/robots.txt` per host, `/sitemaps/main.xml` and `/sitemaps/<id>.xml`), canonical `www` for the landing page and `/page/<n>` for editions, retired the two mixed sitemaps; verified locally (56/56 Worker checks + full sitemap audit). **Pending push + manual Worker deploy to go live.** |
| 2026-12-28 | `www/qurancomplex.ly/juz-29` and `/juz-30` returned 404; bogus `www` paths returned `landingHtml` with HTTP 200 (soft-404) | `/juz-29` → `/juz-tabarak` and `/juz-30` → `/juz-amma` 301 redirects, landing links corrected, and genuine Arabic 404 for unknown `www` paths. **Pending manual Worker deploy.** |
