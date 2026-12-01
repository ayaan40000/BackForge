# MAINTAINING — how an agent updates an app without breaking it

Written for Muse, Claude and any other LLM agent that runs the weekly
updates. Read the app's `docs/APP-PROFILE.md` first, because it names the
exact files, markers and commands for that app. Then follow the recipe below
for your task.

## 0. The three zones

Every app is split into zones, marked in the source (`<!-- SHELL: … -->`,
`<!-- DATA: … -->`, `<!-- VIEW: … -->`, `<!-- SECTION: … -->`, or separate
files in a built app).

| Zone | What lives there | Who changes it |
|---|---|---|
| **SHELL** | head tags, tokens and CSS, app bar, tab bar, router, sheets, service worker | UI work only, with a reason written in the CHANGELOG |
| **DATA** | listings, deals, scores, stamps, run notes: JSON blocks, `data/*.json`, or the marked content inside a section | the scheduled data runs |
| **VIEW** | the sections of each tab, built from components | adding or reshaping a page |

**Data runs touch DATA only.** If a data change seems to need a SHELL edit
(a new field has nowhere to show), finish the data run first, then make the
UI change as a separate, clearly labelled commit.

## 1. Golden rules

1. Never delete or rename an existing `id`, marker comment, `data-*` attribute, class used by a script, or a localStorage key. Scripts and saved user state depend on them.
2. Copy the nearest existing example: duplicate a card or row that already renders correctly and change its content. Do not hand-write new markup from memory.
3. Keep text short on the card face: a title, one line and at most 2 badges. Put long text in details or the sheet.
4. Numbers: one format per app ($259,900, never $259.9K in one place and $259,900 in another). Dates: "Nov 30" in stamps and ISO `2026-11-30` in data.
5. Missing data is written as "Not listed" or "—", and is never invented and never shown as 0.
6. No new external scripts, fonts or trackers. Images only follow the app's own image policy.
7. No emoji as icons. Use words or the app's SVG icons.
8. Never put a raw colour in content. If something needs a new meaning colour, it needs a token (SHELL work).

## 2. Recipes

### Update the data (weekly run)
1. Edit only the DATA zone (or the data files the profile names).
2. Update the data stamp (the date in the app bar or footer, the title if it carries a date, `generated` fields).
3. Run the app's own data checks (the profile lists them, e.g. `check_consistency.py`, `npm test`).
4. Run `ui-check` (§3). A data run must not change its result. If a new failure appears, the data broke something, usually a very long word, an unwrapped table or a missing field.

### Add an item (a home, car, deal or store)
1. Find an existing item of the same kind in the DATA zone.
2. Duplicate it whole, then change the values. Keep every attribute the original has (`data-price`, `data-grade` and so on), because filters and sorts read them.
3. If counts are written anywhere ("Listings (44)", "1532 prices filed"), update them in the same edit.
4. Check that it shows up in the list, that every filter that should match it does, and that its detail opens.
5. If a value is much longer than the ones already there (a price with conditions, a long note), look at that screen at 390px. Long values are what break phone layouts, and `ui-check` will flag a squashed or spilled row.

### Add a field to every item
1. Add it to the data first, with the same key in every record and `null` where it is unknown.
2. Decide where it shows. The card face only gets it if it changes a decision. Otherwise it goes in details or the sheet.
3. Render "Not listed" for `null`. Update the profile's data-shape notes.

### Add a page (a new tab)
1. Is it really a destination? If it is a filter or a sub-section of an existing tab, add it there instead. Count the tabs: **5 at most** on phones.
2. With 4 or fewer tabs, add a tab. With 5, move the least-used destination and the new one behind **More** (see `SHELL.md` §3).
3. Copy an existing `<section class="view">` block, including its markers. Give it a new `id`, a `.view-title` with `tabindex="-1"`, and a one-line intro.
4. Add the tab item with an icon from the app's set and a label of one word (two at most).
5. Register the view with the router (the profile says where: a `VIEW_IDS` map, a `TABS` array, or nothing when the router discovers `.view` sections).
6. Make it deep-linkable (`#new-view`) and check that Back works.
7. Bump the service-worker cache version.

### Add a filter or sort
- 1–6 common choices go in chips above the list. Anything else goes in the Filters sheet.
- Items must carry the attribute the filter reads, so add it to the data for **every** item.
- Show the live count ("12 of 44") and a "Clear filters" action whenever a filter is on.

### Change the look
Only in the tokens or SHELL CSS, following `TOKENS.md`. Check both themes and
both widths with `ui-check`, and look at the screenshots.

## 3. Before every push

```bash
node docs/frontend-system/ui-check.cjs          # full: 360 + 390 px, light + dark
node docs/frontend-system/ui-check.cjs --quick  # 390 px dark, for data-only runs
```
- It must end with `ui-check: all passed`. `WARN` lines are allowed, and `FAIL` lines are not.
- It visits every tab plus the pages listed under `extraViews` in `ui-check.config.json` (deep links, detail sheets and extra HTML pages). **When you add a page or a detail view that no tab reaches, add it to `extraViews`** (`{"name":…, "hash":"#x"}`, `{"name":…, "click":[…]}` or `{"name":…, "path":"other.html"}`).
- Open two or three screenshots from the folder it prints and look at them. Check for overlapping text, empty sections and anything that looks wrong.
- If Playwright is not available on your machine, do the **manual minimum**: open the page at 390px wide in a browser, visit every tab, and confirm there is no sideways scroll and nothing is cut off. Then say in the CHANGELOG that `ui-check` was not run.
- Then the app's own rules: CHANGELOG and README entries, version or cache bump, and that app's guards (named in its profile).

## 4. When something breaks

| Symptom | Usual cause | Fix |
|---|---|---|
| page scrolls sideways | a table, long URL, fixed-width element or 11-column grid | wrap tables in `.table-scroll`; `overflow-wrap:break-word` on long text (never `anywhere` or `word-break:break-all`: inside tables and flex rows they let a column shrink to one letter wide); `minmax(0,1fr)` in grids |
| a title one word per line, a price sticking out of its card | a long value beside it set to `white-space: nowrap` or `flex: none` | let the value wrap; on phones wrap or stack the row (COMPONENTS → List row) |
| table text one letter per line | `overflow-wrap: anywhere` or `word-break: break-all` | `overflow-wrap: break-word`, plus a `min-width` on sentence columns |
| tab bar covers the last item | view missing bottom padding | `padding-bottom: calc(var(--tabbar) + env(safe-area-inset-bottom) + 32px)` |
| phone shows the old page | service-worker cache not bumped | bump the cache name in `sw.js` |
| blank page | JSON in the DATA block is invalid (trailing comma, smart quotes) | validate the JSON; the starter shows a notice instead of a blank page |
| filter misses a new item | new item lacks the `data-*` attribute | copy all attributes from an existing item |
| dark mode unreadable | raw colour in content | replace with a token |
