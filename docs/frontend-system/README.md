# Pocket App System — the frontend system for the owner's dashboards

**Version 1.0 · 2026-12-01.** One system, four apps today (BackForge, CarHunt,
HaulBoard, HomeBase), and every future dashboard. The same folder is copied
into every repo at `docs/frontend-system/`. The four copies are identical. If
you change one, copy it to all of them and bump the version line above.

## What it is for

Every dashboard is opened from a phone home screen as an installed web app
(Edge "Add to phone", Chrome or Safari "Add to Home Screen"). It must feel
like an app, not like a website:

- It opens straight into content, with no banner, hero or marketing copy.
- A bottom tab bar is the only navigation, with 5 tabs at most.
- Nothing scrolls sideways, ever.
- Every control is big enough for a thumb (44px).
- It follows the phone's light or dark setting, and the status bar matches the app.
- It works offline with the last data it saw.
- Weekly data runs (Muse, Claude, any agent) can update it without breaking it.

The system shares **structure, behaviour and rules**: shell, components,
checks and maintenance zones. It does **not** share a look. Each app keeps
its own identity (HomeBase *Meridian Dark*, HaulBoard *Market Ledger*,
CarHunt *Grade-A green*, BackForge *glass*) by mapping its own colours and
type onto the token roles in `TOKENS.md`.

## Files

| File | Read it when |
|---|---|
| `README.md` | Always first. The ten laws below. |
| `SHELL.md` | Building or changing the app frame: head tags, app bar, tab bar, views, sheets, safe areas, offline. |
| `TOKENS.md` | Choosing or changing colours, type, spacing, radius or motion. |
| `COMPONENTS.md` | Adding UI: cards, list rows, stats, chips, badges, tables, sheets, empty states. Copy-paste snippets. |
| `MAINTAINING.md` | **Agents updating an app.** How to add data, items, a page or a filter without breaking anything. The pre-push routine. |
| `NEW-DASHBOARD.md` | Starting a new dashboard from `starter/`. |
| `REVIEW-CHECKLIST.md` | Reviewing an app's UI and scoring what is wrong. |
| `ui-check.cjs` | The automated phone audit. Run it before every push that touches UI. |
| `starter/` | A working single-file dashboard: shell, data block, three views, offline. Copy it to start. |

Each repo also has its own **app profile** at `docs/APP-PROFILE.md`. It
records that app's stack, zones, token names, views and checks. The shared
folder is the rulebook, and the profile is how this app applies it.

## The ten laws

1. **Content first.** The first screen shows the thing the app is for: the top picks, today's session, this week's deals. Status goes in one line in the app bar or footer, never in a banner.
2. **Five tabs at most, in the bottom bar.** Each tab gets an icon and a short label of one word, two at most. With more destinations, use 4 tabs plus **More**, which opens a sheet. On desktop (900px+) the same tabs can become a top bar.
3. **Nothing scrolls sideways.** The page width always equals the screen width. Wide tables scroll inside their own `.table-scroll` box or turn into cards. Long text never squashes or spills either: anything a data run writes (prices with conditions, notes, addresses) is allowed to wrap, and a value beside a title drops to its own line on a phone rather than crushing the title.
4. **Thumb-sized controls.** 44px is the minimum height for anything tappable. Primary actions sit in the bottom half of the screen. Inline text links are the only exception.
5. **Readable text.** Body text is 16px, secondary text 14px, and 12px is the smallest (11px only for tab labels and badges). Avoid long runs of ALL CAPS and monospace labels. Use `tabular-nums` for numbers that get compared.
6. **One accent and few badges.** Colour means something (good, warn or bad), and it always comes with a word as well. A card carries **2 badges at most** on its face, and the rest goes behind "Details".
7. **Tokens only.** Colours, radii, spacing and durations come from the app's tokens, never raw hex in a component. Light and dark are both designed and both checked.
8. **Every state is designed.** Loading, empty ("No homes match. Clear filters."), sparse, very long text, missing data ("Not listed"), and an offline or stale data stamp.
9. **Honest motion.** Motion only answers a tap (opening, selecting, confirming). One orchestrated moment is allowed at most. `prefers-reduced-motion` turns it all off.
10. **Zones protect the build.** Shell, data and views are separate and marked. Data runs edit data only, and UI work edits the shell. `ui-check` passes before every push.

## Where these rules come from

The system condenses three widely used open-source UI skill sets with the
phone-app constraints these dashboards actually have:

- **Anthropic `frontend-design` skill** (github.com/anthropics/skills): one deliberate identity per product, restraint ("spend your boldness in one place"), sentence-case labels, no templated eyebrows or decoration, copy written from the user's side.
- **Vercel Web Interface Guidelines** (github.com/vercel-labs/web-interface-guidelines): hit targets, 16px inputs, never disabling zoom, `touch-action: manipulation`, safe areas, `theme-color` and `color-scheme`, deep links and URL state, tabular numbers, designed empty and error states, never `transition: all`.
- **UI UX Pro Max** (github.com/nextlevelbuilder/ui-ux-pro-max-skill): its priority order (accessibility → touch → performance → style → layout → type and colour → motion → forms → navigation → charts), its rules (bottom nav ≤5, SVG icons and no emoji icons, 4/8px spacing rhythm, both themes checked), and its pre-delivery checklist, adapted in `REVIEW-CHECKLIST.md`.

If you have those skills installed, use them for inspiration. This folder
wins wherever they disagree, because it encodes these apps' constraints.
