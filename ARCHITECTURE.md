# Architecture

**Documentation updated:** 2026-12-25
Read `PROJECT_CONTEXT.md` first for what the product is.

---

## 1. System overview

Two deployable artifacts, one repository:

```
                        ┌──────────────────────────────────────────────┐
   Browser ───────────► │  Cloudflare zone qurancomplex.ly             │
                        │                                              │
                        │  apex  qurancomplex.ly ──301──► www.*        │
                        │  www   www.qurancomplex.ly/*  ─┐             │
                        │  21 edition subdomains /*      │  Worker     │
                        │  archive|mp3|audio  (NOT       │  "aether"   │
                        │  routed to the Worker)         │             │
                        └────────────────────────────────┼─────────────┘
                                                         │
              ┌──────────────────────────────────────────┼──────────────┐
              │                                          │              │
              ▼                                          ▼              ▼
   ┌─────────────────────┐              ┌──────────────────────┐  ┌─────────────┐
   │  GitHub Pages       │              │  Telegram Bot API    │  │ static SEO │
   │  READER_BASE        │              │  /api/* → sendMessage│  │ files under │
   │  (reader build +    │              └──────────────────────┘  │ /seo, /ai   │
   │   SEO/AI files)     │                                        └─────────────┘
   └─────────────────────┘
              ▲
              │  gh-pages branch, published by pages-preview.yml
   ┌──────────┴──────────┐
   │  Vite build (dist/) │  ← npm run build in GitHub Actions
   └─────────────────────┘
```

**Verified on 2026-12-25:** the 21 edition subdomains all return HTTP 200 with the correct edition title, `www.qurancomplex.ly` serves the landing page (22 route patterns in total), and `archive.`, `mp3.` and `audio.qurancomplex.ly` return their own content with no `X-QC-Router` header (i.e. they are not intercepted).

---

## 2. The two deployables

### 2.1 The reader application (static site)

A Vite SPA built from `index.html` + `src/`. The build produces `dist/` containing the hashed JS/CSS bundles plus everything copied from `public/`.

It is published in **two** places:

| Target | Branch/Project | Workflow | Purpose |
| --- | --- | --- | --- |
| GitHub Pages | `gh-pages` | `pages-preview.yml` | Upstream origin for the Worker (`READER_BASE`) and public preview |
| Cloudflare Pages | project from `vars.CF_PAGES_PROJECT` (fallback `qurancomplex-preview`) | `deploy.yml` | Intended production Pages deploy — **currently failing**, see `KNOWN_ISSUES.md` #2 |

### 2.2 The Worker front door (`aether`)

Plain JavaScript (`worker/index.js`, 1,366 lines, no framework). It does these jobs, in this order, inside `fetch`:

| # | Condition | Behaviour | Lines |
| --- | --- | --- | --- |
| 1 | path starts with `/api/` | delegate to `worker/telegram.js` | 1234–1236 |
| 2 | path is `/health` | JSON diagnostics (`ok`, `host`, `router`, `readerBase`, `routes`) | 1238–1246 |
| 3 | `/<INDEXNOW_KEY>.txt` | serve the public IndexNow verification key on all 22 hosts | 1251–1261 |
| 4 | `/robots.txt`, `/sitemap.xml` | per-host `robots.txt` and strictly same-host sitemap; retire legacy mixed sitemaps | 1264–1277 |
| 5 | `?format=json` | compact page JSON from `ai/pages.json` | 1280–1283 |
| 6 | `www` + known static file or `/` | serve SEO / AI / images from the reader build, or the embedded `landingHtml`; 301 legacy paths and `/page/<id>/<n>`; Arabic 404 otherwise | 1287–1315 |
| 7 | edition subdomain | serve per-page SEO or proxy from `env.READER_BASE`, localise `<title>`/meta per edition, cache | 1319–1361 |
| 8 | anything else | plain-text 404 (never serve `landingHtml` on an unrouted host) | 1364 |

Additional features reachable through the query string:

- `?format=json` → compact page JSON (`pageJsonResponse`, L962–996) built from `ai/pages.json`.
- `?page=N` on the root path → per-page `<title>`, description, Open Graph, canonical and `WebPage` JSON-LD injected server-side (`pageMetaFor` L1014, `applyPageMeta` L1040) so crawlers get metadata without running JavaScript.

**Important:** the landing page HTML (`landingHtml`, L204–929) lives *inside* the Worker bundle, not in `dist/`. Editing the homepage therefore means editing `worker/index.js`, not `src/`.

---

## 3. Request flows

### 3.1 Main domain

```
qurancomplex.ly  ──301 (zone rule, outside this repo)──►  www.qurancomplex.ly
www.qurancomplex.ly/riwayat ──► Worker ──► isGeneratedSeoFile()? ──► serve generated SEO HTML
www.qurancomplex.ly/robots.txt ──► Worker ──► robots.txt with Sitemap: https://www.qurancomplex.ly/sitemap.xml
www.qurancomplex.ly/sitemap.xml ──► Worker ──► serveReaderFile('/sitemap.xml') (sitemapindex, www-only children)
www.qurancomplex.ly/ ──► Worker ──► landingHtml (self-canonical https://www.qurancomplex.ly/)
www.qurancomplex.ly/anything-else ──► Worker ──► Arabic 404 page (HTTP 404, no soft-404)
```

The apex 301 is **not** in this repository; `wrangler.toml` L8 documents it as an external configuration. Verified live: `https://qurancomplex.ly/robots.txt` → `301` → `https://www.qurancomplex.ly/robots.txt`.

### 3.2 Edition subdomain (the common case)

```
hafs.qurancomplex.ly/?mushaf=hafs&page=1
  │
  ├─ Worker normalises hostname (strips "www.")                 L1123
  ├─ mushaf = ROUTES["hafs.qurancomplex.ly"] = "hafs"           L1140
  ├─ not a page alias, not an SEO file
  ├─ fetch https://gamingmonster2.github.io/hafs/  (READER_BASE) L1159
  ├─ localizeReaderHtml(): rewrite <title>, meta description,
  │   inject canonical + og:url for THIS host                    L181
  ├─ ?page=1 → fetch ai/pages.json → applyPageMeta()             L1188
  ├─ Cache-Control: no-store for root HTML, 3600s for static,
  │   604800s for content-hashed assets                          L1165–1172
  └─ X-QC-Router header on responses (6.2-per-host-sitemaps in the 2026-12-29 deploy; 6.2.1-agent-index-cache-fix adds the ai/pages.json cache fix)
```

`X-QC-Router` is the quickest way to tell whether a response came from this Worker.

### 3.3 Subdomain → edition mapping

Two independent mappings exist and must agree:

1. **Routing** — `ROUTES` in `worker/index.js` L173–174, derived from `EDITIONS` plus an explicit alias `duri.qurancomplex.ly → douri`.
2. **Routing config** — the `routes` array in `wrangler.toml` (22 patterns), which decides what Cloudflare sends to the Worker at all.

A host present in `ROUTES` but absent from `wrangler.toml` never reaches the Worker (this is exactly the `duri.` case — `KNOWN_ISSUES.md` #4).

The frontend has a **third** mapping: `mushafFromHost()` in `src/App.tsx` L25–51, used to pick the edition when the SPA runs.

---

## 4. Data model

### 4.1 Registry (`src/data/mushafs.ts`, 257 lines)

A hardcoded `Mushaf[]` array (type in `src/types.ts` L1–30):

```ts
{
  id: string                 // URL segment + filename prefix, e.g. "hafs"
  name, shortName, riwayah   // Arabic display strings
  loadPages:  () => import('./hafs-pages.json')   // lazy
  loadIndex?: () => import('./hafs-index.json')   // lazy
  coverPages?, quranPages?   // cover images precede the Qur'an pages
  sourcePdf?, cover, kind, language?, accent, note?
}
```

`kind` is `'riwayah' | 'edition' | 'translation'`.

### 4.2 Per-edition JSON (42 files in `src/data/`)

| File | Contents |
| --- | --- |
| `<id>-pages.json` | Ordered array of image URLs. For riwayat these are `blogger.googleusercontent.com` links; for pdfquran editions and translations they are local `/images/<id>/…webp` paths. |
| `<id>-index.json` | `{ source, sourceUrl?, generatedAt?, note?, juzApproximate?, surahs[], juz[] }` — 114 surahs and 30 juz (see `MushafIndex`, `src/types.ts` L33–42). |
| `juz-names.json`, `surah-names-en.json` | Display names. |

**Verified:** `surahs` carries `{ number, name, localName?, page, endPage }`; `juz` carries `{ number, page, verse }`. For the 12 translations `juzApproximate: true` and the UI shows an "≈" marker — juz page numbers there are estimates, not the Madinah numbering.

### 4.3 Lazy loading

Only the selected edition is fetched (`src/App.tsx` L137–156: `Promise.all([loadPages(), loadIndex()])`). This is why the main bundle stays at ~275 KB while the six riwayah page files are ~175 KB each and are never loaded unless chosen.

### 4.4 No database, no server-side storage

Nothing is persisted server-side. The Worker holds no state beyond an in-memory rate-limit map for the contact API (`worker/telegram.js` L34).

---

## 5. Generated layers

### 5.1 SEO layer — `scripts/build-seo.mjs` (897+ lines)

Writes into `public/`:

| Output | Tracked in git? |
| --- | --- |
| `robots.txt`, `sitemap.xml` (www index), `sitemap-images*.xml` (3) | yes |
| `sitemaps/main.xml` (54 `www` canonical URLs), `sitemaps/<id>.xml` (21 per-edition `<urlset>` files with same-host `/` + `/page/<n>` URLs and image tags) | **no** (`.gitignore` L13) — regenerated every build and published to `gh-pages` via `pages-preview.yml` |
| `seo/juz.html`, `seo/juz-1..28.html`, `seo/juz-tabarak.html`, `seo/juz-amma.html`, `seo/riwayah-<id>.html`, `seo/riwayat.html` (53 pages) | yes |
| `seo/pages/<id>/<n>.html` — 18,847 pages | **no** (`.gitignore` L12) — regenerated every build |

The Worker rewrites friendly URLs (`/juz-5`, `/riwayah-hafs`, `/page/1`) onto these files through `SEO_ALIASES` (L128–143), `LEGACY_MAIN_REDIRECTS` (L145–154), and `pageSeoAlias()` (L163–171). `/juz-29` and `/juz-30` 301 to `/juz-tabarak` and `/juz-amma` (their SEO files are `juz-tabarak.html` and `juz-amma.html`, not `juz-29.html`/`juz-30.html`). Each host's `/sitemap.xml` and `/robots.txt` are handled directly in the Worker (L1264–1269), so Googlebot and Bingbot discover the host's own sitemap without an account. `scripts/submit-indexnow.mjs` (`npm run indexnow`) submits same-host canonical URLs from the live sitemaps to IndexNow after verifying `/<INDEXNOW_KEY>.txt` on each host.

### 5.2 AI layer — `scripts/build-ai.mjs` (222 lines)

Writes `public/llms.txt`, `public/llms-full.txt`, and `public/ai/{editions,surahs,pages,juz}.json`. The Worker serves them on the main domain (`AI_FILES`, L118–126) and reuses `ai/pages.json` to answer `?format=json`.

### 5.3 Preview generator — `scripts/make-preview-html.mjs`

Produces the root `preview.html` by parsing `worker/index.js`. It is **not** wired to any npm script or workflow; run it manually if you change the landing page.

---

## 6. Frontend internal structure

`src/App.tsx` (~20 KB) owns everything: edition selection, URL/session synchronisation, SEO application, service-worker registration, PWA install prompt. Components are presentational and receive props:

| Component | Responsibility |
| --- | --- |
| `PageViewer` | page `<img>`, skeleton/error/retry, swipe, pinch zoom, double-tap fit |
| `Toolbar` | edition switcher, theme, clarity, page-turn sound, install, fullscreen |
| `BottomBar` | prev/next, page input, zoom, fit, bookmark, contact |
| `PageIndexDrawer` | surah / juz index with tabs |
| `ContactDialog` | contact form → `sendContact()` |

Cross-cutting helpers: `src/seo.ts` (runtime meta), `src/zoom.ts` (75–200 % steps), `src/pageTurnSound.ts` (WebAudio), `src/hooks/usePersistentState.ts`.

Service worker `public/sw.js` is registered only in production builds (`src/App.tsx` L330–332); `public/landing-sw.js` serves the main-domain landing page.

---

## 7. Caching model

| Response | Cache-Control | Where |
| --- | --- | --- |
| Subdomain root HTML | `no-store` | `worker/index.js` L1184 |
| Hashed assets (`assets/index-*.js`) | `public, max-age=604800` | L1165–1172 |
| Other proxied static files | `public, max-age=3600` | L1165–1172 |
| Landing page fallback | `public, max-age=3600` | L1202 |
| `/health`, `/api/*` | `no-store` | `telegram.js` L41 |

Cloudflare Pages/`_headers` adds `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and long-lived caching for `/images/*` (`public/_headers`). Note that `_headers` and `_redirects` apply to the **Pages** target, not to the Worker.

---

## 8. Extension points

| Goal | Touch these | Watch out for |
| --- | --- | --- |
| Add an edition | `src/data/mushafs.ts`, generated JSON, `worker/index.js` `EDITIONS`, `wrangler.toml` routes | route must be explicit; no wildcard allowed (see `DECISIONS.md` #1) |
| Change the homepage | `worker/index.js` `landingHtml`, then `scripts/make-preview-html.mjs` | it is embedded, not a file in `dist/` |
| Change SEO output | `scripts/build-seo.mjs` | regenerates 18,847 files; build takes minutes |
| Change contact behaviour | `worker/telegram.js`, `src/contactApi.ts` | secrets live in Cloudflare, not in the repo |
| Change routing semantics | `worker/index.js` handler order (L1123–1206) | handler order is load-bearing; `/health` and `/api/` must stay first |

---

## 9. Known architectural constraints

Listed here because they shape every change; details and evidence in `KNOWN_ISSUES.md`.

1. **Image URLs are external.** Riwayah pages are served from Blogger. A network or hotlink problem breaks the reader for those editions (observed: all 640 `warsh` URLs failing `fetch` on 2026-12-25).
2. **`READER_BASE` is the reader's single point of failure.** Everything a subdomain serves is proxied from it.
3. **The landing page ships inside the Worker bundle**, so homepage changes require a Worker deploy, which is currently not automated.
4. **No tests.** Correctness is checked manually plus `npm run check:mushaf`.
5. **Three parallel host→edition maps** (`worker/index.js`, `wrangler.toml`, `src/App.tsx`) must be kept in sync by hand.
