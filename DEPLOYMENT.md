# Deployment

**Documentation updated:** 2026-12-28
**Read `KNOWN_ISSUES.md` #1–#3 first: automated deployment to Cloudflare is currently broken.**

---

## 1. What runs where

| Artifact | Purpose | How it reaches production |
| --- | --- | --- |
| Cloudflare Worker **`aether`** | Front door: landing page for `www.`, routing + meta injection for 21 edition subdomains, `/api/*`, `/health` | GitHub Actions `deploy-worker.yml` (**failing**) or manual `wrangler deploy` |
| Reader static build (`dist/`) | The SPA + SEO + AI files | GitHub Pages via `pages-preview.yml` (**working**), published to `gh-pages` |
| Cloudflare Pages project | Intended second host for the static build | `deploy.yml` (**failing**) |
| Zone `qurancomplex.ly` | DNS, apex → `www` 301, TLS | Managed in the Cloudflare dashboard (not in this repository) |

Verified live on 2026-12-25: `https://www.qurancomplex.ly/` serves the landing page; the 21 edition subdomains return 200 with the correct edition (22 route patterns in total); `archive.`, `mp3.`, `audio.qurancomplex.ly` are not intercepted.

---

## 2. GitHub Actions workflows

### 2.1 `pages-preview.yml` — "Build & publish GitHub Pages preview"

| | |
| --- | --- |
| Triggers | push to `reader-preview`, `workflow_dispatch` |
| Steps | checkout → Node 22 → `npm ci` → `npm run typecheck` → `npm run build` → `peaceiris/actions-gh-pages@v4` publishing `./dist` to `gh-pages` |
| Secrets | none beyond `GITHUB_TOKEN` (auto) |
| Last observed state | ✅ success (2026-12-24, commit `a7a3b833`) |

This is the **only working deployment pipeline** and it is also what feeds `READER_BASE`.

### 2.2 `deploy-worker.yml` — "Deploy Cloudflare Worker (front door)"

| | |
| --- | --- |
| Triggers | push to `reader-preview` or `main` **when** `worker/**`, `wrangler.toml`, or the workflow file changes; `workflow_dispatch` |
| Steps | checkout → `cloudflare/wrangler-action@v3` running `deploy --config wrangler.toml` (+ `--var READER_BASE:<url>` only if the repository variable `READER_BASE` is set) |
| Secrets | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| Variables | `READER_BASE` (optional) |
| Last observed state | ❌ failure — `CLOUDFLARE_API_TOKEN` missing/empty in Actions (verified 2026-12-29 in run `52363115066` logs), see `KNOWN_ISSUES.md` #1 |

Note: this workflow performs **no** typecheck and **no** build before deploying; it uploads `worker/index.js` directly.

### 2.3 `deploy.yml` — "Build & Deploy to Cloudflare Pages"

| | |
| --- | --- |
| Triggers | push to `main`, `preview/**`, `dev`; PRs targeting `main` |
| Steps | checkout → Node 22 → `npm ci` → typecheck → build → `wrangler pages deploy dist --project-name=${{ vars.CF_PAGES_PROJECT \|\| 'qurancomplex-preview' }} --branch=${{ github.ref_name }}` |
| Secrets | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| Variables | `CF_PAGES_PROJECT` (optional) |
| Last observed state | ❌ failure — see `KNOWN_ISSUES.md` #2 |

**Branch mismatch to remember:** this workflow only runs on `main`/`preview/**`/`dev`, while active development is on `reader-preview`. Even if fixed, it would deploy the current `main` (9 commits behind).

---

## 3. Required GitHub configuration

Values are listed by **name only**. Actual values live in GitHub → Settings → Secrets and variables; never commit them.

| Name | Kind | Used by | Purpose |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | `deploy-worker.yml`, `deploy.yml` | Wrangler authentication; must be able to edit Workers and Workers routes (and Pages for `deploy.yml`) |
| `CLOUDFLARE_ACCOUNT_ID` | secret | both | Cloudflare account ID |
| `READER_BASE` | variable (optional) | `deploy-worker.yml` | Overrides the Worker's reader origin at deploy time |
| `CF_PAGES_PROJECT` | variable (optional) | `deploy.yml` | Cloudflare Pages project name; falls back to `qurancomplex-preview` |
| `GITHUB_TOKEN` | automatic | all | Provided by Actions |

**Unverified:** whether these secrets currently exist and are valid — that is the leading hypothesis for issues #1 and #2 but has not been confirmed.

---

## 4. Worker configuration (`wrangler.toml`)

```toml
name = "aether"
main = "worker/index.js"
compatibility_date = "2026-11-18"
[vars]   READER_BASE = "https://gamingmonster2.github.io/hafs/"
[observability] enabled = true
routes = [ 22 explicit patterns, all zone_name = "qurancomplex.ly" ]
```

Rules that must not be violated:

- **Never** replace the explicit list with `*.qurancomplex.ly/*` — it would swallow `archive.`, `mp3.`, `audio.qurancomplex.ly` (see `DECISIONS.md` D1).
- The apex `qurancomplex.ly` has no route here by design; a zone-level rule 301s it to `www`.
- Every route pattern must have a matching entry in `ROUTES` in `worker/index.js`, and vice versa (see `DECISIONS.md` D2).

---

## 5. Deploying the Worker manually (fallback)

Only with explicit authorization (`AGENTS.md` rule 3).

```bash
npx wrangler whoami                                  # confirm the account
npx wrangler deploy --config wrangler.toml --dry-run # validate: must print "Total Upload"
npx wrangler deploy --config wrangler.toml           # real deploy
curl -s https://hafs.qurancomplex.ly/health          # verify
```

Local Wrangler in this environment was authenticated (OAuth, `workers_routes` + `workers_scripts` write) for account `a9509f6a5546f386be2fd780ba517efb`. **Confirm this matches the production account before deploying.**

**Order matters for sitemap changes (6.2+):** `pages-preview.yml` must publish the new `dist/sitemaps/*.xml` files to `gh-pages` (which feeds `READER_BASE`) **before** the Worker is deployed, otherwise `/sitemap.xml` on subdomains would return upstream 404. Wait for that Actions run to succeed, then deploy the Worker.

---

## 6. Post-deploy verification checklist

```bash
# 1. Which version is live?
curl -s https://hafs.qurancomplex.ly/health
#    expect: ok=true, router=6.2-per-host-sitemaps, routes length 21

# 1b. Per-host sitemaps and robots (each file must contain only its own host)
curl -s https://www.qurancomplex.ly/robots.txt
curl -s https://www.qurancomplex.ly/sitemap.xml
curl -s https://hafs.qurancomplex.ly/sitemap.xml
curl -s https://douri.qurancomplex.ly/sitemap.xml

# 2. Did the response come from the Worker?
curl -sI https://hafs.qurancomplex.ly/ | grep -i x-qc-router

# 3. Edition correctness (title must match the host)
curl -sL https://hafs.qurancomplex.ly/   | grep -o '<title>[^<]*</title>'
curl -sL https://anko.qurancomplex.ly/   | grep -o '<title>[^<]*</title>'
curl -sL https://www.qurancomplex.ly/    | grep -o '<title>[^<]*</title>'

# 4. Non-interception of other projects (must NOT carry x-qc-router)
for h in archive mp3 audio; do
  echo -n "$h: "; curl -sI https://$h.qurancomplex.ly/ | grep -i x-qc-router || echo "not routed (correct)"
done

# 5. UI: open https://hafs.qurancomplex.ly/ in a browser, confirm the page image renders
```

A UI check is mandatory for anything visual: the Worker serves server-side HTML but the page content is rendered by JavaScript.

---

## 7. Rollback

1. Identify the last good deployment in the Cloudflare dashboard (Workers → `aether` → Versions) or in GitHub Actions.
2. Re-check-out the good commit and deploy it (`wrangler deploy`), **or** use the dashboard's version rollback if available.
3. Re-run the verification checklist.
4. Fix forward in a branch; never force-push the deployment branch.

Because the landing page is embedded in the Worker bundle, a bad Worker deploy changes the homepage immediately for all subdomains — keep the previous version ID handy.

---

## 8. Static-site deployment (reader build)

```bash
npm ci
npm run typecheck
npm run build          # regenerates public/ SEO + AI files and dist/
git status             # confirm no unintended tracked changes under public/
```

- **GitHub Pages:** automatic on push to `reader-preview` (`pages-preview.yml` → `gh-pages`).
- **Cloudflare Pages (manual fallback):**
  ```bash
  npx wrangler pages deploy dist --project-name=<project> --branch=<branch>
  ```
  Requires a valid `CLOUDFLARE_API_TOKEN` with Pages permissions.
- **Local preview of the built site:** `npm run preview`.
- **Local preview of the landing page:** open `preview.html` (regenerate with `node scripts/make-preview-html.mjs`).
- **Re-submit sitemaps to IndexNow engines** (Bing, Naver, Seznam, Yandex; not Google) after the new sitemaps and `/<INDEXNOW_KEY>.txt` are live on all 22 hosts:
  ```bash
  npm run indexnow -- --dry-run                    # inspect URLs without sending
  npm run indexnow -- --host=www.qurancomplex.ly   # test one host
  npm run indexnow                                 # all 22 hosts
  ```
  Google and Bing Webmaster Tools sitemap submission still requires the owner's verified accounts.

  **First-run key verification delay (observed 2026-12-29):** on the first run for these hosts `www` returned `HTTP 202` and the 21 subdomains returned `HTTP 403` with `SiteVerificationNotCompleted` even though `/<key>.txt` was already live (200) on every host. IndexNow needed ~3 minutes to crawl and verify the key files asynchronously. Re-running `npm run indexnow` after ~3 minutes returned **HTTP 200 on all 22 hosts**. If you see `SiteVerificationNotCompleted`, wait a few minutes and retry — do not unpublish Pages or move `CNAME` files.


---

## 9. Environment-specific notes

| Environment | URL | Notes |
| --- | --- | --- |
| Production | `https://www.qurancomplex.ly/` + 21 edition subdomains | Worker front door |
| Reader origin | `https://gamingmonster2.github.io/hafs/` | Serves 200 directly over HTTPS with no redirect (verified 2026-12-29). `ly.id.ly` now belongs to separate repo `Gamingmonster2/pearl`, not `hafs`. |
| Worker direct | `aether.safealigoog.workers.dev` | **Verified 2026-12-25: returns HTTP 404 (17-byte plain-text body) for both `/` and `/health`.** `workers_dev` is not enabled in `wrangler.toml`, so diagnostics must go through a routed subdomain (`https://hafs.qurancomplex.ly/health`). |
| Local | `npm run dev` | No Worker; subdomain routing and server-side meta are not simulated |
