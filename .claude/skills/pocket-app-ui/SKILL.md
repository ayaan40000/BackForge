---
name: pocket-app-ui
description: The owner's frontend system (Pocket App System) for his home-screen dashboard web apps. Use before ANY change to how this app looks, navigates or lays out content, before adding a page/tab/item/filter, when reviewing the UI, and when starting a new dashboard. Covers the app shell, tokens, components, the maintenance zones agents must respect, and the ui-check phone audit that must pass before pushing.
---

# Pocket App System

This repo's UI follows the shared system in `docs/frontend-system/`, and its
app-specific profile is `docs/APP-PROFILE.md`.

1. Read `docs/APP-PROFILE.md` (this app's stack, zones, tokens, views and checks).
2. Read `docs/frontend-system/README.md` (the ten laws).
3. Then read only what the task needs:
   - updating data, adding items, a page or a filter: `docs/frontend-system/MAINTAINING.md`
   - adding or changing UI parts: `COMPONENTS.md`, `TOKENS.md`, `SHELL.md`
   - a review: `REVIEW-CHECKLIST.md`
   - a brand-new dashboard: `NEW-DASHBOARD.md` and `starter/`
4. Before pushing anything that renders, run `node docs/frontend-system/ui-check.cjs` (Vite apps: `npm run build` first). It must print `ui-check: all passed`. Look at two or three of the screenshots it saves.

Data runs edit the DATA zone only. Never rename ids, markers, `data-*`
attributes or storage keys. Never add more than 5 bottom tabs. Never let the
page scroll sideways.
