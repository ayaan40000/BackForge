// Progress: Week · Trends · Body · Posture · Health.
import { html, useState, useEffect } from '../../vendor/htm-preact.mjs';
import { HelpFor } from './learn.js';
import { Icon } from '../ui/icons.js';
import { Seg, LineChart, Bars, fmtNum, Ring } from '../ui/kit.js';
import { state, importHealth, update } from '../store.js';
import { weekScore } from '../engine/daily.js';
import { coach } from '../engine/nutrition.js';
import { metricHistory, change, METRIC } from '../engine/landmarks.js';
import { WeighIn } from './food.js';
import { GradeTag } from './measure.js';
import * as media from '../media.js';
import { ctx, series, dayLabels, mean, sd, insights, healthDays, lib, hasHealth } from '../data.js';
import { gate, weeklySessions, exerciseResponse, streak } from '../engine/progress.js';
import { dayStr, addDays, daysBetween, weekday } from '../engine/dates.js';
import { route, go } from '../router.js';

export function Progress() {
  const seg = route().parts[1] || 'week';
  return html`<header class="screen-head"><div><div class="sub">Training, body, posture, health</div><h1>Progress</h1></div><${HelpFor} screen="progress" /></header>
  <div style="position:sticky;top:8px;z-index:4;margin-bottom:16px"><${Seg} fit label="Progress sections" value=${seg} onChange=${v => go('/progress/' + v, { replace: true })} options=${[['week', 'Week'], ['overview', 'Trends'], ['body', 'Body'], ['posture', 'Posture'], ['health', 'Health']]} /></div>
  ${seg === 'week' ? html`<${Week} />` : seg === 'overview' ? html`<${Overview} />` : seg === 'health' ? html`<${Health} />` : seg === 'body' ? html`<${Body} />` : html`<${Posture} />`}`;
}

function Heatmap() {
  const S = state(), byDay = {};
  for (const l of S.log) byDay[l.date] = Math.max(byDay[l.date] || 0, l.kind === 'micro' || l.kind === 'repair' || l.kind === 'winddown' ? 1 : (l.mins || 20) >= 30 ? 3 : 2);
  const weeks = 17, t = dayStr(), start = addDays(t, -weekday(t) - (weeks - 1) * 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => { const d = addDays(start, i); return d > t ? null : { d, l: byDay[d] || 0 }; });
  const active = Object.keys(byDay).filter(d => daysBetween(d, t) < weeks * 7).length;
  return html`<section class="card glass"><div class="row between"><div class="kicker">Consistency · 17 weeks</div><span class="caption">${active} active days</span></div>
    <div class="heat mt-3" role="img" aria-label=${`${active} active days in the last 17 weeks`}>${cells.map(c => html`<i data-l=${c ? c.l : 0} style=${c ? '' : 'visibility:hidden'} title=${c?.d}></i>`)}</div>
    <div class="legend mt-2"><span><i style="background:var(--c-surface-2)"></i>Rest</span><span><i style="background:color-mix(in oklab,var(--viz-sess) 35%,var(--c-surface-2))"></i>Micro</span><span><i style="background:var(--viz-sess)"></i>Full</span></div></section>`;
}

function Overview() {
  const S = state(), c = ctx(), g = gate(c), [n, setN] = useState(30);
  const pain = Array.from({ length: n }, (_, i) => { const d = addDays(dayStr(), i - n + 1); return S.checkins.find(x => x.date === d)?.pain ?? null; });
  const wk = weeklySessions(c, 12), resp = exerciseResponse(c);
  const helps = Object.entries(resp).filter(([, v]) => v.verdict === 'helps').sort((a, b) => a[1].dAvg - b[1].dAvg).slice(0, 3);
  const watch = Object.entries(resp).filter(([, v]) => v.verdict === 'watch').slice(0, 2);
  const ins = insights();
  return html`<div class="grid-2"><div class="col">
    <section class="card glass"><div class="row between"><div class="kicker">Pain trend</div><${Seg} label="Range" value=${n} onChange=${setN} options=${[[14, '14 d'], [30, '30 d'], [90, '90 d']]} /></div>
      <${LineChart} data=${pain} labels=${dayLabels(n)} color="var(--viz-pain)" lo=${0} hi=${10} avg label=${`Pain over ${n} days, 0 to 10 scale`} />
      <p class="caption">Fixed 0–10 scale. Thick line = 7-day average.</p></section>
    <${Heatmap} />
    <section class="card glass"><div class="kicker">Sessions per week</div><${Bars} data=${wk} labels=${wk.map((_, i) => (i === 11 ? 'now' : `-${11 - i}w`))} label="Sessions per week, last 12 weeks" goal=${5} refLabel="goal 5" /></section>
  </div><div class="col">
    <section class="card glass"><div class="row between"><div class="kicker">Progression gate · 14 days</div><span class=${`tag ${g.ready ? 'good' : g.status === 'hold' ? 'warn' : ''}`}>${g.label}</span></div>
      <div class="list mt-3">
        <div><span class="grow t">Average pain ≤ 3</span><span class=${g.avgPain != null && g.avgPain <= 3 ? 'tag good' : 'tag'}>${g.avgPain ?? '—'}</span></div>
        <div><span class="grow t">8+ sessions</span><span class=${g.sessions >= 8 ? 'tag good' : 'tag'}>${g.sessions}</span></div>
        <div><span class="grow t">5+ check-ins (enough signal)</span><span class=${g.checkins >= 5 ? 'tag good' : 'tag'}>${g.checkins}</span></div>
      </div><p class="caption mt-2">Pain earns the next band level — the calendar never does.</p></section>
    ${ins.length > 0 && html`<section class="card glass"><div class="kicker mb-3">What your data says</div>${ins.map(i => html`<div class="row mb-3" style="align-items:flex-start"><span class="glyph"><${Icon} n=${i.icon} s=${20} /></span><div><div class="headline" style="font-size:15px;line-height:21px">${i.text}</div><div class="caption">n = ${i.n}${i.early ? ' · early signal' : ''} · association, not proof</div></div></div>`)}</section>`}
    <section class="card glass"><div class="kicker mb-3">What the coach has learned</div>
      ${helps.length + watch.length === 0 ? html`<p class="callout">It needs a check-in the day of a session and the morning after, twice per move. Keep logging.</p>` : html`<div class="list">
        ${helps.map(([id, v]) => html`<div><span class="tag good">Helps</span><span class="grow t">${lib().get(id)?.name || id}</span><span class="caption">${v.dAvg.toFixed(1)} next day</span></div>`)}
        ${watch.map(([id, v]) => html`<div><span class="tag warn">Watch</span><span class="grow t">${lib().get(id)?.name || id}</span><span class="caption">+${v.dAvg.toFixed(1)} next day</span></div>`)}</div>`}</section>
  </div></div>`;
}

function Health() {
  const q = route().query, S = state();
  const [msg, setMsg] = useState(null);
  const onFile = async e => { const f = e.target.files?.[0]; if (!f) return; try { const r = importHealth(await f.text()); setMsg(`Imported ${Object.keys(r.days).length} days${r.skipped ? `, skipped ${r.skipped} bad rows` : ''}.`); } catch (err) { setMsg('Could not import: ' + err.message); } };
  const importer = html`<section class="card glass"><div class="kicker">Sync with Muse · Health Connect</div>
    <p class="callout mt-2">Muse reads Google Fit / Samsung Health through Health Connect and hands you one file. Import it here — read-only, nothing leaves this device.</p>
    <label class="btn primary mt-3"><${Icon} n="sync" s=${18} /> Import sync file<input type="file" accept="application/json,.json" hidden onChange=${onFile} /></label>
    ${msg && html`<p class="caption mt-2">${msg}</p>`}
    ${S.health?.lastSyncAt && html`<p class="caption mt-2">Last sync ${new Date(S.health.lastSyncAt).toLocaleString()} · ${S.health.meta?.source || ''}</p>`}</section>`;
  if (!hasHealth()) return html`<div class="grid-2"><div class="col">${importer}</div><div class="col"><section class="card glass-thin"><p class="callout">No health data yet. Try <a href="#/you">demo data</a> to see this page full.</p></section></div></div>`;
  const N = 30, L = dayLabels(N);
  const rhr = series('restingHr', N), hrv = series('hrvMs', N), steps = series('steps', N);
  const band = a => { const m = mean(a), s = sd(a); return m != null && s != null ? [m - s, m + s] : null; };
  const sl = Array.from({ length: 14 }, (_, i) => { const d = healthDays()[addDays(dayStr(), i - 13)] || {}; return [d.sleepDeepMin || 0, d.sleepRemMin || 0, d.sleepLightMin || 0, d.sleepAwakeMin || 0].map(x => x / 60); });
  const z2w = Array.from({ length: 12 }, (_, w) => series('zone2Min', 7, addDays(dayStr(), -(11 - w) * 7)).reduce((a, b) => a + (b || 0), 0));
  const wo = Object.entries(healthDays()).flatMap(([d, r]) => (r.workouts || []).map(w => ({ d, ...w }))).sort((a, b) => (a.d < b.d ? 1 : -1)).slice(0, 6);
  const focus = q.m;
  return html`<div class="grid-2"><div class="col">
    <section class="card glass" style=${focus === 'steps' ? 'outline:2px solid var(--viz-steps)' : ''}><div class="row between"><div class="kicker" style="color:var(--viz-steps)">Steps · 30 days</div><span class="caption">avg ${fmtNum(mean(steps))}</span></div><${Bars} data=${steps.map(v => v || 0)} colors=${['var(--viz-steps)']} labels=${L} label="Daily steps, 30 days" goal=${7000} refLabel="7k goal" /></section>
    <section class="card glass" style=${focus === 'sleep' ? 'outline:2px solid var(--viz-sl-rem)' : ''}><div class="kicker">Sleep stages · 14 nights</div><${Bars} data=${sl} colors=${['var(--viz-sl-deep)', 'var(--viz-sl-rem)', 'var(--viz-sl-light)', 'var(--viz-sl-awake)']} labels=${dayLabels(14)} label="Hours of deep, REM, light sleep and awake time per night" />
      <div class="legend"><span><i style="background:var(--viz-sl-deep)"></i>Deep</span><span><i style="background:var(--viz-sl-rem)"></i>REM</span><span><i style="background:var(--viz-sl-light)"></i>Light</span><span><i style="background:var(--viz-sl-awake)"></i>Awake</span></div></section>
    <section class="card glass"><div class="kicker" style="color:var(--viz-z2)">Zone 2 minutes per week</div><${Bars} data=${z2w} colors=${['var(--viz-z2)']} labels=${z2w.map((_, i) => (i === 11 ? 'now' : `-${11 - i}w`))} label="Zone 2 minutes per week" goal=${150} refLabel="150 min" /><p class="caption">Counts logged workouts in your Zone 2 band only — a floor, not a total.</p></section>
  </div><div class="col">
    <section class="card glass" style=${focus === 'rhr' ? 'outline:2px solid var(--viz-rhr)' : ''}><div class="kicker" style="color:var(--viz-rhr)">Resting heart rate · bpm</div><${LineChart} data=${rhr} labels=${L} color="var(--viz-rhr)" band=${band(rhr)} label="Resting heart rate, 30 days, with your normal range" /><p class="caption">Shaded = your 30-day normal range (mean ± 1 SD). Lower over time usually means fitter.</p></section>
    <section class="card glass" style=${focus === 'hrv' ? 'outline:2px solid var(--viz-hrv)' : ''}><div class="kicker" style="color:var(--viz-hrv)">Heart-rate variability · ms</div><${LineChart} data=${hrv} labels=${L} color="var(--viz-hrv)" band=${band(hrv)} label="HRV, 30 days, with your normal range" /><p class="caption">Below your range after a hard day or a short night is normal; it's a nudge, not a verdict.</p></section>
    ${wo.length > 0 && html`<section class="card glass"><div class="kicker mb-3">Recent workouts (Health Connect)</div><div class="list">${wo.map(w => html`<div><span class="glyph" style="color:var(--viz-z2)"><${Icon} n=${w.type.includes('BackForge') ? 'live' : 'z2'} s=${20} /></span><span class="grow"><span class="t">${w.type}</span><br/><span class="d">${new Date(w.d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · ${w.min} min${w.avgHr ? ` · avg ${w.avgHr} bpm` : ''}</span></span></div>`)}</div></section>`}
    ${importer}
  </div></div>`;
}

function Body() {
  const S = state(), N = 120, today = dayStr(), c = coach(S, today);
  const days = Array.from({ length: N }, (_, i) => addDays(today, i - N + 1)), by = Object.fromEntries(c.series.map(x => [x.date, x]));
  const scale = days.map(d => by[d]?.scale ?? null), trend = days.map(d => by[d]?.trend ?? null), wl = dayLabels(N);
  const first = c.series.find(x => x.scale != null), now = c.series.at(-1);
  const D = 42, dl = dayLabels(D), dd = days.slice(-D);
  const expBy = Object.fromEntries(c.exp.series.map(x => [x.date, x.tdee]));
  const eaten = dd.map(d => (c.intake[d]?.complete ? c.intake[d].kcal : null)), burn = dd.map(d => expBy[d] ?? null);
  const waist = (S.waist || []).slice(-16);
  const [wcm, setW] = useState('');
  const prot = Array.from({ length: 28 }, (_, i) => { const d = addDays(today, i - 27); return c.intake[d]?.source === 'log' ? Math.round(c.intake[d].p) : S.protein?.[d] ?? null; });
  const floor = S.nutrition?.targets?.p || (c.kgNow ? Math.round(c.kgNow * 1.6) : null);
  return html`<div class="grid-2"><div class="col">
    <section class="card glass"><div class="row between"><div class="kicker" style="color:var(--viz-weight)">Weight · 120 days</div>${now && first && html`<span class="caption">${now.trend.toFixed(1)} kg · ${(now.trend - first.trend > 0 ? '+' : '') + (now.trend - first.trend).toFixed(1)} since ${new Date(first.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>`}</div>
      ${scale.some(v => v != null) ? html`<${LineChart} data=${scale} trend=${trend} labels=${wl} color="var(--viz-weight)" dots label="Weigh-ins over 120 days with the trend weight" /><p class="caption">Dots = weigh-ins (scale and Health Connect). Line = trend weight.${c.weekChange != null ? ` This week: ${c.weekChange > 0 ? '+' : ''}${c.weekChange.toFixed(2)} kg.` : ''}</p>` : html`<p class="callout">No weigh-ins yet.</p>`}
      <div class="mt-3"><${WeighIn} compact /></div></section>
    <section class="card glass"><div class="row between"><div class="kicker">Eaten vs burned · 6 weeks</div><a class="caption" href="#/food/coach">Coach</a></div>
      ${eaten.some(v => v != null) ? html`<${LineChart} data=${eaten} trend=${burn} labels=${dl} color="var(--c-accent)" dots label="Calories eaten per logged day, with estimated expenditure as a line" /><p class="caption">Dots = calories eaten (fully logged days). Line = your measured expenditure (${fmtNum(c.exp.tdee)} kcal now).</p>`
        : html`<p class="callout">Log food in the Food tab and this shows how eating compares with what you burn.</p><a class="btn ghost mt-3" href="#/food">Open Food</a>`}</section>
    <${PhotoTimeline} c=${c} />
  </div><div class="col">
    <section class="card glass"><div class="kicker">Waist · weekly</div>${waist.length > 1 ? html`<${LineChart} data=${waist.map(x => x.cm)} labels=${waist.map(x => new Date(x.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))} color="var(--viz-weight)" dots label="Waist in cm" />` : html`<p class="callout mt-2">${waist.length ? `${waist[0].cm} cm on ${waist[0].date}. ` : ''}One number a week, at the navel, relaxed, after breathing out.</p>`}
      <div class="row mt-3" style="gap:8px"><input type="number" inputmode="decimal" step="0.5" min="40" max="200" placeholder="cm" aria-label="Waist in centimetres" value=${wcm} onInput=${e => setW(e.target.value)} style="max-width:140px" /><button class="btn ghost" onClick=${() => { const v = parseFloat(wcm); if (!(v > 40 && v < 200)) return; update(x => { x.waist = (x.waist || []).filter(w => w.date !== today); x.waist.push({ date: today, cm: v }); }); setW(''); }}>Save waist</button></div></section>
    <section class="card glass"><div class="row between"><div class="kicker">Protein · 28 days</div>${floor && html`<span class="caption">target ${floor} g</span>`}</div>${prot.some(v => v != null) ? html`<${Bars} data=${prot.map(v => v || 0)} colors=${['var(--c-good)']} labels=${dayLabels(28)} goal=${floor} refLabel="target" label="Protein grams per day" />` : html`<p class="callout">No protein logged yet.</p>`}</section>
  </div></div>`;
}

/** Progress photos next to the trend weight on the day they were taken. */
function PhotoTimeline({ c }) {
  const S = state(), caps = (S.posture?.captures || []).filter(x => x.status !== 'discarded' && Object.keys(x.views || {}).length).slice(-6).reverse();
  const [urls, setUrls] = useState({});
  useEffect(() => { (async () => { const o = {}; for (const x of caps) { const id = x.views.front || x.views['side-right'] || x.views['side-left'] || x.views.back; o[x.id] = await media.url(id).catch(() => null); } setUrls(o); })(); }, [caps.length]);
  const kgOn = d => { const pts = c.series.filter(x => x.date <= d); return pts.at(-1)?.trend ?? null; };
  return html`<section class="card glass"><div class="row between"><div class="kicker">Progress photos</div><a class="caption" href="#/checkup/photos">Photo check</a></div>
    ${caps.length ? html`<div class="thumbs mt-3">${caps.map(x => html`<a href="#/checkup/photos" class="thumb">${urls[x.id] ? html`<img src=${urls[x.id]} alt=${'Photo set ' + x.date} loading="lazy" />` : html`<span class="caption">${Object.keys(x.views).length} photos</span>`}<span class="caption">${new Date(x.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}${kgOn(x.date) ? ` · ${kgOn(x.date).toFixed(1)} kg` : ''}</span></a>`)}</div>`
      : html`<p class="callout mt-2">The four posture photos double as progress photos. Take a set every 4 weeks — same spot, same light — and they line up here with your weight.</p><a class="btn ghost mt-3" href="#/checkup/photos">Take photos</a>`}</section>`;
}

/** The integrated weekly review: every pillar, this week vs last, and what to lift next. */
function Week() {
  const S = state(), today = dayStr(), w = weekScore(S, today), n = w.now, p = w.prev, c = w.coach;
  const tr = k => { const s = c.series, a = s.find(x => x.date === addDays(today, -7 * k)), b = s.find(x => x.date === addDays(today, -7 * (k + 1))); return a && b ? a.trend - b.trend : null; };
  const f1 = (v, d = 0) => (v == null ? '—' : typeof v === 'number' ? v.toFixed(d) : v);
  const rows = [
    ['Sessions', n.sessions, p.sessions, 'up'], ['Active minutes', n.minutes, p.minutes, 'up'], ['Posture blocks', n.posture, p.posture, 'up'],
    ['Average pain', n.avgPain, p.avgPain, 'down', 1], ['Days food logged', n.foodDays, p.foodDays, 'up'], ['Average calories', n.avgKcal, p.avgKcal, null],
    ['Protein target days', n.proteinHit, p.proteinHit, 'up'], ['Trend weight change (kg)', tr(0), tr(1), c.profile.goal === 'gain' ? 'up' : c.profile.goal === 'lose' ? 'down' : null, 2],
    ['Steps / day', n.steps, p.steps, 'up'], ['Sleep (h)', n.sleepH, p.sleepH, 'up', 1],
  ];
  const caps = S.posture?.captures || [];
  const ms = ['cva', 'fsa', 'pelvicTilt', 'upperBack'].map(id => ({ id, h: metricHistory(caps, id) })).filter(x => x.h.length >= 2);
  const tips = { train: 'Book five sessions in your calendar — even 10-minute ones count.', posture: 'Add the 8-minute posture block after your main session.', fuel: 'Log breakfast first thing; protein at every meal.', body: 'Stay with your targets — the trend needs two steady weeks to read.', recover: 'Protect sleep, and use the wind-down on high-pain evenings.' };
  return html`<div class="grid-2"><div class="col">
    <section class="card glass"><div class="row" style="gap:18px;align-items:center">
      <${Ring} value=${w.overall ?? 0} size=${108} stroke=${10} color="var(--c-accent)" label=${`Week score ${w.overall ?? 'not enough data'}`}><b style="font-size:30px">${w.overall ?? '–'}</b><small>week</small></${Ring}>
      <div style="min-width:0"><div class="kicker">Last 7 days</div><div class="title2 mt-1">${w.overall == null ? 'Building your baseline' : w.overall >= 80 ? 'A strong week' : w.overall >= 55 ? 'Solid — one thing to lift' : 'Restart small'}</div><p class="caption mt-1">Training, posture, food, body and recovery, side by side. Missing data isn't counted as zero.</p></div></div>
      <div class="list mt-4">${w.pillars.map(x => html`<div><span class="glyph"><${Icon} n=${x.icon} s=${20} /></span><span class="grow"><span class="t">${x.label}</span><br/><span class="d">${x.why}</span><span class="bar mt-1"><i style=${`width:${x.score ?? 0}%`}></i></span></span><span class="t no-wrap">${x.score ?? '—'}</span></div>`)}</div>
      ${w.weakest && w.weakest.score < 70 && html`<p class="callout mt-3"><b>Next week:</b> ${tips[w.weakest.id]}</p>`}</section>
    ${c.checkinDue && html`<a class="card glass row between" href="#/food"><span><span class="kicker" style="color:var(--c-accent)">Weekly nutrition check-in</span><br/><span class="headline">New targets are ready</span></span><${Icon} n="chevron" /></a>`}
  </div><div class="col">
    <section class="card glass"><div class="kicker mb-3">This week vs last</div><div class="table-scroll"><table class="cmp"><thead><tr><th></th><th>This week</th><th>Last week</th></tr></thead><tbody>
      ${rows.map(([l, a, b, good, d]) => { const better = a != null && b != null && good && a !== b ? (good === 'up' ? a > b : a < b) : null; return html`<tr><th>${l}</th><td class=${better === true ? 'good' : better === false ? 'warn' : ''}>${typeof a === 'number' && d ? f1(a, d) : a == null ? '—' : typeof a === 'number' ? fmtNum(a) : a}</td><td>${typeof b === 'number' && d ? f1(b, d) : b == null ? '—' : typeof b === 'number' ? fmtNum(b) : b}</td></tr>`; })}
    </tbody></table></div></section>
    <section class="card glass"><div class="row between"><div class="kicker">Posture from photos</div><a class="caption" href="#/progress/posture">All</a></div>
      ${ms.length ? html`<div class="list mt-3">${ms.map(({ id, h }) => { const a = h[0], b = h.at(-1), ch = change(id, a.value, b.value); return html`<div><span class="grow"><span class="t">${METRIC[id].short}</span><br/><span class="d">${a.value}${METRIC[id].unit} → ${b.value}${METRIC[id].unit} since ${new Date(a.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></span><span class=${`tag ${ch === 'better' ? 'good' : ch === 'worse' ? 'warn' : ''}`}>${ch}</span></div>`; })}</div>`
        : html`<p class="callout mt-2">Measure two photo sets (Check-ups → Photo check) and the angle changes show here.</p>`}</section>
  </div></div>`;
}

function Posture() {
  const S = state(), hist = S.assessHistory || [], checks = S.posture?.bandChecks || [], photos = S.posture?.assessments || [];
  const pats = [['apt', 'Pelvic tilt'], ['hips', 'Hips & glutes'], ['head', 'Forward head'], ['back', 'Hunched upper back'], ['shoulders', 'Rounded shoulders']];
  const gOf = (c, k) => c.summary?.[k] || ((k === 'head' || k === 'shoulders') && !c.v ? c.summary?.upper : null) || (k === 'hips' && c.grades ? [c.grades['hip-ir-band'], c.grades['glutemed-wall']].filter(Boolean).sort((a, b) => SEV[b] - SEV[a])[0] : null);
  const SEV = { Clear: 0, Mild: 1, Moderate: 2, Priority: 3 };
  const MS = ['cva', 'fsa', 'pelvicTilt', 'upperBack', 'shoulderLevel', 'shoulderLevelB', 'pelvicLevel', 'pelvicLevelB', 'lateralShift', 'lateralShiftB'].map(id => ({ id, h: metricHistory(S.posture?.captures || [], id) })).filter(x => x.h.length);
  return html`<div class="grid-2"><div class="col">
    <section class="card glass"><div class="row between"><div class="kicker">Measured from your photos</div><a class="caption" href="#/checkup/photos">Measure</a></div>
      ${MS.length ? html`${MS.filter(x => x.h.length >= 2 && ['cva', 'fsa', 'pelvicTilt'].includes(x.id)).map(({ id, h }) => html`<div class="mt-3"><div class="caption">${METRIC[id].label} · reference ${METRIC[id].normal}</div><${LineChart} data=${h.map(x => x.value)} labels=${h.map(x => new Date(x.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))} color="var(--c-accent)" dots label=${METRIC[id].label + " over photo sets"} /></div>`)}
        <div class="list mt-3">${MS.map(({ id, h }) => { const a = h[0], b = h.at(-1), ch = h.length > 1 ? change(id, a.value, b.value) : null; return html`<div><span class="grow"><span class="t">${METRIC[id].short}</span><br/><span class="d">${b.value}${METRIC[id].unit}${h.length > 1 ? ` · was ${a.value}${METRIC[id].unit} (${ch})` : ''}</span></span><${GradeTag} g=${b.grade} /></div>`; })}</div>
        <p class="caption mt-2">Screening measurements; ±2° is normal photo-to-photo noise.</p>`
      : html`<p class="callout mt-2">Take the four photos, then tap Measure (or let a physio AI place the points). Head angle, shoulder angle, pelvic tilt and level lines are tracked here.</p><a class="btn ghost mt-3" href="#/checkup/photos">Photo check</a>`}</section>
    <section class="card glass"><div class="row between"><div class="kicker">Posture grades over time</div><a class="caption" href="#/checkup/posture">Retest</a></div>
      ${checks.length ? html`<div style="overflow-x:auto"><table class="grade-table mt-3"><thead><tr><th></th>${checks.slice(-6).map(c => html`<th>${new Date(c.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</th>`)}</tr></thead>
        <tbody>${pats.map(([k, l]) => html`<tr><th>${l}</th>${checks.slice(-6).map(c => { const g = gOf(c, k); return html`<td>${g ? html`<span class=${`tag ${{ Clear: 'good', Mild: 'calm', Moderate: 'warn', Priority: 'att' }[g]}`}>${g}</span>` : '—'}</td>`; })}</tr>`)}</tbody></table></div>
        <p class="caption mt-2">Lower is better: Clear · Mild · Moderate · Priority.</p>` : html`<p class="callout mt-2">No posture check yet.</p><a class="btn primary mt-3" href="#/checkup/posture">Take the posture check</a>`}</section>
    <section class="card glass"><div class="kicker">Current findings</div>${[...(S.results || []), ...(S.posture?.findings || [])].length ? html`<div class="list mt-3">${[...(S.results || []), ...(S.posture?.findings || [])].map(f => html`<div><span class=${`tag ${f.sev === 'high' ? 'att' : f.sev === 'mod' ? 'warn' : 'good'}`}>${f.sev === 'high' ? 'Priority' : f.sev === 'mod' ? 'Watch' : 'Clear'}</span><span class="grow"><span class="t">${f.t}</span>${f.fix && html`<br/><span class="d">In your plan: ${f.fix}</span>`}</span></div>`)}</div>` : html`<p class="callout mt-2">No assessment yet.</p>`}
      <a class="btn ghost mt-4" href="#/checkup">All check-ups</a></section>
  </div><div class="col">
    <section class="card glass"><div class="row between"><div class="kicker">Physio photo reviews</div><a class="caption" href="#/checkup/photos">Open</a></div>${photos.length ? html`<div class="list mt-3">${[...photos].reverse().slice(0, 5).map(a => html`<div><span class="grow"><span class="t">${new Date(a.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</span><br/><span class="d">${a.summary || Object.entries(a.patterns).slice(0, 3).map(([k, p]) => k + ': ' + p.grade).join(' · ')}</span></span></div>`)}</div>` : html`<p class="callout mt-2">No photo checks yet. Photos confirm the tests and show change over time.</p>`}</section>
    <section class="card glass"><div class="kicker">Movement assessment history</div>${hist.length ? html`<div class="list mt-3">${[...hist].reverse().map(h => html`<div><span class="grow"><span class="t">${new Date(h.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span><br/><span class="d">${h.flags.length} finding${h.flags.length === 1 ? '' : 's'}: ${h.flags.slice(0, 3).join(', ')}${h.flags.length > 3 ? '…' : ''}</span></span></div>`)}</div>` : html`<p class="callout mt-2">Nothing yet.</p>`}</section>
  </div></div>`;
}
