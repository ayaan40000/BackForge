// Nutrition coach — pure logic, no DOM. MacroFactor-style:
//   1. Trend weight: an exponentially smoothed line through noisy weigh-ins.
//   2. Expenditure (TDEE) is *measured*, not guessed: energy in (food logs) minus
//      the energy the trend weight says you stored or lost, smoothed over weeks.
//      It starts from a Mifflin-St Jeor estimate and moves toward the data.
//   3. Targets follow from expenditure and your goal rate, re-checked weekly.
//      Adherence-neutral: targets adjust to what you actually ate and weighed,
//      never to "punish" a missed day.
// Safety: loss rate is capped at 1 % of body weight a week, gain at 0.5 %,
// and calories never drop below a floor (1200 kcal women / 1500 men, or BMR if higher).
import { addDays, daysBetween } from './dates.js';

export const KCAL_PER_KG = 7700;
export const ALPHA = 0.1; // trend smoothing per day (≈ 10-day memory)
export const WINDOW = 21; // days of data behind each expenditure reading
export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
export const ACTIVITY = {
  sedentary: [1.2, 'Mostly sitting', 'Desk job, under 5,000 steps'],
  light: [1.375, 'Lightly active', '5,000–8,000 steps or light training'],
  moderate: [1.55, 'Active', '8,000–12,000 steps or training most days'],
  high: [1.725, 'Very active', 'Physical job or hard training daily'],
};
export const GOALS = { lose: 'Lose fat', maintain: 'Maintain', gain: 'Build muscle' };
export const RATES = { lose: [0.25, 0.5, 0.75, 1.0], gain: [0.1, 0.25, 0.5], maintain: [0] };
export const STYLES = { balanced: ['Balanced', 0.30], lowfat: ['Lower fat', 0.22], lowcarb: ['Lower carb', 0.40] };

const r10 = n => Math.round(n / 10) * 10;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Mifflin-St Jeor resting energy (kcal/day). */
export function bmr({ sex, age, heightCm, kg }) {
  if (!kg || !heightCm || !age) return null;
  return Math.round(10 * kg + 6.25 * heightCm - 5 * age + (sex === 'female' ? -161 : 5));
}
export const ageOf = (birthYear, today) => (birthYear ? Number(String(today).slice(0, 4)) - birthYear : null);

/** First-guess expenditure before there's data: BMR × activity, or 31 kcal/kg without a profile. */
export function initialTdee(profile = {}, kg, today) {
  const b = bmr({ sex: profile.sex, age: ageOf(profile.birthYear, today), heightCm: profile.heightCm, kg });
  const f = ACTIVITY[profile.activity]?.[0] || 1.375;
  return b ? Math.round(b * f) : kg ? Math.round(kg * 31) : 2200;
}

export function calorieFloor(profile = {}, kg, today) {
  const base = profile.sex === 'female' ? 1200 : 1500;
  const b = bmr({ sex: profile.sex, age: ageOf(profile.birthYear, today), heightCm: profile.heightCm, kg });
  return Math.max(base, b || 0);
}

// ---------------------------------------------------------------- weight

/** Merge manual weigh-ins (S.body.weights) with synced ones (health weightKg). Manual wins. */
export function weighIns(S) {
  const out = {};
  for (const [d, rec] of Object.entries(S?.health && !S.health.paused ? S.health.days || {} : {})) if (typeof rec?.weightKg === 'number') out[d] = rec.weightKg;
  for (const [d, kg] of Object.entries(S?.body?.weights || {})) if (typeof kg === 'number' && kg > 20 && kg < 400) out[d] = kg;
  return out;
}

/**
 * Daily trend weight from the first weigh-in to `today`.
 * Missing days carry the trend forward (it only moves when you weigh in).
 * @returns {{date:string, scale:number|null, trend:number}[]}
 */
export function trendSeries(weights, today) {
  const days = Object.keys(weights).filter(d => d <= today).sort();
  if (!days.length) return [];
  const out = []; let t = weights[days[0]];
  for (let d = days[0]; d <= today; d = addDays(d, 1)) {
    const w = weights[d];
    if (typeof w === 'number') t = t + ALPHA * (w - t);
    out.push({ date: d, scale: typeof w === 'number' ? w : null, trend: Math.round(t * 100) / 100 });
  }
  return out;
}
export const trendMap = series => Object.fromEntries(series.map(x => [x.date, x.trend]));

// ---------------------------------------------------------------- food

export const entryTotals = entries => entries.reduce((a, e) => ({ kcal: a.kcal + (e.kcal || 0), p: a.p + (e.p || 0), c: a.c + (e.c || 0), f: a.f + (e.f || 0), fiber: a.fiber + (e.fiber || 0) }), { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 });

/** Macros for `grams` of a food given per `food.per` (100 g/ml by default). */
export function portion(food, grams) {
  const k = grams / (food.per || 100), r = v => Math.round((v || 0) * k * 10) / 10;
  return { kcal: Math.round((food.kcal || 0) * k), p: r(food.p), c: r(food.c), f: r(food.f), fiber: r(food.fiber) };
}

/**
 * Energy in per day. Food logs win; a day with no log falls back to synced
 * caloriesIn (Health Connect). Days marked incomplete are left out of the
 * expenditure maths (they'd make it look like you burn less than you do).
 */
export function intakeByDay(S) {
  const out = {};
  const synced = S?.health && !S.health.paused ? S.health.days || {} : {};
  for (const [d, rec] of Object.entries(synced)) if (typeof rec?.caloriesIn === 'number' && rec.caloriesIn > 0) out[d] = { kcal: rec.caloriesIn, p: null, c: null, f: null, source: 'sync', complete: true };
  for (const [d, day] of Object.entries(S?.nutrition?.days || {})) {
    const e = Array.isArray(day?.entries) ? day.entries : [];
    if (!e.length) continue;
    out[d] = { ...entryTotals(e), source: 'log', complete: day.complete !== false };
  }
  return out;
}

// ---------------------------------------------------------------- expenditure

/**
 * Adaptive expenditure. For each day: raw = mean intake over the logged days in
 * the last WINDOW days − (trend change × 7700 / days). The estimate moves toward
 * raw at a rate that grows with how many logged days back it, by at most 40 kcal a day.
 * @returns {{tdee:number, initial:number, series:{date:string,tdee:number}[], confidence:'initial'|'low'|'good', loggedDays:number}}
 */
export function expenditure({ intake, trend, profile = {}, today, kgNow }) {
  const tdays = Object.keys(trend).sort();
  const initial = initialTdee(profile, kgNow ?? trend[tdays.at(-1)], today);
  if (!tdays.length) return { tdee: initial, initial, series: [], confidence: 'initial', loggedDays: 0 };
  let est = initial; const series = []; let usedDays = 0, lastL = 0;
  for (let d = tdays[0]; d <= today; d = addDays(d, 1)) {
    const start = addDays(d, -(WINDOW - 1));
    const span = daysBetween(start < tdays[0] ? tdays[0] : start, d);
    const L = [];
    for (let x = start; x <= d; x = addDays(x, 1)) { const i = intake[x]; if (i && i.complete && i.kcal > 0) L.push(i.kcal); }
    const t0 = trend[start < tdays[0] ? tdays[0] : start], t1 = trend[d];
    if (L.length >= 5 && span >= 6 && t0 != null && t1 != null) {
      const raw = L.reduce((a, b) => a + b, 0) / L.length - ((t1 - t0) * KCAL_PER_KG) / span;
      const target = clamp(raw, est * 0.7, est * 1.3);
      const k = 0.12 * (L.length / WINDOW) * Math.min(1, span / 14);
      est += clamp(k * (target - est), -40, 40);
      usedDays++;
    }
    lastL = L.length;
    series.push({ date: d, tdee: Math.round(est) });
  }
  const confidence = usedDays === 0 ? 'initial' : usedDays < 14 || lastL < 10 ? 'low' : 'good';
  return { tdee: Math.round(est), initial, series, confidence, loggedDays: Object.values(intake).filter(i => i.complete).length };
}

// ---------------------------------------------------------------- targets

/** Calories + macros for a goal. Rates are % of body weight per week. */
export function targets({ tdee, kg, goal = 'maintain', ratePct = 0, profile = {}, today }) {
  const rate = goal === 'lose' ? -clamp(ratePct, 0, 1) : goal === 'gain' ? clamp(ratePct, 0, 0.5) : 0;
  const delta = Math.round((rate / 100) * kg * KCAL_PER_KG / 7);
  const floor = calorieFloor(profile, kg, today);
  let kcal = r10(Math.max(tdee + delta, floor));
  const floorHit = tdee + delta < floor;
  const p = Math.round(clamp((profile.proteinGPerKg || 1.8) * kg, 50, 250));
  const style = STYLES[profile.macroStyle] || STYLES.balanced;
  let f = Math.round(Math.max(0.6 * kg, (kcal * style[1]) / 9));
  let c = Math.round((kcal - p * 4 - f * 9) / 4);
  if (c < 50) { f = Math.round(Math.max(0.5 * kg, (kcal - p * 4 - 50 * 4) / 9)); c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4)); }
  return { kcal, p, c, f, fiber: Math.round((kcal / 1000) * 14), delta, rate, floorHit, tdee: Math.round(tdee) };
}

/** Everything the Food screen and the weekly check-in need, from the app state. */
export function coach(S, today) {
  const N = S?.nutrition || {}, prof = N.profile || {};
  const weights = weighIns(S), series = trendSeries(weights, today), tm = trendMap(series);
  const kgNow = series.at(-1)?.trend ?? prof.startKg ?? null;
  const intake = intakeByDay(S);
  const exp = expenditure({ intake, trend: tm, profile: prof, today, kgNow });
  const t7 = tm[addDays(today, -7)], tNow = tm[today];
  const weekChange = t7 != null && tNow != null ? Math.round((tNow - t7) * 100) / 100 : null;
  const suggested = kgNow ? targets({ tdee: exp.tdee, kg: kgNow, goal: prof.goal, ratePct: prof.ratePct, profile: prof, today }) : null;
  const current = N.targets || null;
  const sinceSet = current?.setOn ? daysBetween(current.setOn, today) : null;
  const checkinDue = !!(prof.goal && suggested && (!current || sinceSet >= 7));
  return { profile: prof, setUp: !!prof.goal, kgNow, series, weights, intake, exp, weekChange, suggested, current, checkinDue, sinceSet };
}

/** Week-over-week numbers for the check-in card. */
export function weekSummary(S, today) {
  const intake = intakeByDay(S), tg = S?.nutrition?.targets;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const logged = days.map(d => intake[d]).filter(x => x && x.source === 'log');
  const avg = k => (logged.length ? Math.round(logged.reduce((a, x) => a + (x[k] || 0), 0) / logged.length) : null);
  const onTarget = tg ? logged.filter(x => Math.abs(x.kcal - tg.kcal) <= tg.kcal * 0.1).length : 0;
  const proteinHit = tg ? logged.filter(x => x.p >= tg.p * 0.9).length : 0;
  return { loggedDays: logged.length, avgKcal: avg('kcal'), avgP: avg('p'), onTarget, proteinHit };
}

// ---------------------------------------------------------------- food search

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Rank foods by how well their name/aliases match the query. Empty query → []. */
export function searchFoods(foods, q, limit = 30) {
  const nq = norm(q); if (!nq) return [];
  const words = nq.split(' ');
  const scored = [];
  for (const f of foods) {
    const hay = norm([f.name, ...(f.aliases || []), f.brand || ''].join(' '));
    let s = 0;
    if (norm(f.name) === nq) s += 100;
    if (norm(f.name).startsWith(nq)) s += 40;
    if (hay.includes(nq)) s += 25;
    for (const w of words) { if (!hay.includes(w)) { s = -1; break; } s += new RegExp(`(^| )${w}`).test(hay) ? 6 : 2; }
    if (s > 0) scored.push([s - hay.length / 200, f]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
}

/** Map an Open Food Facts product to a food record (per 100 g), or null when it has no energy value. */
export function fromOpenFoodFacts(prod, code) {
  const n = prod?.nutriments || {};
  const kcal = n['energy-kcal_100g'] ?? (n.energy_100g != null ? n.energy_100g / 4.184 : null);
  if (kcal == null || !isFinite(kcal)) return null;
  const num = v => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? Math.round(+v * 10) / 10 : 0);
  const sq = parseFloat(prod.serving_quantity);
  return {
    id: 'off-' + (code || prod.code || Math.random().toString(36).slice(2, 8)), name: String(prod.product_name || prod.generic_name || 'Unnamed product').slice(0, 80),
    brand: String(prod.brands || '').split(',')[0].slice(0, 40), per: 100, unit: 'g',
    kcal: Math.round(kcal), p: num(n.proteins_100g), c: num(n.carbohydrates_100g), f: num(n.fat_100g), fiber: num(n.fiber_100g),
    servings: isFinite(sq) && sq > 0 ? [{ label: `1 serving (${Math.round(sq)} g)`, g: Math.round(sq) }] : [], source: 'Open Food Facts',
  };
}
