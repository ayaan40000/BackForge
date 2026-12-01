# TOKENS — the roles every app fills

Every app defines these **roles** as CSS custom properties in **one place**:
its tokens block or file. Components use only the roles. An app may use its
own variable names (HomeBase says `--text` where the starter says `--ink`).
Its `docs/APP-PROFILE.md` maps each name to the role.

## Colour roles

| Role | Starter name | Use |
|---|---|---|
| page background | `--bg` | behind everything; = `theme-color` |
| surface | `--surface` | cards, rows, sheets, tab bar |
| raised / pressed surface | `--surface-2` | `:active` state, nested panels, zebra rows |
| hairline | `--line` | borders, dividers (visible in both themes) |
| primary text | `--ink` | body and titles — ≥ 4.5:1 on `--bg` and `--surface` |
| secondary text | `--ink-2` | sub-lines, labels — ≥ 4.5:1 |
| tertiary text | `--ink-3` | stamps, footnotes only — ≥ 3:1, never for anything you must read to act |
| accent | `--accent` / `--accent-ink` / `--accent-soft` | the ONE brand action colour; ink = text on accent; soft = selected-tab pill |
| status | `--good` `--warn` `--bad` (+ `-soft` backgrounds) | meaning only, always paired with a word |

Rules:
- **One accent.** A second "brand" colour (HomeBase brass, HaulBoard marigold) is decoration for marks and the active tab bar, and never a second button colour.
- **Status colour never stands alone.** Write "Price cut" next to the amber, and "Grade A" next to the green.
- **Both themes are designed.** Dark is not inverted light: lift surfaces with lighter fills, not with shadows, and desaturate the accent a little.
- Check contrast for `--ink-2` on `--surface` in **both** themes. It is the one that most often fails.

## Type

| Token | Size | Use |
|---|---|---|
| `--fs-2xl` | 30px | one number that is the point of the screen (rare) |
| `--fs-xl` | 24px | view titles, stat values |
| `--fs-lg` | 19px | section titles, prices in rows |
| `--fs-md` | 16px | body, inputs (never below 16px for inputs) |
| `--fs-sm` | 14px | sub-lines, table cells, chips |
| `--fs-xs` | 12px | stamps, badge text, stat labels — the floor |

- Pick **one** family, two at most (display plus text), and pick it on purpose. System UI is a fine, fast choice. A web font must earn its download.
- Sentence case everywhere. Use uppercase eyebrows only where the label is a true category, never on every block.
- Use monospace for codes, IDs and true tabular data, not for labels. For numbers use `font-variant-numeric: tabular-nums`.
- Line length stays under about 70 characters (`max-width: 62ch` on paragraphs).

## Space, shape, motion

- Spacing scale on 4/8: `--sp-1 4` `--sp-2 8` `--sp-3 12` `--sp-4 16` `--sp-5 24` `--sp-6 32`. The page gutter is 16px on phones and grows on tablets.
- Radius by hierarchy, and nested radius ≤ parent radius: `--r-sm 8` (badges, inputs), `--r-md 12` (rows, stats), `--r-lg 18` (cards, sheets), `--r-pill` (chips, tabs, buttons).
- Elevation: two shadow steps at most (`--sh-1` cards, `--sh-2` sheets). In dark mode, rely on surface lightness instead.
- Motion: `--d-fast 120ms` (press), `--d-base 200ms` (open or select), with an ease-out curve. Animate only `transform` and `opacity`. Never use `transition: all`.
- Sizes: `--tap 44px`, `--appbar 56px`, `--tabbar 64px`.
