# Instructions for AI Coding Agents

**Documentation updated:** 2026-12-25
**Applies to:** every AI agent, assistant, or automated tool working in this repository.

This file is the entry point. Read it before changing anything.

---

## 1. Read before you write

| Order | File | Why |
| --- | --- | --- |
| 1 | `AGENTS.md` (this file) | Rules of engagement |
| 2 | `PROJECT_CONTEXT.md` | What the product is, who it serves, what exists today |
| 3 | `ARCHITECTURE.md` | How the pieces fit together |
| 4 | `DEVELOPMENT.md` | How to run, build, and verify changes |
| 5 | `KNOWN_ISSUES.md` | What is already broken — do not "rediscover" it as new |
| 6 | `DECISIONS.md` | Why the code looks the way it does |
| 7 | `DEPLOYMENT.md`, `CONFIGURATION.md`, `API.md`, `SECURITY.md`, `INTEGRATIONS.md` | Only when your change touches those areas |

The Arabic `README.md` and the other Arabic documents (`ARCHIVING.md`, `ASSETS-LICENSE.md`, `CONTACT.md`, `TELEGRAM-CONTACT.md`) are the project's user-facing documentation. They are accurate except where `KNOWN_ISSUES.md` says otherwise.

---

## 2. Hard rules

1. **Never expose secrets or credentials.**
   - No token, API key, bot token, chat ID, cookie, or private URL may be printed in code, comments, commits, docs, or chat output.
   - `.dev.vars` is gitignored and must stay that way. Only `.dev.vars.example` (placeholders) belongs in the repository.
   - If you find a real credential in the working tree, do not echo it; report that it exists and suggest rotation.

2. **Never invent configuration values.**
   - Do not invent API endpoints, database schemas, environment variables, route patterns, route names, worker names, project names, or version numbers.
   - Every value you write down must come from a file in this repository or from a command you actually ran.
   - If something is unknown, write **"unknown / not verified"**. Never fill a gap with a plausible guess.

3. **Never deploy to production without explicit, per-change authorization.**
   - Production here means: Cloudflare Worker `aether`, the `qurancomplex.ly` zone, Cloudflare Pages, the `gh-pages` branch, or any custom domain.
   - Building, typechecking, and running read-only checks are always allowed. Pushing is allowed only when the task is to push. Deploying requires the user to say so.

4. **Preserve existing functionality.**
   - Do not delete features, files, routes, editions, SEO pages, or documentation to "simplify" a change.
   - Do not replace frameworks or libraries (React, Vite, TypeScript, Cloudflare Workers, Wrangler) without an explicit request.
   - Do not add dependencies unless the task truly cannot be solved with what is already installed (currently: `react`, `react-dom` as runtime deps).

5. **Do not change behavior when the task is documentation.**
   - Documentation commits must contain documentation only: `.md` files, `CITATION.cff`, comments. No source, config, or asset changes.

6. **Do not rewrite Arabic text into English** in user-facing surfaces (UI strings, `README.md`, landing page copy). Documentation for contributors in this directory is written in English by project convention; the product itself is Arabic.

---

## 3. How to inspect before implementing

Use these to confirm your understanding instead of assuming:

```bash
npm run typecheck        # TypeScript, no emit — fast truth about src/
npx vite build           # production bundle, ~2 min
node scripts/build-seo.mjs   # regenerates public/ SEO files (writes into public/)
git status               # check for accidental generated-file changes
```

Read the actual implementation before creating a new one. This repository already has helpers for most tasks:

- Edition metadata: `src/data/mushafs.ts`
- Routing and host→edition mapping: `worker/index.js` (`ROUTES`, `EDITIONS`)
- SEO generation: `scripts/build-seo.mjs`
- AI/LLM discovery files: `scripts/build-ai.mjs`
- Contact messaging: `worker/telegram.js` + `src/contactApi.ts`

If you are about to write a new helper, search for an existing one first.

---

## 4. Testing expectations

There is **no test framework** in this repository (see `TESTING.md`). "It compiles" is not enough.

Before declaring a change complete, run at least the checks relevant to the area you touched:

| Area | Minimum verification |
| --- | --- |
| `src/**` | `npm run typecheck` and `npx vite build` |
| `worker/**`, `wrangler.toml` | `npx wrangler deploy --config wrangler.toml --dry-run` |
| Data / image URLs | `npm run check:mushaf` (exit code 1 can be a network failure — read the output) |
| Anything user-visible | Open the built page and confirm it renders |

State plainly in your summary which checks you ran and which you could not run. Do not claim a change works if you did not verify it.

---

## 5. After you change something

1. Update the documentation that the change invalidates (`ARCHITECTURE.md`, `DEVELOPMENT.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`).
2. If you resolved a known issue, move it out of `KNOWN_ISSUES.md` rather than leaving stale entries.
3. Add a `CHANGELOG.md` entry under **Unreleased** using Conventional Commits wording (the repository history already uses `feat:`, `fix:`, `chore:`, `docs:`, `assets:`).
4. Explain important changes **and their risks** in your final message: what changed, what could break, what you did not verify.

---

## 6. Git and branching

- Default branch on the remote is `main`, but **active development happens on `reader-preview`** (currently ahead of `main`). Read `KNOWN_ISSUES.md` before assuming `main` is current.
- Commit messages follow Conventional Commits; the project history is the style guide.
- Do not force-push, rebase, or delete branches unless explicitly asked.
- Do not commit build output: `dist/`, `node_modules/`, `public/seo/pages/`, `reports/*`, `*.tsbuildinfo` are all ignored on purpose.

---

## 7. If you are unsure

Stop and ask. In this repository, a wrong route pattern, a deleted SEO file, or an unauthorized deploy affects a live production domain used by real readers. Guessing is more expensive than asking.
