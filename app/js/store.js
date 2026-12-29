// App state. The SAME `backforge_v1` object the classic app uses — the new
// app reads it whole and writes it whole, so every field it doesn't know about
// (posture, vault, PIN, sync requests…) survives untouched.
// Demo mode uses its own key (`backforge_demo`) and never touches real data.
import { dayStr, addDays, daysBetween } from './engine/dates.js';

export const KEY = 'backforge_v1', DEMO_KEY = 'backforge_demo', UI_KEY = 'backforge_ui';
const ls = (() => { try { const k = '__bf'; localStorage.setItem(k, k); localStorage.removeItem(k); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();

const DEFAULTS = () => ({ v: 1, schema: 3, answers: {}, results: null, assessHistory: [], log: [], checkins: [], bandLevel: {}, swaps: {}, player: null, reminder: null, livePrefs: null, exLog: [], livePlayer: null, protein: {}, bodyweightKg: null, deloadUntil: null, health: { days: {}, meta: null, paused: false, lastSyncAt: null }, waist: [], backup: { destination: '', lastExportAt: null }, saved: { status: {}, hideAvoid: false, lastSweepAt: '2026-12-27' }, panel: { requests: [], results: [], activePlan: null }, impactful: { lastVariant: null, lastRunAt: null } });

/** Repair types without dropping unknown fields. */
export function normalise(raw) {
  const S = { ...DEFAULTS(), ...(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) };
  for (const k of ['log', 'checkins', 'exLog', 'assessHistory', 'waist']) if (!Array.isArray(S[k])) S[k] = [];
  // Corrupt ENTRIES (nulls, strings, bad dates) crash screens that read .date;
  // drop them, keep every well-formed record and unknown field untouched.
  const day = x => x && typeof x === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(x.date || '');
  S.log = S.log.filter(day); S.exLog = S.exLog.filter(x => day(x) && typeof x.id === 'string');
  S.assessHistory = S.assessHistory.filter(day); S.waist = S.waist.filter(day);
  S.checkins = S.checkins.filter(day).map(c => ({ ...c, pain: Math.min(10, Math.max(0, +c.pain || 0)) }));
  if (!S.profile || typeof S.profile !== 'object' || Array.isArray(S.profile)) S.profile = {};
  for (const k of ['answers', 'bandLevel', 'swaps', 'protein']) if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {};
  if (!S.health || typeof S.health !== 'object') S.health = DEFAULTS().health;
  if (!S.health.days || typeof S.health.days !== 'object') S.health.days = {};
  if (S.results != null && !Array.isArray(S.results)) S.results = null;
  if (!S.posture || typeof S.posture !== 'object') S.posture = {};
  for (const k of ['bandChecks', 'findings', 'captures', 'assessments', 'formLog']) if (!Array.isArray(S.posture[k])) S.posture[k] = [];
  if (!S.posture.cues || typeof S.posture.cues !== 'object') S.posture.cues = {};
  // v4.9: food log + nutrition coach, manual weigh-ins
  if (!S.nutrition || typeof S.nutrition !== 'object' || Array.isArray(S.nutrition)) S.nutrition = {};
  const N = S.nutrition;
  for (const k of ['profile', 'days']) if (!N[k] || typeof N[k] !== 'object' || Array.isArray(N[k])) N[k] = {};
  for (const k of ['custom', 'recent', 'fav', 'history']) if (!Array.isArray(N[k])) N[k] = [];
  if (N.targets && typeof N.targets !== 'object') N.targets = null;
  if (!S.body || typeof S.body !== 'object' || Array.isArray(S.body)) S.body = {};
  if (!S.body.weights || typeof S.body.weights !== 'object' || Array.isArray(S.body.weights)) S.body.weights = {};
  // v4.7: direction intolerance is sticky. Carry an existing finding onto the profile once.
  const found = t => Array.isArray(S.results) && S.results.some(f => (f.t || '').startsWith(t) || (f.t || '').startsWith('Both directions'));
  const since = (S.assessHistory || []).at(-1)?.date || null;
  if (found('Extension-intolerant') && !S.profile?.extIntolerant) S.profile = { ...(S.profile || {}), extIntolerant: { since, migrated: true } };
  if (found('Flexion-intolerant') && !S.profile?.flexIntolerant) S.profile = { ...(S.profile || {}), flexIntolerant: { since, migrated: true } };
  // v4.11 additive: Saved Moves + Expert Panel + Most Impactful. Corrupt
  // subfields repaired to empty; everything else preserved losslessly.
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  S.saved = obj(S.saved); S.saved.status = obj(S.saved.status);
  for (const k of Object.keys(S.saved.status)) S.saved.status[k] = obj(S.saved.status[k]);
  S.saved.hideAvoid = !!S.saved.hideAvoid;
  if (typeof S.saved.lastSweepAt !== 'string') S.saved.lastSweepAt = '2026-12-27';
  S.panel = obj(S.panel);
  S.panel.requests = Array.isArray(S.panel.requests) ? S.panel.requests.filter(x => x && typeof x === 'object') : [];
  S.panel.results = Array.isArray(S.panel.results) ? S.panel.results.filter(x => x && typeof x === 'object' && x.patterns && typeof x.patterns === 'object' && x.plan && typeof x.plan === 'object') : [];
  const planItems = (list, max) => (Array.isArray(list) ? list : []).filter(x => x && typeof x.id === 'string').slice(0, max)
    .map(x => ({ id: x.id, dose: typeof x.dose === 'string' ? x.dose.slice(0, 40) : '', why: typeof x.why === 'string' ? x.why.slice(0, 200) : '' }));
  for (const r of S.panel.results) {
    r.debate = Array.isArray(r.debate) ? r.debate.filter(d => d && typeof d === 'object' && typeof d.text === 'string') : [];
    r.priorities = Array.isArray(r.priorities) ? r.priorities.filter(x => typeof x === 'string').slice(0, 3) : [];
    r.annotated = obj(r.annotated); r.plan = obj(r.plan);
    r.patterns = Object.fromEntries(Object.entries(obj(r.patterns)).filter(([, p]) => p && typeof p === 'object'));
    r.plan.micro = planItems(r.plan.micro, 3);
    r.plan.daily = planItems(r.plan.daily, 10);
  }
  if (S.panel.activePlan != null) {
    const ap = obj(S.panel.activePlan);
    ap.micro = planItems(ap.micro, 3);
    ap.daily = planItems(ap.daily, 10);
    ap.priorities = Array.isArray(ap.priorities) ? ap.priorities.filter(x => typeof x === 'string').slice(0, 3) : [];
    // 28-day bound holds on load too, not just on the accept path
    const maxExpiry = addDays(dayStr(), 28);
    if (typeof ap.expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ap.expiresAt) && ap.expiresAt > maxExpiry) ap.expiresAt = maxExpiry;
    S.panel.activePlan = typeof ap.expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ap.expiresAt) ? ap : null;
  }
  S.impactful = obj(S.impactful);
  return S;
}

let ui = (() => { try { return JSON.parse(ls.getItem(UI_KEY)) || {}; } catch { return {}; } })();
export const uiPrefs = () => ({ voice: true, bed: false, cueVolume: 0.8, rate: 1.04, voiceName: null, theme: 'auto', demo: false, mins: 20, ...ui });
export function setUi(patch) { ui = { ...ui, ...patch }; try { ls.setItem(UI_KEY, JSON.stringify(ui)); } catch {} emit(); }

/** Shift every YYYY-MM-DD in the demo so its last day is today. */
export function rebase(obj, from, to) {
  const shift = daysBetween(from, to); if (!shift) return obj;
  const re = /^(\d{4}-\d{2}-\d{2})/;
  const walk = v => {
    if (typeof v === 'string') { const m = re.exec(v); return m ? addDays(m[1], shift) + v.slice(10) : v; }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [re.test(k) ? addDays(k, shift) : k, walk(x)]));
    return v;
  };
  return walk(obj);
}

let S = null; const subs = new Set();
const emit = () => subs.forEach(f => f());
export const subscribe = f => (subs.add(f), () => subs.delete(f));
export const isDemo = () => !!uiPrefs().demo;

export function load() {
  const key = isDemo() ? DEMO_KEY : KEY;
  try { S = normalise(JSON.parse(ls.getItem(key))); } catch { S = normalise(null); }
  return S;
}
export const state = () => S || load();
let saveError = null;
/** Last persistence failure (e.g. storage quota), or null. Surfaced in the shell
 *  so a full device never silently eats a logged session. */
export const lastSaveError = () => saveError;
export function save() {
  try { ls.setItem(isDemo() ? DEMO_KEY : KEY, JSON.stringify(S)); saveError = null; }
  catch (e) { saveError = String(e?.name || e || 'storage error'); }
  emit();
}
export function update(fn) { fn(state()); save(); }

export async function enterDemo(base = '') {
  const res = await fetch(base + 'data/demo/demo-state.json');
  const doc = await res.json();
  const st = rebase(doc.state, doc.anchor, dayStr());
  ls.setItem(DEMO_KEY, JSON.stringify(st));
  setUi({ demo: true }); load(); emit();
}
export function exitDemo() { ls.removeItem(DEMO_KEY); setUi({ demo: false }); load(); emit(); }

// ---- writes the classic app also understands --------------------------------
export function logCheckin({ pain, where = 'back', sleep = 'ok' }) {
  update(S => { const d = dayStr(); S.checkins = S.checkins.filter(c => c.date !== d); S.checkins.push({ date: d, pain, where, sleep }); });
}
export function logSession({ kind = 'live', title, pain = null, mins, exerciseIds = [] }) {
  update(S => {
    const d = dayStr();
    S.log.push({ date: d, kind, title, pain, mins });
    exerciseIds.forEach(id => S.exLog.push({ date: d, id }));
  });
}

// ---- v4.9: food log, weigh-ins ----------------------------------------------
const nid = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** Add a food entry (macros are a snapshot, so later database edits never rewrite history). */
export function addFood(date, entry) {
  update(S => {
    const day = (S.nutrition.days[date] ||= { entries: [] });
    if (!Array.isArray(day.entries)) day.entries = [];
    day.entries.push({ id: nid(), t: Date.now(), ...entry });
    if (entry.foodId) S.nutrition.recent = [entry.foodId, ...S.nutrition.recent.filter(x => x !== entry.foodId)].slice(0, 40);
  });
}
export function editFood(date, id, patch) { update(S => { const e = S.nutrition.days[date]?.entries?.find(x => x.id === id); if (e) Object.assign(e, patch); }); }
export function removeFood(date, id) { update(S => { const d = S.nutrition.days[date]; if (d) d.entries = d.entries.filter(x => x.id !== id); }); }
export function setDayComplete(date, complete) { update(S => { (S.nutrition.days[date] ||= { entries: [] }).complete = complete; }); }
export function toggleFav(foodId) { update(S => { const f = S.nutrition.fav; S.nutrition.fav = f.includes(foodId) ? f.filter(x => x !== foodId) : [foodId, ...f].slice(0, 60); }); }
export function saveCustomFood(food) { update(S => { S.nutrition.custom = [food, ...S.nutrition.custom.filter(f => f.id !== food.id)].slice(0, 300); }); }
/** Copy one meal (or the whole day) from another date. */
export function copyMeal(from, to, meal = null) {
  update(S => { const src = S.nutrition.days[from]?.entries || []; const day = (S.nutrition.days[to] ||= { entries: [] }); for (const e of src) if (!meal || e.meal === meal) day.entries.push({ ...e, id: nid(), t: Date.now() }); });
}
export function weighIn(date, kg) { update(S => { if (kg == null) delete S.body.weights[date]; else S.body.weights[date] = Math.round(kg * 10) / 10; S.bodyweightKg = S.body.weights[date] ?? S.bodyweightKg; }); }
/** Accept new nutrition targets (from setup or the weekly check-in). */
export function applyTargets(t, today) {
  update(S => { S.nutrition.targets = { kcal: t.kcal, p: t.p, c: t.c, f: t.f, fiber: t.fiber, tdee: t.tdee, setOn: today }; S.nutrition.history.push({ date: today, kcal: t.kcal, p: t.p, c: t.c, f: t.f, tdee: t.tdee }); S.nutrition.history = S.nutrition.history.slice(-120); });
}

// ---- health import (Muse's Health Connect sync file) ------------------------
// Accepts sync payload v1/v2 (tools/health_sync.py) and v3 (adds resting HR,
// HRV, sleep stages, VO2 max, SpO2, workouts). Unknown fields are ignored;
// every number is range-checked; a bad day is skipped, never zero-filled.
const FIELDS = { steps: 100000, zone2Min: 1440, sleepMin: 1440, sleepDeepMin: 1440, sleepRemMin: 1440, sleepLightMin: 1440, sleepAwakeMin: 1440, sleepScore: 100, weightKg: 400, caloriesIn: 20000, caloriesOut: 20000, activeKcal: 10000, restingHr: 220, hrvMs: 400, vo2max: 100, spo2: 100, bodyFatPct: 80, distanceKm: 300 };
export function parseHealthPayload(json) {
  const p = typeof json === 'string' ? JSON.parse(json) : json;
  const days = Array.isArray(p?.days) ? p.days : null;
  if (!days) throw new Error('Not a BackForge health sync file (no "days" list).');
  const out = {}; let skipped = 0;
  for (const d of days) {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') || isNaN(new Date(d.date))) { skipped++; continue; }
    const rec = {};
    for (const [k, max] of Object.entries(FIELDS)) { const v = d[k]; if (typeof v === 'number' && isFinite(v) && v >= 0 && v <= max) rec[k] = v; }
    if (Array.isArray(d.workouts)) rec.workouts = d.workouts.filter(w => w && typeof w.type === 'string' && typeof w.min === 'number').slice(0, 12).map(w => ({ type: w.type.slice(0, 40), min: Math.min(600, w.min), avgHr: typeof w.avgHr === 'number' ? w.avgHr : null }));
    out[d.date] = rec;
  }
  return { days: out, skipped, meta: { source: String(p.source || p.meta?.source || 'Health Connect via Muse').slice(0, 120), version: p.version || p.schema || 1 } };
}
export function importHealth(json) {
  const r = parseHealthPayload(json);
  update(S => { for (const [d, rec] of Object.entries(r.days)) S.health.days[d] = { ...(S.health.days[d] || {}), ...rec }; S.health.meta = { ...(S.health.meta || {}), ...r.meta }; S.health.lastSyncAt = new Date().toISOString(); });
  return r;
}
