# SHELL — the app frame

The shell is everything that is not content: the head, app bar, tab bar,
view switching, sheets and the offline worker. The owner should never notice
it. `starter/index.html` implements all of it, so copy from there.

## 1. Head tags (all required — `ui-check` fails without them)

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#LIGHT_BG" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#DARK_BG"  media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">          <!-- dark-only app: "dark" -->
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default"> <!-- dark-only app: "black" -->
<meta name="apple-mobile-web-app-title" content="ShortName">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">  <!-- 180×180 PNG, opaque -->
```

- **Never** put `maximum-scale=1` or `user-scalable=no` in the viewport tag. Zoom stays on.
- `viewport-fit=cover` is what makes `env(safe-area-inset-*)` work. Without it the tab bar sits under the iPhone home indicator.
- `theme-color` sets the colour of the phone's status bar, and the Android or Edge title bar, in the installed app. Set it to the app-bar background. An app that has its own theme toggle should update the meta tag when the toggle changes.
- Manifest: `display: "standalone"`, `start_url` and `scope` relative to the site (`"./"` on GitHub Pages project sites, because the repo name is in the path and is **case-sensitive**), `background_color` = splash colour, plus an SVG or 192/512 PNG icon and a maskable one.

## 2. Page skeleton

```
┌──────────────────────────────┐  ← status bar (theme-color)
│ App bar 56px  [title][stamp][⋯] │  sticky, top safe-area padding
├──────────────────────────────┤
│                              │
│  .view (one visible)         │  padding: 16px sides,
│  title → content             │  bottom = tabbar + safe area + 32px
│                              │
├──────────────────────────────┤
│ ⌂ Home  ⌕ Explore  …  ≡ More │  tab bar 64px + safe area, fixed
└──────────────────────────────┘
```

- **App bar.** Holds the app name or the view title, a one-line data stamp ("As of Nov 30"), and at most two icon buttons (theme, help). It is 56px tall and sticky. It is not a hero: there is no tagline and no paragraph.
- **Views.** One `<section class="view">` per tab. Only one is visible at a time (`hidden` on the others). Each starts with a `.view-title` that has `tabindex="-1"`, so focus can move there when the tab changes.
- **Bottom padding.** Every scroll container leaves room for the fixed tab bar: `calc(var(--tabbar) + env(safe-area-inset-bottom) + 32px)`.

## 3. Bottom tab bar

- 3–5 destinations. Each has a 24px outline SVG icon (one family, 1.8px stroke) and a label of 12px or more. No emoji.
- Mark the active tab with `aria-current="page"`, or `aria-selected="true"` on a `role="tab"` bar. Show it with both colour and a shape (a pill behind the icon, or a bar), never colour alone.
- **More than five destinations:** keep the four most-used tabs, and make the fifth **More**, which opens a sheet listing the rest with icons. When a destination behind More is open, More shows as active.
- Use the same order on every screen and never hide the bar inside a view. On a detail overlay it is fine to cover it with the overlay.
- Tabs are deep-linkable: `#explore` opens Explore, and Back returns to the previous tab. Remember the scroll position per tab.
- Desktop (900px+): the same items may render as a sticky top segmented bar.

## 4. Sheets (overlays from the bottom)

Use a native `<dialog class="sheet">` opened with `showModal()`. Rules:
`max-height: 88dvh`, inner scroll with `overscroll-behavior: contain`, a
grab handle, a visible Close button (Esc and a backdrop tap also close it),
focus returns to the button that opened it, and bottom padding includes the
safe area. Its width is `100%` up to 560px. **Never** give it a fixed pixel
width, because a sheet wider than the screen pushes the whole page sideways.

## 5. Theme

- By default the app follows the phone (`prefers-color-scheme`). A theme button, if there is one, stores an override (`localStorage`) and sets `data-theme="light|dark"` on `<html>` **before first paint**, with a tiny inline script in the head.
- A dark-only app (HomeBase) declares `color-scheme: dark` and both theme-color tags use the dark background.

## 6. Offline and freshness

- `sw.js` serves pages and data **network-first**, so a fresh board wins and the cache is only a fallback. Icons may be cache-first.
- The cache name carries a version (`app-v3`). **Bump it whenever the shell or page structure changes**, otherwise phones keep the old frame.
- The data stamp is always visible (app bar or footer). If the data is older than its cadence (a weekly board older than 8 days), say so in words ("Last run Nov 18 — a run was missed").

## 7. Touch polish (put these in the base CSS)

```css
html{-webkit-text-size-adjust:100%}
body{-webkit-tap-highlight-color:transparent;overflow-x:hidden}
button,a,[role=tab]{touch-action:manipulation}
input,select,textarea{font-size:16px}           /* stops iOS zoom on focus */
.thing:active{background:var(--surface-2)}      /* every tappable gives press feedback */
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
```

`body{overflow-x:hidden}` is only a safety net. It hides the symptom and does
not fix the cause. `ui-check` measures the real page width, so fix the
element it names.
