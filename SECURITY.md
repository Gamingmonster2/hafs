# Security Notes

**Documentation updated:** 2026-12-25
Scope: how this project handles credentials, user data, and the small attack surface it exposes.

---

## 1. Secrets handling

| Secret | Where it lives | Where it must **never** be |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, thread IDs | Cloudflare Worker secrets (set via dashboard or `wrangler secret put`) | repository, docs, commits, logs, chat output |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions secrets | repository, workflow files, docs |
| Local equivalents | `.dev.vars` (gitignored, `.gitignore` L5) | committed — the `.example` file holds placeholders only |

**Verified 2026-12-25:** `.dev.vars.example` contains only placeholder strings (`here-goes-the-bot-token`); `.dev.vars` does not exist on disk; `.dev.vars` is gitignored. `git status` is clean.

**Rules for agents and contributors:**
- Never print, commit, or echo a secret. If you find one in the working tree, report that it exists and recommend rotating it — do not reproduce its value.
- Never add a secret to `wrangler.toml`, `package.json`, `vite.config.ts`, or any workflow file; use secrets/variables stores.
- After cloning on a new machine, do not copy `.dev.vars` from old machines or chat logs.

---

## 2. Exposure surface

The project exposes exactly three kinds of endpoint (see `API.md`):

1. **Static content** — SPA, images, SEO pages, AI files. No state, no input handling.
2. **`GET /health`** — read-only diagnostics. It reveals hostnames, router version and reader origin; all already public in `wrangler.toml`.
3. **`POST /api/{feedback,message,comment}`** — the only write path, forwarding to Telegram.

There is **no authentication, no authorization, no sessions, no cookies, no login** anywhere in the codebase.

---

## 3. Abuse controls on the contact API

Implemented in `worker/telegram.js`:

| Control | Value | Line |
| --- | --- | --- |
| Method check | POST only (else `405`) | L145–147 |
| Rate limit | 5 requests / 60 s / IP / kind (`429`) | L12–13, L56–73 |
| Body size cap | 8 KB (`413`) | L7, L153–167 |
| Text required | non-empty `text` (`400`) | L181–182 |
| Email format validation | regex, `400` on failure | L184–187 |
| Honeypot field `website` | non-empty ⇒ silent success, nothing sent | L178–179 |
| Field length caps | 120/200/2000 chars, truncated | L8–11, `clean()` L47–49 |
| Client IP | from `cf-connecting-ip`, fallback `x-forwarded-for` | L57–59 |

**Known limits (be honest about them):**
- The rate-limit map is **in-memory per isolate** (`recent`, L34) — it is not a global limit and resets when the isolate restarts. The code comment (L33) says stronger protection belongs in Cloudflare WAF. Whether a WAF rule exists is **not verifiable from this repository**.
- No CAPTCHA, no proof-of-work, no authenticated senders. The honeypot only filters naive bots.
- `x-forwarded-for` fallback can be spoofed if a request bypasses Cloudflare — in normal operation `cf-connecting-ip` is set by Cloudflare and is trustworthy.

---

## 4. Data handled

| Data | Collected | Where it goes | Retention |
| --- | --- | --- | --- |
| Feedback/message/comment text, optional name and email | only if a user submits the contact form | forwarded to the owner's Telegram chats | governed by Telegram's retention, not this project |
| Page URL (`referer` header) | appended to the message, truncated to 300 chars | Telegram | same |
| Browsing preferences (theme, clarity, sound, bookmark, session) | `localStorage` on the visitor's device | never leaves the device | cleared by the browser/user |
| Analytics / cookies | **none** — no analytics script, no tracking cookie | — | — |

`src/components/ContactDialog.tsx` L51 shows a link instead of submitting when the page is served from `*.github.io`, so preview builds do not post to the production API.

**Privacy note:** the form is intended for the site owner's inbox. Do not add logging of message bodies to the Worker.

---

## 5. Transport and browser hardening

| Header / property | Where | Effect |
| --- | --- | --- |
| `X-Content-Type-Options: nosniff` | Worker responses (`index.js` L1203, `telegram.js` L43) and `public/_headers` | prevents MIME sniffing |
| `Referrer-Policy: strict-origin-when-cross-origin` | `public/_headers` (Pages target only) | limits referrer leakage |
| HTTPS | enforced at the zone level (outside this repo) | — |
| `referrerPolicy="no-referrer"` on page `<img>` | `src/components/PageViewer.tsx` L160 | avoids leaking the reader URL to image hosts |
| CSP | **none configured** | gap — see §7 |
| HSTS | not set in this repository | configured at the zone level, **unverified** |

---

## 6. Supply chain

| Dependency | Count | Notes |
| --- | --- | --- |
| Runtime | 2 (`react`, `react-dom`) | deliberately minimal |
| Dev | 4 (`typescript`, `vite`, `@vitejs/plugin-react`, React types) | |
| CI actions | `actions/checkout@v4`, `actions/setup-node@v4`, `cloudflare/wrangler-action@v3`, `peaceiris/actions-gh-pages@v4` | pinned to major versions, not commit SHAs |

`package-lock.json` is committed; CI uses `npm ci`. There is no Dependabot/renovate configuration visible in the repository (**unverified** whether it is enabled at the organisation level).

Python imports (`Pillow`, `pypdfium2`) are used only by offline import scripts and are not part of any build or deploy path.

---

## 7. Open security items

1. **No Content-Security-Policy** on Worker-served pages. Adding one requires care: the reader loads images from `blogger.googleusercontent.com` and other origins, and the landing page uses inline `<style>`/`<script>`.
2. **Rate limiting is per-isolate only** (§3). Consider a Cloudflare WAF rate-limiting rule for `/api/*`.
3. **Third-party image hosting** means content integrity depends on Blogger/pdfquran URLs; `check:mushaf` detects breakage but not tampering.
4. **`CLOUDFLARE_API_TOKEN` scope** should be reviewed and kept minimal (Workers + Workers routes; Pages only if `deploy.yml` is used). Rotation policy is **not documented anywhere** — maintainer decision.
5. **Bot token exposure risk:** if the Telegram bot token ever leaks, anyone can read the owner's message stream and spam chats. Rotate via `wrangler secret put TELEGRAM_BOT_TOKEN` and revoke the old token in BotFather.

---

## 8. Reporting

Security concerns go through the contact channels in `CONTACT.md` / `TELEGRAM-CONTACT.md` (both currently contain unfilled placeholders — `KNOWN_ISSUES.md` #12). Until those are completed, contact the maintainer through the repository's GitHub profile.
