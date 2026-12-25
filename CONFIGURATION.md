# Configuration Reference

**Documentation updated:** 2026-12-25
All values below are read from repository files or from commands actually run. Nothing here is guessed. **No secret values are listed** — only variable names and where they live.

---

## 1. Where configuration lives

| Layer | File / place | Tracked in Git? |
| --- | --- | --- |
| Worker name, routes, reader origin | `wrangler.toml` | yes |
| Worker secrets (Telegram) | Cloudflare dashboard / `wrangler secret put` | **no** — remote only |
| Local Worker secrets for dev | `.dev.vars` | **no** (`.gitignore` L5) |
| Local Worker secret template | `.dev.vars.example` | yes (placeholders only) |
| CI secrets and variables | GitHub → Settings → Secrets and variables → Actions | no |
| Build config | `vite.config.ts`, `tsconfig.json` | yes |
| Browser-side preferences | `localStorage` | n/a (per visitor) |
| Zone-level DNS / apex redirect | Cloudflare dashboard | no — outside this repository |

There is **no** `.env`, `.env.local`, or `process.env` usage in the frontend build.

---

## 2. `wrangler.toml`

```toml
name               = "aether"                 # Worker name in the Cloudflare account
main               = "worker/index.js"
compatibility_date = "2026-11-18"

routes = [ # 22 explicit patterns, zone_name = "qurancomplex.ly"
  { pattern = "www.qurancomplex.ly/*", ... },
  # 6 riwayat:  hafs, qaloon, warsh, shubah, susi, douri
  # 3 pdf:      standard1, standard2, big
  # 12 translations: anko … vietnami
]

[vars]
READER_BASE = "https://gamingmonster2.github.io/hafs/"

[observability]
enabled = true
```

| Key | Effect | Notes |
| --- | --- | --- |
| `routes` | Decides which hostnames reach the Worker | Explicit only — never use a wildcard (`DECISIONS.md` D1) |
| `vars.READER_BASE` | Upstream origin proxied for reader files | Overridable at deploy time by the `READER_BASE` GitHub variable |
| `observability.enabled` | Enables Workers Logs | Dashboard showed "Observability Workers Logs Enabled" |
| *(absent)* `workers_dev` | — | Explains why `aether.safealigoog.workers.dev` returns 404 |
| *(absent)* secrets | Telegram token/chat | Must be added separately (§4) |

---

## 3. Worker runtime variables (`env.*`)

Read in `worker/index.js` and `worker/telegram.js` from the Cloudflare `env` object:

| Name | Required | Used by | Purpose | If missing |
| --- | --- | --- | --- | --- |
| `READER_BASE` | no (has default) | `index.js` L963, L1015, L1097, L1135, L1159 | Reader origin to proxy | Falls back to `DEFAULT_READER_BASE` = `https://gamingmonster2.github.io/hafs/` (L9) |
| `SITE_NAME` | no | `telegram.js` L51–54 | Label prepended to outgoing messages | Falls back to the request hostname without `www.` |

### Telegram variables (secrets)

| Name | Required | Used by | Purpose |
| --- | --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | yes for sending | `telegram.js` L110 | Bot token for `api.telegram.org` |
| `TELEGRAM_CHAT_ID` | yes for sending | `telegram.js` L111–112 | One or more chat IDs, comma-separated |
| `TELEGRAM_FEEDBACK_THREAD_ID` | no | `telegram.js` L27–31 | Topic for feedback messages (supergroups only) |
| `TELEGRAM_MESSAGE_THREAD_ID` | no | same | Topic for messages |
| `TELEGRAM_COMMENT_THREAD_ID` | no | same | Topic for comments |
| `TELEGRAM_THREAD_ID` | no | `telegram.js` L116 | Fallback topic when the per-kind one is unset — **not present in `.dev.vars.example`** |

If `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` is missing, `/api/*` responds `503` (`telegram.js` L207–209).

**Topic constraint (code-enforced, `telegram.js` L126):** a thread ID is only sent when `chat_id` matches `-100\d+` (a supergroup) and the thread ID is numeric.

---

## 4. Local Worker development (`.dev.vars`)

Template: `.dev.vars.example` (tracked, placeholders only). Copy to `.dev.vars` (gitignored) — **never commit the copy**.

```bash
cp .dev.vars.example .dev.vars     # then fill real values locally
npx wrangler dev                   # local Worker with those vars
```

Production secrets are set on the Worker, not in the repository:

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
```

---

## 5. GitHub Actions secrets and variables

| Name | Type | Consumed by | Purpose |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | `deploy-worker.yml`, `deploy.yml` | Wrangler authentication |
| `CLOUDFLARE_ACCOUNT_ID` | secret | both | Account ID for Wrangler |
| `READER_BASE` | variable (optional) | `deploy-worker.yml` L27–29 | Overrides `wrangler.toml` `vars.READER_BASE` during deploy |
| `CF_PAGES_PROJECT` | variable (optional) | `deploy.yml` L38 | Pages project name; defaults to `qurancomplex-preview` |
| `GITHUB_TOKEN` | automatic | all | Provided by Actions |

`deploy-worker.yml` appends `--var READER_BASE:<value>` **only** when the `READER_BASE` variable is set; otherwise the value from `wrangler.toml` applies.

**Unverified:** whether these secrets/variables currently exist in the repository settings (not readable without admin access).

---

## 6. Build configuration

### `vite.config.ts`
| Setting | Value | Reason |
| --- | --- | --- |
| plugins | `@vitejs/plugin-react` | React Fast Refresh |
| `base` | `'./'` | relative asset URLs so the same build works on a subpath (GitHub Pages) |
| `build.target` | `'es2022'` | matches `tsconfig` target |

No aliases, no proxy, no dev-server overrides.

### `tsconfig.json`
`target`/`lib` `ES2022` + `DOM`, `module` `ESNext`, `moduleResolution` `bundler`, `resolveJsonModule: true` (required for `src/data/*.json` imports), `jsx: react-jsx`, **`strict: true`**, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noEmit`, `isolatedModules`.
`include: ["src", "vite.config.ts"]`.

### `package.json`
- `"type": "module"` — all `.mjs`/`.ts` are ESM.
- No `engines` field (CI pins Node 22).
- Runtime dependencies: **`react`, `react-dom` only** (`^19.1.0`).

---

## 7. Browser-side configuration (`localStorage`)

Written by `src/hooks/usePersistentState.ts` and read in `src/App.tsx`:

| Key | Values | Default |
| --- | --- | --- |
| `qurancomplex:theme` | `light` \| `sepia` \| `dark` (type `Theme`) | light |
| `qurancomplex:clarity` | image clarity toggle | off |
| `qurancomplex:turn-sound` | page-turn sound on/off | on |
| session / bookmark | stored separately in `App.tsx` (L184, L204, L215) | — |

No user data leaves the browser except what is explicitly submitted through the contact form (see `SECURITY.md`).

---

## 8. Cache and header configuration

| Where | What |
| --- | --- |
| `worker/index.js` | per-response `Cache-Control` (see `ARCHITECTURE.md` §7), `X-QC-Router`, `X-Content-Type-Options: nosniff` |
| `public/_headers` | Cloudflare **Pages** headers: nosniff, `Referrer-Policy: strict-origin-when-cross-origin`, 1-year cache for `/images/*`, `no-cache` for `/sw.js` |
| `public/_redirects` | Cloudflare **Pages** SPA fallback: `/* /index.html 200` |

`_headers`/`_redirects` apply only to the Pages target, **not** to the Worker-served domains.

---

## 9. Configuration that must never change casually

1. **Route list in `wrangler.toml`** — a wildcard would break `archive.`, `mp3.`, `audio.qurancomplex.ly`.
2. **`.gitignore` entries** — `dist`, `node_modules`, `.dev.vars`, `reports/*`, `public/seo/pages/`, `public/sitemap-pages.xml`, `*.tsbuildinfo`. Removing `.dev.vars` would risk committing a real bot token.
3. **`base: './'` in `vite.config.ts`** — absolute paths would break the GitHub Pages subpath deployment.
4. **Handler order in `worker/index.js`** — `/api/*` and `/health` must be evaluated before generic routing.
