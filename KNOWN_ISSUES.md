# Known Issues

**Documentation updated:** 2026-12-25
Every entry states **what is known** and **what is not**. Where a cause could not be verified it says so explicitly — do not invent one.

---

## Summary

| # | Severity | Issue | Status |
| --- | --- | --- | --- |
| 1 | Critical | Automated Worker deploy (`deploy-worker.yml`) fails on every run | Open — cause of failure not verified |
| 2 | Critical | Cloudflare Pages deploy (`deploy.yml`) has been failing since 2026-11-21 | Open — cause not verified |
| 3 | High | Live Worker is older than the repository (deployed manually) | Open |
| 4 | Medium | `duri.qurancomplex.ly` is mapped in code but has no route | Open |
| 5 | Medium | `origin/main` is 9 commits behind `reader-preview` (default branch) | Open |
| 6 | Medium | `README.md` documents a feature that does not exist | Open |
| 7 | Low | `README.md` edition table lists the wrong host for `douri` | Open |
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

## 3. High — Live Worker is older than the repository

**Observed:**
- The Cloudflare dashboard reported the `aether` deployment as `Dec 22, 2026, 20:44:51 UTC`.
- The repository has commits after that date (`1eb1327c` and later, including `a7a3b833` and `41d43871`).
- Verified on 2026-12-25: the live landing page at `https://www.qurancomplex.ly/` did **not** contain the `archive.qurancomplex.ly/mushaf-pdf/` links added by commit `978cd3b0` (2026-12-22 21:18 UTC).

**Conclusion:** the live Worker is a **manual** deployment predating those commits, while automated deployment is broken (#1).

**Impact:** changes to `worker/index.js` (landing page, routing, SEO injection) are not live until someone deploys manually.

**Fix:** repair #1, then deploy once from a trusted checkout: `npx wrangler deploy --config wrangler.toml` (requires explicit authorization — see `AGENTS.md` rule 3).

---

## 4. Medium — `duri.qurancomplex.ly` is mapped but not routed

**Observed:**
- `worker/index.js` L174: `ROUTES['duri.qurancomplex.ly'] = 'douri'`
- `wrangler.toml` has `douri.qurancomplex.ly/*` (L17) but **no** `duri.*` pattern
- Live check 2026-12-25: `https://duri.qurancomplex.ly/` → HTTP 404, body `Site not found · GitHub Pages` (no `X-QC-Router` header)
- `/health` still lists `duri.qurancomplex.ly` in its `routes` array, which is misleading

**Impact:** low (nobody is published on that host) but the diagnostics lie, and a user typing `duri.` gets a 404.

**Fix options:** either add the pattern to `wrangler.toml` (only if `duri.` should really work) or delete line 174 so the code matches the config. Also fix `README.md` (see #7).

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

## 7. Low — Wrong host in the `README.md` edition table

**Observed:** `README.md` L35 lists `duri.qurancomplex.ly` for the `douri` edition, while `wrangler.toml` L17 routes `douri.qurancomplex.ly`. The live, working host is `douri.`.

**Fix:** correct the table cell to `douri.qurancomplex.ly` (and resolve #4).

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

**Observed:** `https://gamingmonster2.github.io/hafs/` returns `301 → http://ly.id.ly/hafs/` (HTTP, not HTTPS). The Worker fetches `READER_BASE` from this origin.

**Impact:** the reader's content source depends on a redirect to a third-party hostname over an unencrypted connection; availability and integrity of every subdomain depend on it.

**Fix options (owner decision):** point `READER_BASE` at a stable HTTPS origin (a working Cloudflare Pages project, or fix the `gh-pages` custom-domain configuration), or remove the `ly.id.ly` redirect.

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
