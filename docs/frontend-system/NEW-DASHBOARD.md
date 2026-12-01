# NEW-DASHBOARD — starting the next app

Point Muse or Claude at this file and say what the board should watch. This
is the recipe it follows.

## 1. Brief (write it in the new repo's README first)

- **Subject:** what is watched (e.g. "used motorcycles under $6K in Houston").
- **The one job:** the question the first screen answers in 3 seconds ("which 5 are worth a look this week?").
- **Cadence:** when the data runs (e.g. Sunday full scan, Wednesday refresh).
- **Destinations:** 3–5 tabs. Usually **Home** (top picks + pulse), **Explore** (all items, filters), **Changes** (what moved since last run), and **About** (method, sources, honesty notes). Add one subject-specific tab if earned.
- **Never does:** the safety boundary (no purchases, no messages, publishes information only, …).

## 2. Identity (one decision, made on purpose)

Following the frontend-design skill: pick a look that comes from the
subject, not from a template. Write these down in `docs/APP-PROFILE.md`:
- a 4–6 colour palette mapped to the token roles (`TOKENS.md`), light **and** dark, or decide on dark-only;
- one type family (system UI is fine) and, at most, one display face;
- the one memorable element (HomeBase: the meridian score dial; HaulBoard: the ledger rule; CarHunt: the grade stripe). Everything else stays quiet.

Avoid the generated-app defaults: an eyebrow above every heading, a big
number with a gradient, identical cards with soft grey shadows, and "→" on
every link.

## 3. Build

1. Create the repo, then copy `docs/frontend-system/starter/*` to the repo root and `docs/frontend-system/` into `docs/`.
2. Rename: `<title>`, manifest `name`/`short_name`, `apple-mobile-web-app-title`, the `sw.js` cache name, and `icon.svg`.
3. Set the token values (both themes) and the two `theme-color` tags.
4. Shape the data block: `{ "title", "generated": "YYYY-MM-DD", "summary", "items": [ { "id", … } ] }`. Every item has a stable `id`, and unknown values are `null`. Over about 200 KB of data, move it to `data/board.json` and `fetch()` it (the service worker already caches it network-first).
5. Replace the example views and render functions with the subject's. Keep the router, sheet, theme and offline code.
6. Write `docs/APP-PROFILE.md` (template below) and an `AGENTS.md` or `CLAUDE.md` that points to it and to `docs/frontend-system/MAINTAINING.md`.
7. Add `.claude/skills/pocket-app-ui/SKILL.md` (copy it from any existing repo) so Claude Code loads the system automatically.
8. Publish: GitHub Pages from the branch root (static) or from Actions (built apps). The URL path is case-sensitive.
9. Run `node docs/frontend-system/ui-check.cjs` until it passes. Open the site on the phone, then Add to Home Screen.

## 4. `docs/APP-PROFILE.md` template

```markdown
# <App> — app profile (Pocket App System v1.0)
- Live: https://<user>.github.io/<Repo>/   (case-sensitive)
- Stack: single-file HTML | Vite + React | …   Build: none | `npm run build`
- Zones: SHELL = …; DATA = …; VIEW = …   (file + marker names)
- Tokens: file/selector …; role map: bg=…, surface=…, ink=…, ink-2=…, accent=…, good/warn/bad=…
- Identity: palette …, type …, the one memorable element …
- Views (tab order): Home #home · Explore #explore · …   Router: …
- Data shape: … (fields, which are required, how missing values render)
- Checks before push: `node docs/frontend-system/ui-check.cjs` + <app guards>
- Never: <boundaries>
```
