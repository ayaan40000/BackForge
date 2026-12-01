# COMPONENTS — the parts list

Snippets use the starter's token names and classes. In an existing app, use
**its** classes (listed in its `docs/APP-PROFILE.md`) and keep the behaviour
rules here. Before you invent a new component, check whether one of these
fits. Most new content is a card, a row or a stat.

## Choosing

| You have… | Use |
|---|---|
| a list of things to compare (homes, cars, deals) | **list rows**; tap a row to open a **detail sheet** |
| a few headline numbers | **stat tiles** (2 across on phones, 4 on tablets) |
| one recommendation with reasons | **card** with title, one-line reason, at most 2 badges, and an action |
| ways to narrow a list | **filter chips** (≤ 6 visible) plus a **Filters sheet** for the rest |
| a wide table | **table-scroll**, or a table on desktop and rows on phones |
| a long explanatory paragraph | **clamp** to 3 lines with "Show more", or move it to an About or FAQ view |
| a warning that changes a decision | **notice** (with a word, not only colour) |
| nothing to show | **empty state** that says why and what to do next |

## Card

```html
<article class="card stack">
  <h3 class="row-title">2021 Kia Forte LXS</h3>
  <p class="row-sub">$5,500 · 83,641 mi · Webster</p>
  <p><span class="badge good">Grade A</span> <span class="badge warn">Price cut</span></p>
  <a class="btn primary" href="…">Open listing</a>
</article>
```
Face = title, one key line, **≤ 2 badges**, **one** primary action. Everything else goes in `<details>` or the detail sheet.

## List row

```html
<button class="row" type="button" data-id="a1">
  <span class="row-main"><p class="row-title">16919 Midnight Dawn Dr</p>
    <p class="row-sub">Richmond <span class="badge good">New</span></p></span>
  <span class="row-end"><b>$259,900</b><span class="row-sub">Score 70</span></span>
</button>
```
- The whole row is the tap target (64px or more). The title truncates with an ellipsis.
- A short number on the right ("$259,900") may stay on one line. A value that data runs write and that can grow ("$5 off $25+ / $10 off $40+ (Sat)", "$284,990 → $269,990 · −$15,000") must be allowed to wrap. Give the row `flex-wrap: wrap`, give the main column a basis (`flex: 1 1 13em`) and give the end column `margin-left: auto`, so that on a phone a long value drops to its own line instead of squeezing the title to one word per line. Never put `white-space: nowrap` on data-written text unless it is also capped with `max-width` and `text-overflow: ellipsis`.
- Use `<a class="row" href>` when the row navigates and `<button>` when it opens a sheet.

## Stat tile

```html
<div class="stats"><div class="stat"><p class="stat-label">Median price</p><p class="stat-value">$280,000</p></div>…</div>
```
Use 2–4 tiles. The label is in sentence case at 12px or more, and the value uses tabular numbers. Do not use a sideways-scrolling strip for fewer than 6 values. If you must have one, give it `scroll-padding-inline` equal to the gutter so the first tile never sits flush against the edge.

## Filter chips

```html
<div class="chips" role="group" aria-label="Area">
  <button class="chip" aria-pressed="true">All</button><button class="chip" aria-pressed="false">Richmond</button>
</div>
```
Chips are at least 40px tall and toggle with `aria-pressed`. A single row may scroll sideways *inside itself*. Next to the list, always show a live count: "12 of 252" with `aria-live="polite"`.

## Badge

`<span class="badge good|warn|bad">Word</span>`, at 12px or more. The text says the meaning. Badges are not buttons. If a badge filters something, it is a chip, and chips are 40px or more.

## Table

```html
<div class="table-scroll" role="region" aria-label="Price compare" tabindex="0"><table>…</table></div>
```
On a phone, prefer list rows. When a table must stay, wrap it so that only the table scrolls, never the page. Keep the first column short. Columns that hold sentences (notes, next steps, verdicts) get a `min-width` of about 8–13em so the table scrolls inside its box rather than squeezing them. Use `overflow-wrap: break-word`, never `anywhere` or `word-break: break-all`, because those let a table shrink a column to one letter wide.

## Clamp (long paragraphs)

```html
<p class="clamp" id="note">Long run note…</p><button class="clamp-btn" aria-controls="note" aria-expanded="false">Show more</button>
```

## Notice

`<p class="notice">Listings sell fast; a car shown here may already be gone.</p>` This sits inside a view, never as a page-wide banner. Use one per view at most.

## Empty state

`<div class="empty"><b>No homes match</b>Clear filters to see all 252.</div>` Always say why the list is empty and what to do next. If the emptiness is the real data ("Stafford has zero in-band homes"), say so plainly.

## Sheet

See `SHELL.md` §4. Use it for detail views, the Filters panel and the "More" menu.

## Buttons

`.btn` (secondary) and `.btn.primary` (one per view section) are 44px or more. A label says what happens: "Open listing", "Copy list", "Add to my list", and never "Submit" or "Click here". A loading state keeps the label and adds "…".

## Icons

Use one outline family (24px grid, 1.8px stroke, round caps) as inline SVG with `aria-hidden="true"` next to visible text. An icon-only button carries an `aria-label`. **No emoji as icons**, including ✓ ▾ ↗ arrows in labels where an SVG or plain words would do.
