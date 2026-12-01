# REVIEW-CHECKLIST — auditing an app's UI

Use this checklist when asked to "review the UI" or before a redesign. Score
each area **0 (broken), 1 (works, feels like a website) or 2 (feels like an
app)**. Write the result to `docs/UI-REVIEW-<yyyy-mm>.md` with screenshots
described in words, the score table, and a fix list ordered by priority.

Priority order (from UI UX Pro Max): accessibility → touch → performance →
style → layout → type/colour → motion → forms → navigation → data display.

## 1. First screen (open the installed app, 390×844)
- [ ] The first screen answers the app's one question with no scrolling.
- [ ] There is no banner, hero paragraph or marketing line above the content.
- [ ] The data stamp is visible but small (one line).

## 2. Navigation
- [ ] There is a bottom tab bar with 5 or fewer tabs, each with an icon and a label of 12px or more, and every tab is visible without scrolling.
- [ ] The active tab is shown with colour **and** a shape.
- [ ] `#hash` deep links open the right view, Back works, and each tab remembers its scroll position.

## 3. Layout and touch
- [ ] There is no sideways page scroll at 360px or 390px (`ui-check`).
- [ ] No text is squashed into a narrow column, broken a letter per line, or running outside its box. Look at the row with the **longest** value in the data, not a typical one (`ui-check`: no-squashed-text, no-broken-words, no-spilled-text).
- [ ] Tap targets are 44px or more (chips 40px or more), with 8px or more between them.
- [ ] Safe areas are respected: nothing sits under the notch or the home indicator, and the last item clears the tab bar.
- [ ] Every tappable element gives press feedback.

## 4. Type and colour
- [ ] Body text is 16px, nothing is under 12px except tab labels and badges (11px or more), and inputs are 16px.
- [ ] There is no wall of ALL-CAPS or monospace labels, and numbers use tabular figures.
- [ ] There is one accent, and status colour always comes with a word.
- [ ] Both themes are checked (or the app is declared dark-only), with contrast of 4.5:1 or more for primary and secondary text.

## 5. Content density
- [ ] Card faces have a title, one key line, at most 2 badges and one action.
- [ ] Long paragraphs are clamped or moved to About, FAQ or details.
- [ ] Empty, missing and stale states are written in words.

## 6. App-ness
- [ ] The head tags are complete (`SHELL.md` §1), and the manifest is standalone with correct icons.
- [ ] The status-bar colour matches the app bar in both themes.
- [ ] It works offline (it reloads with the network off), and the service worker cache is versioned.
- [ ] Zoom is not disabled, focus is visible, and reduced motion is respected.

## 7. Maintainability
- [ ] SHELL, DATA and VIEW zones are marked, and the data runs touch only DATA.
- [ ] `docs/APP-PROFILE.md` exists and is current.
- [ ] `ui-check.config.json` exists, and `ui-check` passes.
