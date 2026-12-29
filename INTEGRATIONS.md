# External Integrations

**Documentation updated:** 2026-12-25
This project has no database and almost no server-side logic; its behaviour depends heavily on external services. Each entry below says what is used, from where, and what breaks if it disappears.

---

## 1. Summary table

| Service | Used for | Direction | Criticality |
| --- | --- | --- | --- |
| Cloudflare (Workers, zone, DNS, Pages) | edge routing, TLS, landing page, contact API | inbound | **critical** |
| GitHub (repo, Actions, Pages) | source of CI, preview build, reader origin | bidirectional | **critical** |
| `blogger.googleusercontent.com` | images for the 6 riwayat | hot-linked | **critical** for riwayat |
| pdfquran.com | source of the 3 Arabic editions + 12 translations (already converted, stored locally) | one-off import | low at runtime |
| Telegram Bot API | contact form delivery | outbound | optional (503 if unset) |
| Quran.com API v4 | surah/juz index generation (offline) | one-off | low |
| Google Fonts | `Amiri`, `Cairo` webfonts on the landing page | runtime | cosmetic |
| Pixabay | page-turn sound asset (licensed) | one-off | cosmetic |
| `ly.id.ly` | custom domain of the separate `Gamingmonster2/pearl` project site (PEARL page) — **not** in the reader origin chain since 2026-12-29 | none for `qurancomplex.ly` | none for reader |

---

## 2. Cloudflare

| Piece | Value | Notes |
| --- | --- | --- |
| Zone | `qurancomplex.ly` | DNS, TLS and the apex→`www` 301 live here, **outside this repository** |
| Worker | `aether` (`wrangler.toml` L1) | front door for `www.` + 21 edition subdomains |
| Routes | 22 explicit patterns | never a wildcard (`DECISIONS.md` D1) |
| Pages project | `vars.CF_PAGES_PROJECT`, fallback `qurancomplex-preview` | target of `deploy.yml`, currently failing |
| Observability | enabled (`wrangler.toml` L42–43) | Workers Logs on, Workers Traces off (per dashboard) |
| Account (observed locally) | `a9509f6a5546f386be2fd780ba517efb` | from `npx wrangler whoami` — verify before use |

**Separate Cloudflare projects that must NOT be captured by this Worker:** `archive.qurancomplex.ly`, `mp3.qurancomplex.ly`, `audio.qurancomplex.ly` — verified 2026-12-25 to serve their own content with no `X-QC-Router` header.

---

## 3. GitHub

| Piece | Value | Notes |
| --- | --- | --- |
| Repository | `https://github.com/Gamingmonster2/hafs` | `origin` remote |
| Default branch | `main` (remote HEAD) | **9 commits behind** `reader-preview` (`KNOWN_ISSUES.md` #5) |
| Working branch | `reader-preview` | active development |
| Build output branch | `gh-pages` | written by `pages-preview.yml`, read as `READER_BASE` |
| Archived branch | `legacy-v1` | original v1 source |
| Other branch | `assets-staging` | historical |
| Actions | 3 workflows | `DEPLOYMENT.md` §2 |

**Origin chain (verified live 2026-12-29):**

```
https://gamingmonster2.github.io/hafs/  →  HTTP 200 directly (HTTPS, no redirect)
```

The Worker fetches `READER_BASE` directly from `https://gamingmonster2.github.io/hafs/`. The earlier `301 → http://ly.id.ly/hafs/` redirect was caused by custom domain `ly.id.ly` on the user-site repository `Gamingmonster2/Gamingmonster2.github.io` (root `CNAME` file + Pages setting). On 2026-12-29 `ly.id.ly` was moved to project repository `Gamingmonster2/pearl` and removed from `Gamingmonster2/Gamingmonster2.github.io` (Pages still enabled on `main`). **Never add a custom domain to `Gamingmonster2/Gamingmonster2.github.io`**, or GitHub will 301-redirect all `github.io/hafs/` traffic to it again (see `DECISIONS.md` D3).

---

## 4. Image hosting (the real content store)

| Editions | Host | Storage |
| --- | --- | --- |
| 6 riwayat (`hafs` … `douri`) | `blogger.googleusercontent.com` (absolute URLs in `src/data/<id>-pages.json`) | **external** |
| 3 Arabic editions + 12 translations | `/images/<id>/…webp` in this repository | **local**, served from the build |

Implications:

- Riwayat availability depends entirely on Blogger. A blocked or deleted album breaks the reader with no local fallback. Health monitoring: `npm run check:mushaf` (currently failing for `warsh` — `KNOWN_ISSUES.md` #9).
- Local images make the repository large; GitHub's 1 GB limit is the reason for the WebP compression choices (`DECISIONS.md` D7).
- Page `<img>` requests use `referrerPolicy="no-referrer"` (`PageViewer.tsx` L160).

Source attribution and licensing: `ASSETS-LICENSE.md` — MIT covers code only; page images belong to pdfquran.com / King Fahd Complex.

---

## 5. Telegram Bot API

Used only by the contact form.

| Item | Value |
| --- | --- |
| Endpoints implemented | `POST /api/feedback`, `/api/message`, `/api/comment` |
| Outbound call | `https://api.telegram.org/bot<TOKEN>/sendMessage` (`worker/telegram.js` L117) |
| Configuration | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, optional thread IDs (`CONFIGURATION.md` §3) |
| Behaviour when unset | `503 {"ok":false,"error":"…"}` |
| One bot, many sites | the `site` label distinguishes which subdomain a message came from |

Details and limits: `API.md` §1. Whether the secrets are actually configured is **not verifiable from the repository** (`KNOWN_ISSUES.md` #13).

---

## 6. Build-time integrations (offline, one-off)

| Script | External service | When |
| --- | --- | --- |
| `scripts/build-index.mjs` | **Quran.com API v4** (chapters + 30 juz) | only when regenerating `<id>-index.json`; validates 114 surahs |
| `scripts/import-pdfquran.py` | pdfquran.com JPG downloads | re-importing the 3 Arabic editions |
| `scripts/import-translations.py` | local PDF files (downloaded manually from pdfquran.com) | re-importing translations |
| `scripts/import-covers.py` | pdfquran.com cover images | regenerating covers |
| `scripts/make-previews.py` | local page images (Pillow) | regenerating first-page previews |
| `scripts/import-from-repo.mjs` | `git clone --depth 1` of another repository | extracting image URL lists |

None of these run during `npm run build` or in CI.

---

## 7. Frontend runtime dependencies on third parties

| Resource | Loaded from | Where |
| --- | --- | --- |
| Webfonts `Amiri`, `Cairo` | `fonts.googleapis.com` | landing page (`worker/index.js` `landingHtml`) |
| Page images | see §4 | `src/data/*-pages.json` |
| Page-turn sound | local `public/audio/page-turn.mp3` | Pixabay-sourced, licensed — `README.md` L65 |
| Manifest/icons | local | `public/` |

If Google Fonts is unreachable the landing page falls back to system fonts (cosmetic only).

---

## 8. What is deliberately *not* integrated

- No analytics, no ads, no tag manager, no cookies.
- No authentication provider, no OAuth, no database, no server-side storage.
- No CMS: adding an edition means editing source files (`DEVELOPMENT.md` §5).
- No payment or e-commerce.
- No third-party search service — SEO files are served from this repository.
