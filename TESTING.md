# Testing

**Documentation updated:** 2026-12-25

---

## 1. Honest status

| Kind | Present? | Evidence |
| --- | --- | --- |
| Unit tests | **No** | no `*.test.*` / `*.spec.*` files anywhere |
| Test framework | **No** | no vitest/jest/playwright dependency or config |
| `npm test` script | **No** | `package.json` L8–21 has no `test` entry |
| Linter / formatter | **No** | no ESLint/Prettier config |
| Type checking | **Yes** | `npm run typecheck` (`tsc --noEmit`) |
| Production build | **Yes** | `npm run build` / `npx vite build` |
| Data/link validation | **Yes** | `npm run check:mushaf` |
| CI gates | **Partial** | `deploy.yml` and `pages-preview.yml` run typecheck + build; `deploy-worker.yml` runs neither |
| E2E / browser tests | **No** | — |

**Do not claim "tests pass" for this repository.** The correct statement is which of the checks below were run and what they reported.

---

## 2. Checks that exist

### 2.1 `npm run typecheck`

Fastest correctness signal for `src/**`. Exit code 0 and no output = success.
Verified passing on 2026-12-25.

### 2.2 `npm run build` (full) / `npx vite build`

Full build = `tsc -b` → `scripts/build-seo.mjs` → `scripts/build-ai.mjs` → `vite build`.

Verified on 2026-12-25:
- `npx vite build` succeeded in ~1m55s; main bundle `assets/index-*.js` 275.56 kB (85.68 kB gzip).
- The full `npm run build` path also runs in CI (`pages-preview.yml`, last success 2026-12-24).

Caveat: the full build **rewrites tracked files** under `public/` (`robots.txt`, sitemaps). Run `git status` afterwards and revert unintended diffs.

### 2.3 `npm run check:mushaf`

Validates every image URL in `src/data/*-pages.json` (HEAD, falling back to ranged GET; local `/images/…` paths are checked on disk). Writes `reports/<id>-health.json` (gitignored) and exits 1 if anything is broken.

Flags: `--id=<edition>`, `--limit=<n>`, `--concurrency=<n>`, `--slow=<ms>`, `--no-fail`.

**Exit code 1 is ambiguous:** real link rot and transient network failures both produce it. Read the `سليم` (ok) / `مكسور` (broken) counts before concluding. Observed 2026-12-25: all 640 `warsh` URLs failed with `fetch failed` while other editions reported 0 broken — see `KNOWN_ISSUES.md` #9.

### 2.4 Worker validation

```bash
npx wrangler deploy --config wrangler.toml --dry-run
```

Must print `Total Upload: …` and exit 0. This catches JavaScript syntax errors before a deploy — it is what exposed the corrupted line fixed in `41d43871`.

---

## 3. Minimum verification matrix (required by `AGENTS.md` §4)

| Change touches | Run |
| --- | --- |
| `src/**` | `npm run typecheck` **and** `npx vite build` |
| `worker/**`, `wrangler.toml` | `npx wrangler deploy --config wrangler.toml --dry-run` |
| `src/data/*-pages.json`, `scripts/import-*` | `npm run check:mushaf -- --id=<edition>` |
| `scripts/build-seo.mjs`, `build-ai.mjs` | `node scripts/build-seo.mjs` (or `npm run build`), then `git status` |
| Any user-visible behaviour | open the page in a browser and confirm it renders |
| Routing / edition mapping | `DEPLOYMENT.md` §6 verification checklist |

Always report which checks you ran and which you could not run.

---

## 4. Manual browser checks

The reader renders client-side, so HTTP 200 does not prove the page works.

1. Open `https://hafs.qurancomplex.ly/` — expect the Hafs title, the first page image, and no console errors.
2. Confirm the edition dropdown shows the current edition selected.
3. Navigate pages with the arrows, the page input, and a deep link `?mushaf=hafs&page=5`.
4. Rotate to landscape / resize — the page must stay fitted.
5. Check the console for errors and the network tab for failed image requests.
6. Repeat on `https://www.qurancomplex.ly/` for the landing page (cards, covers, juz index).

For a local equivalent: `npm run dev` (note: no Worker, so subdomain routing and server-side meta are not simulated) or `npm run preview` for the built `dist/`.

---

## 5. What a test suite would look like (not implemented)

If tests are ever added, the highest-value, lowest-effort targets are pure functions that need no DOM or network:

| Target | File | Why |
| --- | --- | --- |
| `parsePagePath`, `imageForRequestedPage` | `worker/index.js` L939, L951 | URL parsing edge cases |
| `localizeReaderHtml`, `applyPageMeta` | `worker/index.js` L181, L1040 | HTML/meta rewriting |
| `ROUTES` ↔ `wrangler.toml` consistency | config test | would have caught `KNOWN_ISSUES.md` #4 |
| rate limiter `rateAllowed` | `worker/telegram.js` L56 | time-window logic with a fake clock |
| `src/zoom.ts`, `src/seo.ts` | frontend helpers | deterministic maths/strings |

Suggested stack: Vitest (works with the existing Vite/ESM setup). Adding it is a feature request requiring explicit approval — see `AGENTS.md` rule 4 (avoid unnecessary dependencies).

---

## 6. CI as a test gate

| Workflow | Runs typecheck? | Runs build? | Currently |
| --- | --- | --- | --- |
| `pages-preview.yml` | yes | yes | ✅ passing |
| `deploy.yml` | yes | yes | ❌ failing (`KNOWN_ISSUES.md` #2) |
| `deploy-worker.yml` | **no** | **no** | ❌ failing (`KNOWN_ISSUES.md` #1) |

A useful, low-risk improvement: make `deploy-worker.yml` run `typecheck` and a wrangler dry-run before deploying, so a broken worker file fails fast and visibly instead of at the deploy step.
