// Daily 30 + the weekly scorecard — pure, no DOM.
// Daily 30 is the habit loop: a morning check-in, the main session, a posture block,
// food logging, a weigh-in and an evening wind-down — about 30–35 minutes that
// add up to the whole programme. Everything ticks itself from data you already log.
// The weekly scorecard puts training, posture, food, body and recovery side by side.
import { addDays, daysBetween } from './dates.js';
import { coach, entryTotals, weekSummary } from './nutrition.js';

export const GOAL_MINS = 30;
const W = { checkin: 1, train: 3, posture: 2, fuel: 2, weigh: 1, winddown: 1 };
const TRAIN_KINDS = ['live', 'flare'];

const logsOn = (S, d) => (S.log || []).filter(l => l.date === d);
export const activeMinutes = (S, d) => logsOn(S, d).reduce((a, l) => a + (l.mins || 0), 0);
const weighedOn = (S, d) => typeof S.body?.weights?.[d] === 'number' || typeof S.health?.days?.[d]?.weightKg === 'number';

/** Today's checklist. `targets` = current nutrition targets (or null). */
export function daily(S, today, { hour = 12, liveMins = 20, targets = null } = {}) {
  const logs = logsOn(S, today);
  const ck = (S.checkins || []).find(c => c.date === today) || null;
  const flare = (ck?.pain ?? 0) >= 7;
  const train = logs.filter(l => TRAIN_KINDS.includes(l.kind));
  const postureDone = logs.some(l => l.kind === 'posture') || logs.filter(l => l.kind === 'micro').length >= 3;
  const wind = logs.some(l => l.kind === 'winddown');
  const entries = S.nutrition?.days?.[today]?.entries || [];
  const meals = new Set(entries.map(e => e.meal)).size;
  const tot = entryTotals(entries);
  const fuelDone = meals >= 3 || (targets?.kcal ? tot.kcal >= targets.kcal * 0.8 : false);
  const items = [
    { id: 'checkin', title: 'Morning check-in', sub: ck ? `Pain ${ck.pain}/10 logged` : 'Pain score · 10 seconds', mins: 1, done: !!ck },
    { id: 'train', title: flare ? 'Relief session' : 'Main session', sub: train.length ? `${train.reduce((a, l) => a + (l.mins || 0), 0)} min done` : `${liveMins} min, voice-coached`, mins: liveMins, done: train.length > 0 },
    { id: 'posture', title: 'Posture block', sub: postureDone ? 'Done' : flare ? 'Skip on flare days' : '8 min for your weakest areas', mins: 8, done: postureDone, skip: flare },
    { id: 'fuel', title: 'Log your food', sub: entries.length ? `${Math.round(tot.kcal)}${targets?.kcal ? ` of ${targets.kcal}` : ''} kcal · ${meals} meal${meals === 1 ? '' : 's'}` : 'Breakfast, lunch, dinner', mins: 3, done: fuelDone, progress: Math.min(1, meals / 3) },
    { id: 'weigh', title: 'Weigh in', sub: weighedOn(S, today) ? 'Logged' : 'Morning, after the loo', mins: 0.5, done: weighedOn(S, today) },
    { id: 'winddown', title: 'Evening wind-down', sub: wind ? 'Done' : hour >= 17 ? '5 min before bed' : 'Later today', mins: 5, done: wind, later: hour < 17 && !wind },
  ];
  const live = items.filter(i => !i.skip);
  const score = Math.round((live.reduce((a, i) => a + (i.done ? W[i.id] : 0), 0) / live.reduce((a, i) => a + W[i.id], 0)) * 100);
  const next = live.find(i => !i.done && !i.later) || null;
  return { items, minutes: activeMinutes(S, today), goalMins: GOAL_MINS, plannedMins: Math.round(live.reduce((a, i) => a + i.mins, 0)), score, doneCount: live.filter(i => i.done).length, total: live.length, next };
}

/** Consecutive days (ending today, or yesterday if today isn't done yet) with ≥ 30 active minutes. */
export function streak30(S, today) {
  let d = activeMinutes(S, today) >= GOAL_MINS ? today : addDays(today, -1), n = 0;
  while (activeMinutes(S, d) >= GOAL_MINS && n < 3650) { n++; d = addDays(d, -1); }
  return n;
}
/** Days in the last 7 (incl. today) that reached 30 active minutes. */
export const days30 = (S, today) => Array.from({ length: 7 }, (_, i) => activeMinutes(S, addDays(today, -i))).filter(m => m >= GOAL_MINS).length;

const mean = a => { const x = a.filter(v => v != null); return x.length ? x.reduce((p, c) => p + c, 0) / x.length : null; };
const clamp01 = v => Math.max(0, Math.min(1, v));
const inWeek = (d, today, back = 0) => { const k = daysBetween(d, today) - back * 7; return k >= 0 && k < 7; };

/** One week's raw numbers (back = 0 this week, 1 last week). */
export function weekNumbers(S, today, back = 0) {
  const logs = (S.log || []).filter(l => inWeek(l.date, today, back));
  const ck = (S.checkins || []).filter(c => inWeek(c.date, today, back));
  const hd = Object.entries(S.health && !S.health.paused ? S.health.days || {} : {}).filter(([d]) => inWeek(d, today, back)).map(([, r]) => r);
  const end = addDays(today, -7 * back);
  const ws = weekSummary(S, end);
  return {
    sessions: logs.filter(l => TRAIN_KINDS.includes(l.kind)).length,
    posture: logs.filter(l => l.kind === 'posture').length + Math.floor(logs.filter(l => l.kind === 'micro').length / 3),
    minutes: logs.reduce((a, l) => a + (l.mins || 0), 0),
    avgPain: ck.length ? Math.round(mean(ck.map(c => c.pain)) * 10) / 10 : null, checkins: ck.length,
    sleepH: mean(hd.map(r => (r.sleepMin ? r.sleepMin / 60 : null))), steps: mean(hd.map(r => r.steps ?? null)),
    foodDays: ws.loggedDays, avgKcal: ws.avgKcal, avgP: ws.avgP, onTarget: ws.onTarget, proteinHit: ws.proteinHit,
  };
}

/**
 * Weekly scorecard: five pillars 0–100 (null = not enough data, never a zero).
 * Each pillar carries one sentence of why.
 */
export function weekScore(S, today) {
  const n = weekNumbers(S, today), prev = weekNumbers(S, today, 1), c = coach(S, today), tg = S.nutrition?.targets;
  const P = [];
  P.push({ id: 'train', label: 'Train', icon: 'live', score: Math.round(clamp01(n.sessions / 5) * 100), why: `${n.sessions} of 5 sessions` });
  P.push({ id: 'posture', label: 'Posture', icon: 'you', score: Math.round(clamp01(n.posture / 4) * 100), why: `${n.posture} of 4 posture blocks` });
  if (tg && c.setUp) {
    const fuel = (n.onTarget + n.proteinHit) / 14;
    P.push({ id: 'fuel', label: 'Fuel', icon: 'food', score: Math.round(clamp01(fuel) * 100), why: n.foodDays ? `${n.onTarget} days on calories · ${n.proteinHit} on protein` : 'No food logged this week' });
  } else P.push({ id: 'fuel', label: 'Fuel', icon: 'food', score: null, why: 'Set a goal in Food to score this' });
  const s = c.series, now = s.at(-1), two = s.length > 14 ? s[s.length - 15] : null;
  if (c.setUp && now && two && c.kgNow) {
    const actualWk = (now.trend - two.trend) / 2, prof = c.profile;
    const wantWk = (prof.goal === 'lose' ? -1 : prof.goal === 'gain' ? 1 : 0) * ((prof.ratePct || 0) / 100) * c.kgNow;
    let sc;
    if (prof.goal === 'maintain') sc = 1 - clamp01((Math.abs(actualWk) - 0.002 * c.kgNow) / (0.006 * c.kgNow));
    else sc = wantWk ? clamp01(actualWk / wantWk) : 0;
    if (prof.goal === 'lose' && actualWk < wantWk * 1.6) sc = Math.min(sc, 0.7); // faster than planned isn't better
    P.push({ id: 'body', label: 'Body', icon: 'scale', score: Math.round(sc * 100), why: `Trend ${actualWk > 0 ? '+' : ''}${actualWk.toFixed(2)} kg/week (goal ${wantWk > 0 ? '+' : ''}${wantWk.toFixed(2)})` });
  } else P.push({ id: 'body', label: 'Body', icon: 'scale', score: null, why: 'Needs a goal and 2 weeks of weigh-ins' });
  if (n.avgPain != null) {
    const pain = (10 - n.avgPain) / 10, sleep = n.sleepH != null ? clamp01(n.sleepH / 7.5) : null;
    const sc = sleep != null ? (pain + sleep) / 2 : pain;
    P.push({ id: 'recover', label: 'Recover', icon: 'moon', score: Math.round(sc * 100), why: `Pain ${n.avgPain}/10${prev.avgPain != null ? ` (${n.avgPain < prev.avgPain ? 'down' : n.avgPain > prev.avgPain ? 'up' : 'same'} vs last week)` : ''}${n.sleepH != null ? ` · ${n.sleepH.toFixed(1)} h sleep` : ''}` });
  } else P.push({ id: 'recover', label: 'Recover', icon: 'moon', score: null, why: 'Check in to score this' });
  const scored = P.filter(p => p.score != null);
  const overall = scored.length ? Math.round(scored.reduce((a, p) => a + p.score, 0) / scored.length) : null;
  const weakest = scored.length ? scored.reduce((a, p) => (p.score < a.score ? p : a)) : null;
  return { pillars: P, overall, weakest, now: n, prev, coach: c };
}
