// Food: a MacroFactor-style diary and coach.
//   #/food[?d=YYYY-MM-DD]  the day: calories left, macros, meals, add food
//   #/food/setup           goal, body stats, macro style → first targets
//   #/food/coach           expenditure, trend weight, weekly check-in, target history
import { html, useState, useEffect, useRef } from '../../vendor/htm-preact.mjs';
import { HelpFor } from './learn.js';
import { Icon } from '../ui/icons.js';
import { Ring, Seg, Sheet, LineChart, fmtNum } from '../ui/kit.js';
import { state, update, isDemo, addFood, editFood, removeFood, setDayComplete, toggleFav, saveCustomFood, copyMeal, weighIn, applyTargets } from '../store.js';
import { allFoods, foodById, dayLabels } from '../data.js';
import { route, go } from '../router.js';
import { dayStr, addDays, parseDay, daysBetween } from '../engine/dates.js';
import { coach, entryTotals, portion, searchFoods, targets, initialTdee, fromOpenFoodFacts, MEALS, ACTIVITY, GOALS, RATES, STYLES } from '../engine/nutrition.js';

const fmtDay = d => (d === dayStr() ? 'Today' : d === addDays(dayStr(), -1) ? 'Yesterday' : parseDay(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }));
const g1 = v => (v == null ? '—' : Math.round(v));
const OFF = 'https://world.openfoodfacts.org';
const OFF_FIELDS = 'code,product_name,generic_name,brands,nutriments,serving_quantity';

export function Food() {
  const sub = route().parts[1];
  if (sub === 'setup') return html`<${Setup} />`;
  if (sub === 'coach') return html`<${CoachView} />`;
  return html`<${Diary} />`;
}

/** Targets in force: what you accepted, else the coach's suggestion. */
export const activeTargets = c => c.current || c.suggested || null;

// ---------------------------------------------------------------- diary
function Diary() {
  const S = state(), today = dayStr(), q = route().query;
  const date = q.d && /^\d{4}-\d{2}-\d{2}$/.test(q.d) && q.d <= today ? q.d : today;
  const c = coach(S, today), tg = activeTargets(c);
  const day = S.nutrition.days[date] || { entries: [] }, entries = day.entries || [];
  const tot = entryTotals(entries);
  const synced = !entries.length && S.health?.days?.[date]?.caloriesIn;
  const [add, setAdd] = useState(null), [edit, setEdit] = useState(null);
  const left = tg ? tg.kcal - Math.round(tot.kcal) : null;
  const setDate = d => go(`/food${d === today ? '' : `?d=${d}`}`, { replace: true });
  const yest = S.nutrition.days[addDays(date, -1)]?.entries || [];
  return html`<header class="screen-head"><div><div class="sub">${tg ? `Target ${fmtNum(tg.kcal)} kcal · ${c.profile.goal ? GOALS[c.profile.goal] : 'no goal yet'}` : 'Calories, protein, weight'}</div><h1>Food</h1></div><div class="row" style="gap:8px"><${HelpFor} screen="food" /><a class="icon-btn glass-thin" href="#/food/coach" aria-label="Nutrition coach"><${Icon} n="progress" s=${22} /></a></div></header>
  ${isDemo() && html`<div class="banner demo"><${Icon} n="spark" s=${18} /> Demo data — your real food log is untouched.</div>`}
  <div class="day-nav glass-thin mb-4"><button class="icon-btn" aria-label="Previous day" onClick=${() => setDate(addDays(date, -1))}><${Icon} n="chevron" s=${20} class="rot-left" /></button><b>${fmtDay(date)}</b><button class="icon-btn" aria-label="Next day" disabled=${date >= today} onClick=${() => setDate(addDays(date, 1))}><${Icon} n="chevron" s=${20} /></button></div>
  <div class="grid-2"><div class="col">
    ${!c.setUp && html`<section class="card glass"><div class="kicker">Set a goal</div><div class="headline mt-2">Calories that adapt to you</div><p class="callout mt-2">Tell BackForge your goal. It estimates your daily burn, then measures it from what you eat and weigh — and adjusts your targets every week.</p><a class="btn primary mt-3" href="#/food/setup">Set my goal · 1 min</a></section>`}
    <section class="card glass" aria-label="Calories and macros">
      <div class="row" style="gap:18px;align-items:center">
        <${Ring} value=${Math.min(tot.kcal, tg?.kcal || tot.kcal || 1)} max=${tg?.kcal || Math.max(1, tot.kcal)} size=${120} stroke=${10} color=${left != null && left < 0 ? 'var(--c-warn)' : 'var(--c-accent)'} label=${`${Math.round(tot.kcal)} calories eaten${tg ? ` of ${tg.kcal}` : ''}`}>
          <b style="font-size:28px">${left != null ? fmtNum(Math.abs(left)) : fmtNum(tot.kcal)}</b><small>${left == null ? 'kcal' : left >= 0 ? 'left' : 'over'}</small></${Ring}>
        <div class="grow macros">${[['Protein', tot.p, tg?.p, 'p'], ['Carbs', tot.c, tg?.c, 'c'], ['Fat', tot.f, tg?.f, 'f'], ['Fibre', tot.fiber, tg?.fiber, 'fiber']].map(([l, v, t, k]) => html`<div class="macro">
          <div class="row between"><span class="caption" style="color:var(--c-ink-2)">${l}</span><span class="caption"><b style="color:var(--c-ink)">${g1(v)}</b>${t ? ` / ${t} g` : ' g'}</span></div>
          <span class="bar"><i class=${`m-${k}`} style=${`width:${t ? Math.min(100, (v / t) * 100) : 0}%`}></i></span></div>`)}</div>
      </div>
      <p class="caption mt-3">${Math.round(tot.kcal)} kcal eaten${tg ? ` of ${fmtNum(tg.kcal)}` : ''}${synced ? ` · Health Connect logged ${fmtNum(synced)} kcal this day` : ''}</p>
      <div class="row wrap mt-3" style="gap:8px"><button class="btn primary" onClick=${() => setAdd({ meal: mealNow() })}><${Icon} n="plus" s=${18} /> Add food</button><button class="btn ghost" onClick=${() => setAdd({ meal: mealNow(), tab: 'scan' })}><${Icon} n="scan" s=${18} /> Scan</button><button class="btn ghost" onClick=${() => setAdd({ meal: mealNow(), tab: 'quick' })}>Quick add</button></div>
    </section>
    ${c.checkinDue && date === today && html`<${CheckinCard} c=${c} />`}
    ${MEALS.map(([k, label]) => { const es = entries.filter(e => e.meal === k), t = entryTotals(es), ye = yest.filter(e => e.meal === k); return html`<section class="card glass meal" aria-label=${label}>
      <div class="row between"><div class="headline">${label}</div><span class="caption">${es.length ? `${Math.round(t.kcal)} kcal · ${Math.round(t.p)} g protein` : ''}</span></div>
      ${es.length > 0 && html`<div class="list mt-3">${es.map(e => html`<button onClick=${() => setEdit(e)}><span class="grow"><span class="t">${e.name}</span><br/><span class="d">${e.amount || ''}${e.amount ? ' · ' : ''}P ${g1(e.p)} · C ${g1(e.c)} · F ${g1(e.f)}</span></span><span class="t no-wrap">${Math.round(e.kcal)}</span></button>`)}</div>`}
      <div class="row wrap mt-2" style="gap:4px"><button class="btn text" onClick=${() => setAdd({ meal: k })}><${Icon} n="plus" s=${16} /> Add</button>${!es.length && ye.length > 0 && html`<button class="btn text" onClick=${() => copyMeal(addDays(date, -1), date, k)}><${Icon} n="copy" s=${16} /> Same as yesterday (${Math.round(entryTotals(ye).kcal)} kcal)</button>`}</div>
    </section>`; })}
  </div><div class="col">
    <${CoachStrip} c=${c} />
    <${WeighIn} date=${date} />
    <section class="card glass-thin"><label class="row between" style="min-height:44px"><span><span class="headline" style="font-size:15px">This day is fully logged</span><br/><span class="caption">Turn off if you missed meals — the coach then leaves the day out of its maths.</span></span><input type="checkbox" class="toggle" checked=${day.complete !== false} disabled=${!entries.length} onChange=${e => setDayComplete(date, e.target.checked)} /></label></section>
  </div></div>
  <${Sheet} open=${!!add} onClose=${() => setAdd(null)} label="Add food">${add && html`<${AddFood} date=${date} meal=${add.meal} tab=${add.tab} onDone=${() => setAdd(null)} />`}</${Sheet}>
  <${Sheet} open=${!!edit} onClose=${() => setEdit(null)} label="Edit food">${edit && html`<${EditEntry} date=${date} e=${edit} onDone=${() => setEdit(null)} />`}</${Sheet}>`;
}
const mealNow = () => { const h = new Date().getHours(); return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snacks'; };

function CoachStrip({ c }) {
  const e = c.exp;
  return html`<a class="card glass" href="#/food/coach" style="display:block">
    <div class="row between"><div class="kicker">Your numbers</div><span class="caption row" style="gap:2px;color:var(--c-info)">Coach <${Icon} n="chevron" s=${14} /></span></div>
    <div class="bento mt-3">
      <div class="tile glass-thin"><span class="k">Expenditure</span><span class="v">${fmtNum(e.tdee)}<small>kcal</small></span><span class="delta">${e.confidence === 'initial' ? 'estimate · log to measure' : e.confidence === 'low' ? 'measuring · early' : 'measured from your data'}</span></div>
      <div class="tile glass-thin"><span class="k">Trend weight</span><span class="v">${c.kgNow ? c.kgNow.toFixed(1) : '—'}<small>kg</small></span><span class=${`delta ${c.weekChange == null ? '' : (c.profile.goal === 'gain' ? c.weekChange > 0 : c.weekChange < 0) ? 'up' : ''}`}>${c.weekChange != null ? `${c.weekChange > 0 ? '+' : ''}${c.weekChange.toFixed(2)} kg this week` : 'weigh in to start'}</span></div>
    </div></a>`;
}

/** Morning weigh-in. Used on Food, Today and Progress → Body. */
export function WeighIn({ date = dayStr(), compact = false }) {
  const S = state(), cur = S.body?.weights?.[date], synced = S.health?.days?.[date]?.weightKg;
  const [v, setV] = useState(cur ?? ''); const [ok, setOk] = useState(false);
  useEffect(() => { setV(cur ?? ''); }, [date, cur]);
  const save = () => { const n = parseFloat(String(v).replace(',', '.')); if (!(n > 20 && n < 400)) return; weighIn(date, n); setOk(true); setTimeout(() => setOk(false), 1600); };
  const body = html`<div class="row" style="gap:8px"><input type="number" inputmode="decimal" step="0.1" min="20" max="400" placeholder=${synced ? String(synced) : 'kg'} aria-label="Weight in kilograms" value=${v} onInput=${e => setV(e.target.value)} onKeyDown=${e => e.key === 'Enter' && save()} style="max-width:140px" /><button class="btn primary" onClick=${save}>${ok ? html`<${Icon} n="check" s=${18} /> Saved` : cur != null ? 'Update' : 'Save'}</button></div>`;
  if (compact) return body;
  return html`<section class="card glass"><div class="row between"><div class="kicker">Weigh-in · ${fmtDay(date)}</div>${cur != null && html`<span class="caption">${cur} kg</span>`}</div>
    <div class="mt-3">${body}</div><p class="caption mt-2">${synced && cur == null ? `Your scale synced ${synced} kg. ` : ''}Weigh daily if you can — the trend line smooths out water and salt swings, so no single day matters.</p></section>`;
}

function CheckinCard({ c }) {
  const s = c.suggested, cur = c.current, today = dayStr();
  const d = cur ? s.kcal - cur.kcal : null;
  return html`<section class="card glass" style="box-shadow:var(--g-border),inset 3px 0 0 var(--c-accent)"><div class="kicker" style="color:var(--c-accent)">Weekly check-in</div>
    <div class="headline mt-2">${cur ? (Math.abs(d) < 20 ? 'Your targets hold' : `New target: ${fmtNum(s.kcal)} kcal (${d > 0 ? '+' : ''}${d})`) : `Your first target: ${fmtNum(s.kcal)} kcal`}</div>
    <p class="callout mt-2">Expenditure ${fmtNum(c.exp.tdee)} kcal${c.weekChange != null ? ` · trend ${c.weekChange > 0 ? '+' : ''}${c.weekChange.toFixed(2)} kg this week` : ''}. Protein ${s.p} g · carbs ${s.c} g · fat ${s.f} g.${s.floorHit ? ' Held at your safe minimum.' : ''}</p>
    <div class="row wrap mt-3"><button class="btn primary" onClick=${() => applyTargets(s, today)}>${cur ? 'Update targets' : 'Use these targets'}</button><a class="btn text" href="#/food/coach">Why?</a></div></section>`;
}

// ---------------------------------------------------------------- add food sheet
function AddFood({ date, meal: meal0, tab: tab0, onDone }) {
  const [tab, setTab] = useState(tab0 === 'scan' || tab0 === 'quick' ? tab0 : 'search');
  const [meal, setMeal] = useState(meal0 || 'snacks');
  const [pick, setPick] = useState(null);
  if (pick) return html`<${Portion} food=${pick} date=${date} meal=${meal} setMeal=${setMeal} onBack=${() => setPick(null)} onDone=${onDone} />`;
  return html`<h2 class="title2">Add to ${MEALS.find(m => m[0] === meal)[1].toLowerCase()}</h2>
    <div class="chips mt-3" role="radiogroup" aria-label="Meal">${MEALS.map(([k, l]) => html`<button class="chip sm" role="radio" aria-checked=${k === meal} onClick=${() => setMeal(k)}>${l}</button>`)}</div>
    <div class="mt-3"><${Seg} fit label="How to add" value=${tab} onChange=${setTab} options=${[['search', 'Search'], ['scan', 'Scan'], ['quick', 'Quick'], ['custom', 'New food']]} /></div>
    <div class="mt-4">${tab === 'search' ? html`<${SearchFoods} onPick=${setPick} />` : tab === 'scan' ? html`<${Scan} onPick=${setPick} />` : tab === 'quick' ? html`<${QuickAdd} date=${date} meal=${meal} onDone=${onDone} />` : html`<${CustomFood} onPick=${setPick} />`}</div>`;
}

function FoodRow({ f, onPick }) {
  const s = f.servings?.[0], k = s ? portion(f, s.g).kcal : f.kcal;
  return html`<button onClick=${() => onPick(f)}><span class="grow"><span class="t">${f.name}</span><br/><span class="d">${f.brand ? f.brand + ' · ' : ''}${s ? `${s.label} · ${k} kcal` : `${f.kcal} kcal / 100 ${f.unit || 'g'}`} · P ${s ? portion(f, s.g).p : f.p}</span></span>${state().nutrition.fav.includes(f.id) && html`<${Icon} n="star" s=${16} fill />`}</button>`;
}

function SearchFoods({ onPick }) {
  const [q, setQ] = useState(''), [online, setOnline] = useState(null), [busy, setBusy] = useState(false);
  const S = state(), foods = allFoods();
  const res = searchFoods(foods, q);
  const fav = S.nutrition.fav.map(foodById).filter(Boolean), recent = S.nutrition.recent.map(foodById).filter(Boolean).filter(f => !S.nutrition.fav.includes(f.id)).slice(0, 12);
  const searchOnline = async () => {
    setBusy(true); setOnline(null);
    try { const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=20&fields=${OFF_FIELDS}`); const j = await r.json(); setOnline((j.products || []).map(p => fromOpenFoodFacts(p, p.code)).filter(Boolean)); }
    catch { setOnline([]); } finally { setBusy(false); }
  };
  return html`<input type="search" placeholder="Search 220+ foods — roti, dal, chicken…" aria-label="Search foods" value=${q} onInput=${e => { setQ(e.target.value); setOnline(null); }} autofocus />
    ${q ? html`${res.length > 0 ? html`<div class="list mt-3">${res.map(f => html`<${FoodRow} f=${f} onPick=${onPick} />`)}</div>` : html`<p class="callout mt-3">Nothing in the built-in list matches "${q}".</p>`}
      <button class="btn ghost mt-3 w-full" onClick=${searchOnline} disabled=${busy}>${busy ? 'Searching Open Food Facts…' : `Search packaged foods online for "${q}"`}</button>
      <p class="caption mt-2">Online search sends only the words you typed to Open Food Facts (an open food database). Nothing else leaves this device.</p>
      ${online && (online.length ? html`<div class="list mt-3">${online.map(f => html`<${FoodRow} f=${f} onPick=${onPick} />`)}</div>` : html`<p class="caption mt-2">No online results (or you're offline).</p>`)}`
    : html`${fav.length > 0 && html`<div class="kicker mt-4 mb-2">Favourites</div><div class="list">${fav.map(f => html`<${FoodRow} f=${f} onPick=${onPick} />`)}</div>`}
      ${recent.length > 0 ? html`<div class="kicker mt-4 mb-2">Recent</div><div class="list">${recent.map(f => html`<${FoodRow} f=${f} onPick=${onPick} />`)}</div>` : html`<p class="caption mt-3">Your recent and favourite foods show here.</p>`}`}`;
}

function Portion({ food, date, meal, setMeal, onBack, onDone }) {
  const S = state(), sv = food.servings || [];
  const [si, setSi] = useState(sv.length ? 0 : -1), [qty, setQty] = useState(1), [grams, setGrams] = useState(sv[0]?.g || 100);
  const g = si >= 0 ? sv[si].g * (parseFloat(qty) || 0) : parseFloat(grams) || 0;
  const m = portion(food, g), unit = food.unit || 'g';
  const fav = S.nutrition.fav.includes(food.id);
  const add = () => { if (g <= 0) return; if (food.source === 'Open Food Facts' || food.custom) saveCustomFood({ ...food }); addFood(date, { foodId: food.id, name: food.brand ? `${food.name} (${food.brand})` : food.name, meal, grams: Math.round(g), amount: si >= 0 ? `${+qty === 1 ? '' : qty + ' × '}${sv[si].label}` : `${Math.round(g)} ${unit}`, ...m }); onDone(); };
  return html`<button class="btn text" style="padding:0" onClick=${onBack}><${Icon} n="chevron" s=${16} class="rot-left" /> Back</button>
    <div class="row between mt-2" style="align-items:flex-start"><div><h2 class="title2">${food.name}</h2><p class="caption">${food.brand ? food.brand + ' · ' : ''}${food.kcal} kcal per 100 ${unit}${food.source ? ` · ${food.source}` : ''}</p></div>
      <button class="icon-btn glass-thin" aria-label=${fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed=${fav} onClick=${() => toggleFav(food.id)}><${Icon} n="star" s=${20} fill=${fav} /></button></div>
    <div class="kicker mt-4 mb-2">Amount</div>
    <div class="chips" role="radiogroup" aria-label="Serving">${sv.map((s, i) => html`<button class="chip sm" role="radio" aria-checked=${si === i} onClick=${() => setSi(i)}>${s.label}</button>`)}<button class="chip sm" role="radio" aria-checked=${si === -1} onClick=${() => { setSi(-1); setGrams(Math.round(g) || 100); }}>${unit === 'ml' ? 'Millilitres' : 'Grams'}</button></div>
    <div class="row mt-3" style="gap:8px">${si >= 0 ? html`<button class="icon-btn glass-thin" aria-label="Less" onClick=${() => setQty(Math.max(0.25, (parseFloat(qty) || 1) - (qty > 1 ? 1 : 0.25)))}><${Icon} n="minus" s=${20} /></button>
      <input type="number" inputmode="decimal" step="0.25" min="0" aria-label="Number of servings" value=${qty} onInput=${e => setQty(e.target.value)} style="max-width:110px;text-align:center" />
      <button class="icon-btn glass-thin" aria-label="More" onClick=${() => setQty((parseFloat(qty) || 0) + (qty >= 1 ? 1 : 0.25))}><${Icon} n="plus" s=${20} /></button><span class="caption">≈ ${Math.round(g)} ${unit}</span>`
      : html`<input type="number" inputmode="decimal" min="0" aria-label=${unit === 'ml' ? 'Millilitres' : 'Grams'} value=${grams} onInput=${e => setGrams(e.target.value)} style="max-width:140px" /><span class="caption">${unit}</span>`}</div>
    <div class="bento mt-4 four">${[['kcal', m.kcal, ''], ['Protein', m.p, 'g'], ['Carbs', m.c, 'g'], ['Fat', m.f, 'g']].map(([l, v, u]) => html`<div class="tile glass-thin" style="min-height:72px"><span class="k">${l}</span><span class="v">${Math.round(v)}<small>${u}</small></span></div>`)}</div>
    <div class="chips mt-4" role="radiogroup" aria-label="Meal">${MEALS.map(([k, l]) => html`<button class="chip sm" role="radio" aria-checked=${k === meal} onClick=${() => setMeal(k)}>${l}</button>`)}</div>
    <button class="btn primary big mt-4" disabled=${g <= 0} onClick=${add}>Add ${Math.round(m.kcal)} kcal</button>`;
}

function QuickAdd({ date, meal, onDone }) {
  const [f, setF] = useState({ name: '', kcal: '', p: '', c: '', f: '' });
  const n = k => Math.max(0, parseFloat(f[k]) || 0);
  const kcal = n('kcal') || Math.round(n('p') * 4 + n('c') * 4 + n('f') * 9);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return html`<p class="callout">For a restaurant meal or a label you're reading. Calories fill in from the macros if you leave them blank.</p>
    <label class="caption mt-3" style="display:block">Name (optional)<input type="text" value=${f.name} onInput=${set('name')} placeholder="Quick add" /></label>
    <div class="form-grid mt-3">${[['kcal', 'Calories'], ['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fat g']].map(([k, l]) => html`<label class="caption">${l}<input type="number" inputmode="decimal" min="0" value=${f[k]} onInput=${set(k)} /></label>`)}</div>
    <button class="btn primary big mt-4" disabled=${!kcal} onClick=${() => { addFood(date, { name: f.name.trim() || 'Quick add', meal, kcal, p: n('p'), c: n('c'), f: n('f'), fiber: 0, amount: '' }); onDone(); }}>Add ${kcal || ''} kcal</button>`;
}

function CustomFood({ onPick }) {
  const [f, setF] = useState({ name: '', serving: '1 serving', g: '100', kcal: '', p: '', c: '', f: '' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const n = k => Math.max(0, parseFloat(f[k]) || 0), g = n('g') || 100, per = v => Math.round((v * 100 / g) * 10) / 10;
  const ok = f.name.trim() && n('kcal') > 0;
  const save = () => { const food = { id: 'my-' + Date.now().toString(36), name: f.name.trim().slice(0, 80), cat: 'custom', per: 100, unit: 'g', kcal: Math.round(per(n('kcal'))), p: per(n('p')), c: per(n('c')), f: per(n('f')), fiber: 0, servings: [{ label: `${f.serving || '1 serving'} (${g} g)`, g }], custom: true }; saveCustomFood(food); onPick(food); };
  return html`<p class="callout">Copy it off the label once; it's in your search for good.</p>
    <label class="caption mt-3" style="display:block">Name<input type="text" value=${f.name} onInput=${set('name')} placeholder="Mum's rajma" /></label>
    <div class="form-grid mt-3"><label class="caption">Serving name<input type="text" value=${f.serving} onInput=${set('serving')} /></label><label class="caption">Serving size (g)<input type="number" inputmode="decimal" value=${f.g} onInput=${set('g')} /></label></div>
    <div class="kicker mt-4 mb-2">Per serving</div>
    <div class="form-grid">${[['kcal', 'Calories'], ['p', 'Protein g'], ['c', 'Carbs g'], ['f', 'Fat g']].map(([k, l]) => html`<label class="caption">${l}<input type="number" inputmode="decimal" min="0" value=${f[k]} onInput=${set(k)} /></label>`)}</div>
    <button class="btn primary big mt-4" disabled=${!ok} onClick=${save}>Save and choose amount</button>`;
}

/** Barcode: camera scanning where the browser can (BarcodeDetector), typing everywhere. */
function Scan({ onPick }) {
  const [code, setCode] = useState(''), [msg, setMsg] = useState(''), [cam, setCam] = useState(false);
  const vid = useRef(), stop = useRef(null);
  const canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
  const lookup = async c => {
    const digits = String(c).replace(/\D/g, ''); if (digits.length < 6) { setMsg('That barcode looks too short.'); return; }
    setMsg('Looking it up…');
    try { const r = await fetch(`${OFF}/api/v2/product/${digits}.json?fields=${OFF_FIELDS}`); const j = await r.json(); const f = j.status === 1 || j.product ? fromOpenFoodFacts(j.product, digits) : null; if (f) onPick(f); else setMsg('Not found in Open Food Facts. Use "New food" to add it from the label.'); }
    catch { setMsg('Could not reach Open Food Facts — check your connection, or use Quick add.'); }
  };
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setCam(true); await new Promise(r => setTimeout(r, 30)); vid.current.srcObject = stream; await vid.current.play();
      const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] }); let live = true;
      stop.current = () => { live = false; stream.getTracks().forEach(t => t.stop()); setCam(false); };
      const tick = async () => { if (!live) return; try { const b = await det.detect(vid.current); if (b[0]?.rawValue) { stop.current(); setCode(b[0].rawValue); lookup(b[0].rawValue); return; } } catch {} requestAnimationFrame(tick); };
      tick();
    } catch { setMsg('Camera not available — type the numbers under the barcode instead.'); }
  };
  useEffect(() => () => stop.current?.(), []);
  return html`${canScan && html`${cam ? html`<video ref=${vid} class="scan-video" playsinline muted></video><button class="btn ghost mt-2 w-full" onClick=${() => stop.current?.()}>Stop camera</button>` : html`<button class="btn primary big" onClick=${start}><${Icon} n="camera" s=${20} /> Scan a barcode</button>`}`}
    <label class="caption mt-3" style="display:block">${canScan ? 'Or type' : 'Type'} the numbers under the barcode<div class="row mt-1" style="gap:8px"><input type="text" inputmode="numeric" value=${code} onInput=${e => setCode(e.target.value)} onKeyDown=${e => e.key === 'Enter' && lookup(code)} placeholder="8901234567890" /><button class="btn ghost" onClick=${() => lookup(code)}>Find</button></div></label>
    ${msg && html`<p class="caption mt-2" role="status">${msg}</p>`}
    <p class="caption mt-3">Looks the code up in Open Food Facts, the open food database. Only the barcode number is sent.</p>`;
}

function EditEntry({ date, e, onDone }) {
  const f = e.foodId ? foodById(e.foodId) : null;
  const [g, setG] = useState(e.grams || ''), [meal, setMeal] = useState(e.meal);
  const m = f && g ? portion(f, parseFloat(g) || 0) : null;
  return html`<h2 class="title2">${e.name}</h2><p class="caption">${Math.round(e.kcal)} kcal · P ${g1(e.p)} · C ${g1(e.c)} · F ${g1(e.f)}${e.amount ? ` · ${e.amount}` : ''}</p>
    ${f && html`<label class="caption mt-4" style="display:block">Amount (${f.unit || 'g'})<input type="number" inputmode="decimal" min="0" value=${g} onInput=${x => setG(x.target.value)} /></label>${m && html`<p class="caption mt-2">→ ${m.kcal} kcal · P ${m.p} · C ${m.c} · F ${m.f}</p>`}`}
    <div class="chips mt-4" role="radiogroup" aria-label="Meal">${MEALS.map(([k, l]) => html`<button class="chip sm" role="radio" aria-checked=${k === meal} onClick=${() => setMeal(k)}>${l}</button>`)}</div>
    <div class="row wrap mt-4"><button class="btn primary" onClick=${() => { editFood(date, e.id, { meal, ...(m ? { ...m, grams: Math.round(parseFloat(g)), amount: `${Math.round(parseFloat(g))} ${f.unit || 'g'}` } : {}) }); onDone(); }}>Save</button>
      <button class="btn ghost" onClick=${() => { const { id, t, ...rest } = e; addFood(date, rest); onDone(); }}><${Icon} n="copy" s=${16} /> Log again</button>
      <button class="btn text" style="color:var(--c-attention)" onClick=${() => { removeFood(date, e.id); onDone(); }}><${Icon} n="trash" s=${16} /> Delete</button></div>`;
}

// ---------------------------------------------------------------- goal setup
function Setup() {
  const S = state(), today = dayStr(), c = coach(S, today), P = c.profile;
  const [f, setF] = useState(() => ({ sex: P.sex || 'male', birthYear: P.birthYear || '', heightCm: P.heightCm || '', kg: c.kgNow || S.bodyweightKg || '', activity: P.activity || 'light', goal: P.goal || 'lose', ratePct: P.ratePct ?? 0.5, proteinGPerKg: P.proteinGPerKg || 1.8, macroStyle: P.macroStyle || 'balanced' }));
  const set = (k, v) => setF(o => ({ ...o, [k]: v, ...(k === 'goal' ? { ratePct: RATES[v][Math.min(1, RATES[v].length - 1)] } : {}) }));
  const kg = parseFloat(f.kg) || null;
  const prof = { sex: f.sex, birthYear: +f.birthYear || null, heightCm: +f.heightCm || null, activity: f.activity, goal: f.goal, ratePct: +f.ratePct, proteinGPerKg: +f.proteinGPerKg, macroStyle: f.macroStyle };
  const tdee = c.exp.confidence !== 'initial' ? c.exp.tdee : kg ? initialTdee(prof, kg, today) : null;
  const t = kg && tdee ? targets({ tdee, kg, goal: f.goal, ratePct: +f.ratePct, profile: prof, today }) : null;
  const save = () => {
    update(x => { x.nutrition.profile = { ...prof, startKg: kg, startDate: x.nutrition.profile?.startDate || today }; });
    if (kg && !S.body.weights[today]) weighIn(today, kg);
    if (t) applyTargets(t, today);
    go('/food');
  };
  return html`<header class="screen-head"><div><div class="sub"><a href="#/food">Food</a></div><h1>Your goal</h1></div></header>
  <div class="grid-2"><div class="col"><section class="card glass">
    <div class="kicker mb-2">Goal</div><div class="chips" role="radiogroup" aria-label="Goal">${Object.entries(GOALS).map(([k, l]) => html`<button class="chip" role="radio" aria-checked=${f.goal === k} onClick=${() => set('goal', k)}>${l}</button>`)}</div>
    ${f.goal !== 'maintain' && html`<div class="kicker mt-4 mb-2">Pace (of body weight per week)</div><div class="chips" role="radiogroup" aria-label="Pace">${RATES[f.goal].map(r => html`<button class="chip sm" role="radio" aria-checked=${+f.ratePct === r} onClick=${() => set('ratePct', r)}>${r} %${kg ? ` · ${(kg * r / 100).toFixed(2)} kg` : ''}</button>`)}</div>
      <p class="caption mt-2">${f.goal === 'lose' ? '0.5 % a week keeps muscle and energy for training. 1 % is the most BackForge will plan.' : 'Slow gains keep it mostly muscle. Pair it with the strength sessions.'}</p>`}
    <div class="kicker mt-4 mb-2">You</div>
    <${Seg} label="Sex (for the energy estimate)" value=${f.sex} onChange=${v => set('sex', v)} options=${[['male', 'Male'], ['female', 'Female']]} />
    <div class="form-grid mt-3"><label class="caption">Weight (kg)<input type="number" inputmode="decimal" step="0.1" value=${f.kg} onInput=${e => set('kg', e.target.value)} /></label><label class="caption">Height (cm)<input type="number" inputmode="numeric" value=${f.heightCm} onInput=${e => set('heightCm', e.target.value)} /></label><label class="caption">Birth year<input type="number" inputmode="numeric" value=${f.birthYear} onInput=${e => set('birthYear', e.target.value)} placeholder="1995" /></label></div>
    <div class="kicker mt-4 mb-2">Day-to-day activity (outside BackForge)</div>
    <div class="choice-list" role="radiogroup" aria-label="Activity">${Object.entries(ACTIVITY).map(([k, [, l, d]]) => html`<button class="choice" role="radio" aria-checked=${f.activity === k} onClick=${() => set('activity', k)}><b>${l}</b><br/><span class="caption">${d}</span></button>`)}</div>
  </section></div><div class="col"><section class="card glass">
    <div class="kicker mb-2">Protein</div><${Seg} fit label="Protein per kg" value=${+f.proteinGPerKg} onChange=${v => set('proteinGPerKg', v)} options=${[[1.6, '1.6 g/kg'], [1.8, '1.8 g/kg'], [2.2, '2.2 g/kg']]} />
    <p class="caption mt-2">1.6–2.2 g per kg keeps muscle while you lose fat and helps you build it. Higher is more filling.</p>
    <div class="kicker mt-4 mb-2">Carbs vs fat</div><${Seg} fit label="Macro style" value=${f.macroStyle} onChange=${v => set('macroStyle', v)} options=${Object.entries(STYLES).map(([k, [l]]) => [k, l])} />
  </section>
  <section class="card glass" aria-live="polite"><div class="kicker">Your starting targets</div>
    ${t ? html`<div class="stat mt-2">${fmtNum(t.kcal)} <small class="caption">kcal a day</small></div><p class="callout mt-1">Protein ${t.p} g · carbs ${t.c} g · fat ${t.f} g</p>
      <p class="caption mt-2">Estimated burn ${fmtNum(tdee)} kcal${c.exp.confidence !== 'initial' ? ' (measured from your logs)' : ''}${t.delta ? `, ${t.delta > 0 ? '+' : '−'}${Math.abs(t.delta)} kcal for your pace` : ''}.${t.floorHit ? ' Held at a safe minimum — BackForge never plans below it.' : ''} It re-measures your burn as you log, and suggests new targets weekly.</p>` : html`<p class="callout mt-2">Enter your weight to see them.</p>`}
    <button class="btn primary big mt-4" disabled=${!t} onClick=${save}>Save goal</button></section>
  <p class="caption">A general wellness tool, not medical nutrition advice. If you have a medical condition, are pregnant, or have a history of disordered eating, set targets with your doctor or dietitian.</p></div></div>`;
}

// ---------------------------------------------------------------- coach view
function CoachView() {
  const S = state(), today = dayStr(), c = coach(S, today), N = 90;
  const lab = dayLabels(N);
  const byDate = Object.fromEntries(c.series.map(x => [x.date, x]));
  const days = Array.from({ length: N }, (_, i) => addDays(today, i - N + 1));
  const scale = days.map(d => byDate[d]?.scale ?? null), trend = days.map(d => byDate[d]?.trend ?? null);
  const expBy = Object.fromEntries(c.exp.series.map(x => [x.date, x.tdee])), exp = days.map(d => expBy[d] ?? null);
  const intake = days.map(d => (c.intake[d]?.complete ? c.intake[d].kcal : null));
  const hist = (S.nutrition.history || []).slice(-8).reverse();
  return html`<header class="screen-head"><div><div class="sub"><a href="#/food">Food</a></div><h1>Nutrition coach</h1></div><a class="btn ghost" href="#/food/setup">Goal</a></header>
  <div class="grid-2"><div class="col">
    ${c.checkinDue && html`<${CheckinCard} c=${c} />`}
    <section class="card glass"><div class="row between"><div class="kicker">Expenditure · 90 days</div><span class="caption">${fmtNum(c.exp.tdee)} kcal</span></div>
      ${exp.filter(v => v != null).length > 1 ? html`<${LineChart} data=${exp} labels=${lab} color="var(--viz-steps)" label="Estimated daily energy expenditure" />` : html`<p class="callout mt-2">Starts at an estimate (${fmtNum(c.exp.initial)} kcal) and becomes a measurement once you've logged food and weighed in for a week or two.</p>`}
      <p class="caption">${c.exp.confidence === 'good' ? 'Measured: what you ate minus what the trend weight stored or lost.' : c.exp.confidence === 'low' ? 'Early measurement — it settles over 2–3 weeks of logging.' : 'An estimate from your stats until there is data.'}</p></section>
    <section class="card glass"><div class="row between"><div class="kicker" style="color:var(--viz-weight)">Weight · trend vs scale</div><span class="caption">${c.kgNow ? c.kgNow.toFixed(1) + ' kg' : ''}</span></div>
      ${scale.some(v => v != null) ? html`<${LineChart} data=${scale} trend=${trend} labels=${lab} color="var(--viz-weight)" dots label="Scale weigh-ins with the trend weight line" /><p class="caption">Dots = weigh-ins. Line = trend weight (water and salt swings smoothed out).</p>` : html`<p class="callout mt-2">No weigh-ins yet.</p>`}
      <div class="mt-3"><${WeighIn} compact /></div></section>
  </div><div class="col">
    <section class="card glass"><div class="kicker">Calories eaten · 90 days</div>${intake.some(v => v != null) ? html`<${LineChart} data=${intake} labels=${lab} color="var(--c-accent)" avg band=${c.current ? [c.current.kcal * 0.9, c.current.kcal * 1.1] : null} label="Calories eaten per logged day with a 7-day average" /><p class="caption">Shaded = within 10 % of target. Only fully logged days count.</p>` : html`<p class="callout mt-2">No food logged yet.</p>`}</section>
    <section class="card glass"><div class="kicker mb-3">Target history</div>${hist.length ? html`<div class="list">${hist.map(h => html`<div><span class="grow"><span class="t">${fmtNum(h.kcal)} kcal</span><br/><span class="d">P ${h.p} · C ${h.c} · F ${h.f} · burn ${fmtNum(h.tdee)}</span></span><span class="caption">${parseDay(h.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></div>`)}</div>` : html`<p class="callout">No targets yet. <a href="#/food/setup">Set your goal</a>.</p>`}</section>
    <section class="card glass-thin"><div class="headline">How the coach works</div><ul class="callout mt-2" style="padding-left:18px;display:grid;gap:6px">
      <li><b>Trend weight</b> smooths daily weigh-ins so one salty dinner doesn't count.</li>
      <li><b>Expenditure</b> is measured: average calories eaten minus the energy the trend says you stored or lost (7,700 kcal per kg). It moves at most 40 kcal a day.</li>
      <li><b>Targets</b> = expenditure ± your pace, checked weekly. Missed days aren't punished — log what you can and mark incomplete days.</li>
      <li><b>Safe by design:</b> never more than 1 % of body weight a week, never below ${c.profile.sex === 'female' ? '1,200' : '1,500'} kcal or your resting burn.</li></ul></section>
  </div></div>`;
}
