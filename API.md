# HTTP API Reference

**Documentation updated:** 2026-12-25
Everything here is implemented in `worker/index.js` and `worker/telegram.js`. There is no other server-side API in this project, and **no database**.

All endpoints are served by Cloudflare Worker `aether` on routed hostnames. Error messages returned by the API are Arabic (they are shown directly to users).

---

## 1. Contact API

Three POST endpoints, identical contract, different message kind:

| Endpoint | Kind | Typical UI |
| --- | --- | --- |
| `POST /api/feedback` | `feedback` — quick note | feedback button |
| `POST /api/message` | `message` — requires a name | contact dialog |
| `POST /api/comment` | `comment` — page comment | page comment control |

Client implementation: `src/contactApi.ts`. Server implementation: `worker/telegram.js` L141–212, dispatched from `worker/index.js` L1126–1128.

### Request

```
Content-Type: application/json
```

Body fields (client payload type `ContactPayload`, `src/contactApi.ts` L3–14):

| Field | Type | Max length | Notes |
| --- | --- | --- | --- |
| `text` | string | 2000 | **required** — empty ⇒ `400` |
| `name` | string | 120 | **required when kind = `message`** |
| `email` | string | 200 | optional; format validated ⇒ `400` if invalid |
| `edition` | string | 120 | optional — which mushaf the user was reading |
| `page` | number | — | optional; only finite integers > 0 are shown |
| `reaction` | string | 120 | optional; only for `comment` |
| `site` | string | 120 | optional site label; falls back to the hostname |
| `section` | string | 120 | optional section label |
| `website` | string | 120 | **honeypot** — any non-empty value returns `{ok:true}` and sends nothing (`telegram.js` L178–179) |

Limits enforced server-side: body ≤ 8192 bytes (`MAX_JSON`), rate ≤ **5 requests per 60 s per IP per kind** (`WINDOW_MS`, `MAX_PER_WINDOW`, `telegram.js` L12–13).

### Responses

| Status | Body | When |
| --- | --- | --- |
| `200` | `{"ok":true}` | delivered to Telegram (or honeypot triggered) |
| `400` | `{"ok":false,"error":"…"}` | missing `text`, invalid JSON, invalid email, missing `name` on `message` |
| `404` | `{"ok":false,"error":"…"}` | unknown `/api/*` path |
| `405` | `{"ok":false,"error":"…"}` | non-POST method |
| `413` | `{"ok":false,"error":"…"}` | body larger than 8 KB |
| `429` | `{"ok":false,"error":"…"}` | rate limit exceeded |
| `503` | `{"ok":false,"error":"…"}` | Telegram secrets missing, or Telegram call failed |

All responses carry `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`.

### Delivery

`sendToTelegram` (`telegram.js` L109–139) posts to `https://api.telegram.org/bot<TOKEN>/sendMessage` once per configured chat ID, in parallel, with `disable_web_page_preview: true`. Success requires **at least one** chat to accept the message. The composed message is Arabic, prefixed with the site and section labels, and includes the page URL from the `referer` header (truncated to 300 chars).

**Note:** the Worker keeps the rate-limit state in memory only (`recent` map, L34); it resets on isolate restart and is not shared across edge locations. `telegram.js` L33 states stronger protection belongs in Cloudflare WAF.

---

## 2. Page JSON — `GET /?format=json`

Deep-link JSON for a single page, so agents/search engines can resolve a page without parsing HTML.

```
GET https://hafs.qurancomplex.ly/page/1?format=json
```

Implemented at `worker/index.js` L1143–1146 → `parsePagePath` (L939) → `pageJsonResponse` (L962–996).

- Path parsing accepts `/page/<n>` on an edition subdomain and `/page/<edition>/<n>` on the main domain.
- Data comes from `ai/pages.json` on `READER_BASE`, fetched with a Cloudflare cache of 86400 s.
- Response fields include: title, surah, juz, `imageUrl`, and neighbour pages. Exact shape is defined by `pageJsonResponse` — read it before relying on individual keys (this document does not enumerate them to avoid stating anything unverified).

Invalid/unknown path ⇒ the request falls through to normal routing (no dedicated error body).

---

## 3. Diagnostics — `GET /health`

Implemented at `worker/index.js` L1130–1138. Intended for operators, not for end users.

```bash
curl -s https://hafs.qurancomplex.ly/health
```

```json
{
  "ok": true,
  "host": "hafs.qurancomplex.ly",
  "router": "6.2.1-agent-index-cache-fix",
  "readerBase": "https://gamingmonster2.github.io/hafs/",
  "routes": ["hafs.qurancomplex.ly", "…21 edition entries (excludes www)…"]
}
```

Field meanings:

| Field | Source |
| --- | --- |
| `ok` | always `true` when the Worker answers |
| `host` | request hostname with `www.` stripped |
| `router` | `ROUTER_VERSION` constant (`worker/index.js` L10) |
| `readerBase` | `env.READER_BASE` or the built-in default (L1135) |
| `routes` | `Object.keys(ROUTES)` — the code-side map, **not** the Cloudflare route list (includes `duri.qurancomplex.ly`, which has no live route; see `KNOWN_ISSUES.md` #4) |

`Cache-Control: no-store`.

**Use `X-QC-Router` on any response** to confirm it came from this Worker; `/health` is the quickest way to see the deployed router version.

---

## 4. What is *not* an API

- **No authentication/authorization endpoints.** The site has no login, no sessions, no cookies.
- **No write endpoints** other than the contact API. Nothing is stored server-side.
- **No public REST/GraphQL for page data** beyond `?format=json`.
- The static SEO and AI files (`/seo/*.html`, `/llms.txt`, `/ai/*.json`) are ordinary GET documents, not an API — see `ARCHITECTURE.md` §5.

---

## 5. Testing an endpoint

```bash
# should return 200 {"ok":true} if Telegram is configured, 503 if not
curl -s -X POST https://hafs.qurancomplex.ly/api/feedback \
  -H 'content-type: application/json' \
  -d '{"text":"api smoke test","website":""}'
```

Because a real message is delivered to the owner's Telegram when configured, use a clearly-labelled test message and do not spam: the limit is 5/minute/IP. See `TESTING.md`.
