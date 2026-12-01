# BackForge — UI review, Dec 1, 2026

Reviewed on a 390×844 and a 360px phone viewport, light and dark, against
`docs/frontend-system/REVIEW-CHECKLIST.md`. BackForge is the most finished of
the four apps: five icon tabs, glass tokens, both themes, and sheets with safe
areas. It scores 2 (app-like) on navigation, type, colour and app-ness.

## What was wrong

| Area | Before | Why it hurt |
|---|---|---|
| Layout | 0 | **Every screen scrolled sideways.** The Today check-in's 0–10 pain scale (`repeat(11, 1fr)` with square, min-40px buttons) needed about 423px, so the page was 459px wide on a 390px phone. The "9" and "10" buttons were cut off, and the first-run welcome sheet centred itself on the too-wide page, so its text ran off the right edge. |
| Touch | 1 | The Live "Custom" duration slider was a 16px-tall target, and "Why this workout?" was a 33px summary. |

## What changed (v4.8.5)

- Pain scale: `repeat(11, minmax(0, 1fr))` with 44px-tall buttons (2px gaps under 380px), so all 11 fit a 320px phone. The welcome sheet and tab bar are back inside the screen.
- Range inputs and the `details.more` summaries are at least 44px.
- `ui-check` passes on all 5 tabs at 360 and 390px, light and dark. `npm test` passes (48/48).

## Next steps

- On Today at 360px, the "Change time or adjust" and "See moves" links wrap onto two lines. They could become one secondary button row.
