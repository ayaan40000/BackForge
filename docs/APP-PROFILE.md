# BackForge — app profile (Pocket App System v1.0)

How BackForge applies the shared frontend system in `docs/frontend-system/`.
`AGENTS.md` (maintenance and safety) and `docs/DESIGN-PROTOCOL.md` (the
design authority for BackForge) come first. This file maps BackForge onto
the shared system so the same rules and checks work here as in the other
dashboards.

- **Stack:** no build. `index.html` loads `app/css/*` and `app/js/main.js` (Preact + htm from `app/vendor/`, no JSX, no bundler). The service worker is `sw.js`. **Bump `VERSION` in `sw.js` and `app/js/screens/you.js` when you ship.**
- **Identity:** glass surfaces on a deep navy base, with a lime accent and an Inter type scale. Light, dark, "Solid surfaces" and reduced motion are all supported. The one memorable element is the Live coach (voice, timer and the glass player).

## Zones

| Zone | Files | Who edits |
|---|---|---|
| SHELL | `index.html`, `app/css/tokens.css` (**the only place** colours, glass, type, spacing and motion live), `app/css/app.css`, `app/css/player.css`, `app/js/router.js`, `app/js/main.js`, `app/js/ui/*`, `sw.js`, `manifest.webmanifest` | builders |
| DATA | `data/*.json`, `backend/data/exercises.json`, `app/voice/*`, `app/media/*` (see the AGENTS.md table for which are Muse's) | Muse, data runs |
| VIEW | `app/js/screens/*.js` | builders |

## Tokens (role → BackForge variable, `app/css/tokens.css`)

bg `--c-bg` (`--c-bg-deep`) · surface `--c-surface` plus the glass tokens `--g-*` · ink `--c-ink` · ink-2 `--c-ink-2` · accent `--c-accent` · status and viz `--c-calm`, `--viz-pain` · radii `--r-*` · spacing `--sp-*` · motion `--d-*` and `--e-*`.

## Views (5 tabs, which is the maximum)

Today `#/today` · Live `#/live` · Food `#/food` · Progress `#/progress` ·
You `#/you` (v4.9: Food replaced Moves as a tab; Moves `#/moves` is in the side
menu, on You → More, and on the `/` key). Sub-routes such as `#/learn/…`,
`#/checkup/…`, `#/checkup/measure/…` and `#/food/setup` open inside a
tab. A new destination becomes a sub-route or a section of an existing tab.
Never add a sixth tab.

## Layout rules learned the hard way

- **Grids with many columns use `minmax(0, 1fr)`** and no `aspect-ratio` plus `min-height` combination. The 11-button pain scale used `repeat(11, 1fr)` with square buttons and pushed every page to 459px on a 390px phone, which also shifted the welcome sheet off-screen (fixed in v4.8.5).
- Range inputs and `details` summaries get `min-height: 44px` so the hit area is thumb-sized.

## Checks before push

```bash
npm test                                   # engine, live, data (AGENTS.md §2)
cd backend && python3 -m pytest -q
node docs/frontend-system/ui-check.cjs     # all 5 tabs, 360 and 390px, light and dark; must end "ui-check: all passed"
```
`ui-check.config.json` taps "Skip" on the first-run welcome sheet before it
walks the tabs.
