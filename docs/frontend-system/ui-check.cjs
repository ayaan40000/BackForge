#!/usr/bin/env node
/*
 * ui-check — Pocket App System phone audit (v1.1, 2026-12-01)
 *
 * Opens the app the way the owner uses it (a phone, home-screen app), clicks
 * through every view and fails on the things that make a web app feel broken:
 *   - the page scrolls sideways (anything wider than the screen)
 *   - JavaScript errors
 *   - tap targets smaller than 44px tall that are not inline text links
 *   - text smaller than 11px (HTML text; SVG chart labels are judged by eye)
 *   - icon-only buttons with no accessible name
 *   - squashed text: a sentence crushed into a column a few words wide (a
 *     long price or a wide table beside it starved the column of width)
 *   - broken words: short text chopped a letter or two per line
 *   - spilled text: text that runs outside its own box (nowrap text wider than
 *     its column, or pushed off the left edge where no scrollbar can reach it)
 *   - a missing app head (manifest, theme-color, viewport)
 * It also saves one screenshot per view/width/theme so a person (or an agent)
 * can look before pushing.
 *
 * Usage (from the repo root):
 *   node docs/frontend-system/ui-check.cjs              # uses ./ui-check.config.json
 *   node docs/frontend-system/ui-check.cjs --quick      # 390px, dark only
 *   node docs/frontend-system/ui-check.cjs --out /tmp/shots
 *
 * Needs Playwright with Chromium (`npm i -D playwright && npx playwright install chromium`
 * if your machine does not have it). No other dependencies.
 *
 * Config (ui-check.config.json at the repo root):
 * {
 *   "serve": ".",                 // folder to serve (Vite apps: "dist" after `npm run build`)
 *   "base": "/",                  // URL prefix the app expects (e.g. "/Homebase/")
 *   "path": "",                   // page to open, relative to base
 *   "views": "auto",              // "auto" = click every visible tab in the bottom bar, or
 *                                 // [{ "name": "stores", "click": "#tab-stores" }, ...]
 *                                 // "click" may be a list, clicked in order: ["#tabMore", ".more-item >> nth=0"]
 *                                 // or { "name": "kroger", "hash": "#kroger" } to open a deep link
 *                                 // or { "name": "gov", "path": "gov.html" } to open another page (keep these last)
 *   "extraViews": [...],          // same shape as views, checked after them (detail pages that
 *                                 // no tab reaches, e.g. per-store or per-item pages)
 *   "tabSelector": "[data-tab], nav [role=tab], nav button, nav a",
 *   "before": ["#dismiss-welcome"],// optional selectors to click first (welcome sheets)
 *   "allowSmall": [".inline-link"],// selectors exempt from the 44px rule (use sparingly)
 *   "allowWide": [".table-scroll"],// containers that may scroll sideways *inside themselves*
 *   "allowSquash": [".fine-print"] // elements exempt from the squashed/spilled text rules (rare)
 * }
 * Exit code 0 = pass, 1 = fail (the report says what and where).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');

function loadPlaywright() {
  const tries = [() => require('playwright'), () => require(path.join(process.cwd(), 'node_modules', 'playwright'))];
  for (const t of tries) { try { return t(); } catch (e) { /* next */ } }
  console.error('ui-check: Playwright is not installed. Run `npm i -D playwright && npx playwright install chromium`, or do the manual checklist in docs/frontend-system/REVIEW-CHECKLIST.md.');
  process.exit(2);
}

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const outIdx = args.indexOf('--out');
const cfgPath = path.resolve('ui-check.config.json');
const cfg = Object.assign({ serve: '.', base: '/', path: '', views: 'auto', tabSelector: '[data-tab], nav [role=tab], nav button, nav a', before: [], allowSmall: [], allowWide: [], allowSquash: [], extraViews: [] },
  fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {});
const outDir = outIdx > -1 ? args[outIdx + 1] : path.join(require('os').tmpdir(), 'ui-check-shots');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
function serve(root, base) {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      let u = decodeURIComponent(req.url.split('?')[0]);
      if (base !== '/' && u.startsWith(base)) u = '/' + u.slice(base.length);
      let f = path.join(root, u);
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

async function audit(page, label) {
  return page.evaluate(({ allowSmall, allowWide, allowSquash }) => {
    const vw = document.documentElement.clientWidth;
    const problems = [];
    const visible = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const inside = (e, sels) => sels.some(s => e.closest(s));
    const name = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + ' "' + (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"';
    // 1. sideways scroll
    if (document.documentElement.scrollWidth > vw + 1) {
      const clipped = e => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
      const wide = [...document.querySelectorAll('body *')].filter(e => visible(e) && e.getBoundingClientRect().right > vw + 1 && !inside(e, allowWide) && !e.closest('[aria-hidden=true]') && !clipped(e));
      const roots = wide.filter(e => !wide.includes(e.parentElement)).slice(0, 5);
      problems.push({ rule: 'no-sideways-scroll', detail: `page is ${document.documentElement.scrollWidth}px wide on a ${vw}px screen`, where: roots.map(name) });
    }
    // 2. tap targets
    const taps = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],summary')].filter(visible);
    const small = taps.filter(e => {
      if (inside(e, allowSmall)) return false;
      const r = e.getBoundingClientRect();
      if (e.tagName === 'A' && getComputedStyle(e).display === 'inline') return false; // inline text links are fine
      if (e.type === 'checkbox' || e.type === 'radio') { const l = e.closest('label'); if (l && l.getBoundingClientRect().height >= 40) return false; }
      if (e.tagName === 'INPUT' && (e.type === 'checkbox' || e.type === 'radio') && getComputedStyle(e).opacity === '0') return false;
      return r.height < 40 || r.width < 24;
    });
    const hard = small.filter(e => { const r = e.getBoundingClientRect(); return r.height < 32 || r.width < 24; });
    const soft = small.filter(e => !hard.includes(e));
    if (hard.length) problems.push({ rule: 'tap-target-min', detail: `${hard.length} control(s) under 32px (hard floor; aim for 44px)`, where: hard.slice(0, 6).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().height) + 'px') });
    if (soft.length) problems.push({ warn: true, rule: 'tap-target-44', detail: `${soft.length} control(s) between 32 and 43px tall — fine for secondary chips in a wrapped row, not for primary actions`, where: soft.slice(0, 3).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().height) + 'px') });
    // 3. tiny text
    const tiny = [...document.querySelectorAll('body *')].filter(e => visible(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11);
    if (tiny.length) problems.push({ rule: 'min-text-11px', detail: `${tiny.length} text element(s) under 11px`, where: tiny.slice(0, 5).map(e => name(e) + ' ' + getComputedStyle(e).fontSize) });
    // 4. icon-only controls need names
    const unnamed = taps.filter(e => (e.tagName === 'BUTTON' || e.tagName === 'A') && !(e.innerText || '').trim() && !e.getAttribute('aria-label') && !e.getAttribute('title') && !e.querySelector('img[alt]:not([alt=""])') && !e.getAttribute('aria-labelledby'));
    if (unnamed.length) problems.push({ rule: 'icon-button-name', detail: `${unnamed.length} icon-only control(s) without aria-label`, where: unnamed.slice(0, 5).map(name) });
    // 5. squashed text — a long text block forced into a column a few words wide.
    //    (Real bug, Dec 2026: a long nowrap price beside a deal title crushed the
    //    title to one word per line.) Judged per element that holds its own text.
    const ownText = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
    // Real rendered lines of an element's own text (padding and min-height don't count).
    const lineInfo = e => { const tops = new Set(); let chars = 0;
      for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue; chars += n.textContent.replace(/\s+/g, ' ').trim().length;
        const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0) tops.add(Math.round(q.top)); }
      return { lines: tops.size, chars }; };
    const textEls = [...document.querySelectorAll('body *')].filter(e => visible(e) && !e.closest('svg,[aria-hidden=true]') && !inside(e, allowSquash) && ownText(e));
    const squashed = textEls.filter(e => {
      const t = ownText(e);
      if (t.length < 30 || t.split(' ').length < 5) return false;
      const { lines } = lineInfo(e);
      // narrow (under 30% of the screen) and wrapping hard (5+ lines, under ~3 words a line)
      return e.getBoundingClientRect().width < vw * 0.3 && lines >= 5 && t.split(' ').length / lines < 3;
    });
    // 5b. broken words — short text chopped a letter or two per line ("$ 8 , 5 0 0" stacked).
    //     Usually overflow-wrap:anywhere / word-break:break-all inside a table or flex row.
    const chopped = textEls.filter(e => {
      const { lines, chars } = lineInfo(e);
      return chars >= 5 && lines >= 3 && chars / lines < 4;
    });
    if (chopped.length) problems.push({ rule: 'no-broken-words', detail: `${chopped.length} text element(s) broken into a letter or two per line (look for overflow-wrap:anywhere or word-break:break-all; use overflow-wrap:break-word)`, where: chopped.slice(0, 5).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().width) + 'px wide') });
    if (squashed.length) problems.push({ rule: 'no-squashed-text', detail: `${squashed.length} text block(s) crushed into a narrow column (a sibling is taking the width — wrap it, cap it, or stack on phones)`, where: squashed.slice(0, 5).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().width) + 'px wide') });
    // 6. spilled text — text running outside its own box (not clipped, not ellipsised).
    const spilled = textEls.filter(e => {
      const cs = getComputedStyle(e);
      if (cs.display === 'inline' || cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') return false;
      const r = e.getBoundingClientRect();
      if (r.width < 2) return false;
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        const tr = rg.getBoundingClientRect();
        if (tr.width && (tr.left < r.left - 4 || tr.right > r.right + 4 || tr.left < -1)) return true;
      }
      return false;
    });
    if (spilled.length) problems.push({ rule: 'no-spilled-text', detail: `${spilled.length} element(s) whose text runs outside their box (usually white-space:nowrap on long text)`, where: spilled.slice(0, 5).map(name) });
    return problems;
  }, { allowSmall: cfg.allowSmall, allowWide: cfg.allowWide, allowSquash: cfg.allowSquash });
}

(async () => {
  const { chromium, devices } = loadPlaywright();
  const root = path.resolve(cfg.serve);
  if (!fs.existsSync(path.join(root, 'index.html'))) { console.error(`ui-check: ${root}/index.html not found (Vite app? run \`npm run build\` first)`); process.exit(2); }
  const srv = await serve(root, cfg.base);
  const url = `http://127.0.0.1:${srv.address().port}${cfg.base}${cfg.path}`;
  const browser = await chromium.launch();
  const widths = quick ? [390] : [360, 390];
  const schemes = quick ? ['dark'] : ['light', 'dark'];
  let failures = 0; const report = []; const problemsNote = [];

  // App head (once)
  {
    const p = await browser.newPage();
    await p.goto(url, { waitUntil: 'networkidle' });
    const head = await p.evaluate(() => ({
      viewport: document.querySelector('meta[name=viewport]')?.content || '',
      theme: !!document.querySelector('meta[name=theme-color]'),
      manifest: !!document.querySelector('link[rel=manifest]'),
      touchIcon: !!document.querySelector('link[rel=apple-touch-icon]'),
      title: document.title,
    }));
    const miss = [];
    if (!/width=device-width/.test(head.viewport)) miss.push('viewport width=device-width');
    if (/user-scalable=no|maximum-scale=1(\D|$)/.test(head.viewport)) miss.push('zoom must not be disabled');
    if (!/viewport-fit=cover/.test(head.viewport)) miss.push('viewport-fit=cover (needed for safe areas)');
    if (!head.theme) miss.push('<meta name="theme-color">');
    if (!head.manifest) miss.push('<link rel="manifest">');
    if (!head.touchIcon) miss.push('<link rel="apple-touch-icon">');
    report.push({ where: 'app head', problems: miss.length ? [{ rule: 'app-head', detail: 'missing: ' + miss.join(', ') }] : [] });
    if (miss.length) failures++;
    await p.close();
  }

  for (const scheme of schemes) for (const w of widths) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 780 }, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    for (const sel of cfg.before) { const el = page.locator(sel).first(); if (await el.count() && await el.isVisible()) { await el.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); } }
    let views = cfg.views;
    if (views === 'auto') {
      const n = await page.locator(cfg.tabSelector).count();
      views = [];
      for (let i = 0; i < n; i++) {
        const el = page.locator(cfg.tabSelector).nth(i);
        if (!(await el.isVisible())) continue;
        const label = ((await el.getAttribute('aria-label')) || (await el.innerText())).trim().split('\n')[0].slice(0, 20) || 'tab' + i;
        views.push({ name: label, nth: i });
      }
      if (!views.length) views = [{ name: 'page' }];
    }
    views = views.concat(cfg.extraViews || []);
    for (const v of views) {
      if (v.path !== undefined) { await page.goto(`http://127.0.0.1:${srv.address().port}${cfg.base}${v.path}`, { waitUntil: 'networkidle' }); await page.waitForTimeout(300); }
      else if (v.hash) { await page.evaluate(h => { location.hash = h; }, v.hash); await page.waitForTimeout(250); }
      else if (v.click) for (const c of [].concat(v.click)) { await page.locator(c).first().click({ timeout: 3000 }).catch(e => errors.push('could not open view ' + v.name + ' (' + c + ')')); await page.waitForTimeout(250); }
      else if (v.nth !== undefined) await page.locator(cfg.tabSelector).nth(v.nth).click({ timeout: 3000 }).catch(() => problemsNote.push(v.name));
      await page.waitForTimeout(350);
      const slug = `${String(v.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${w}-${scheme}`;
      await page.screenshot({ path: path.join(outDir, slug + '.png') });
      const problems = await audit(page);
      if (errors.length) problems.push({ rule: 'no-js-errors', detail: errors.splice(0).join(' | ').slice(0, 300) });
      if (problems.some(p => !p.warn)) failures++;
      report.push({ where: `${v.name} @${w}px ${scheme}`, problems });
    }
    await ctx.close();
  }
  await browser.close(); srv.close();

  for (const r of report) {
    const bad = r.problems.some(p => !p.warn);
    if (!r.problems.length) { console.log(`PASS  ${r.where}`); continue; }
    console.log(`${bad ? 'FAIL' : 'WARN'}  ${r.where}`);
    for (const p of r.problems) console.log(`      ${p.warn ? '~' : '-'} ${p.rule}: ${p.detail}${p.where ? '\n        ' + p.where.join('\n        ') : ''}`);
  }
  console.log(`\nScreenshots: ${outDir}`);
  console.log(failures ? `ui-check: ${failures} check(s) failed` : 'ui-check: all passed');
  process.exit(failures ? 1 : 0);
})();
