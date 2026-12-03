// Daily 30 checklist, streaks, weekly scorecard, and the wind-down Live variant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lib, AYAAN } from './helpers.mjs';
import { daily, streak30, days30, weekScore } from '../app/js/engine/daily.js';
import { buildLive, WIND_DOWN } from '../app/js/engine/live.js';
import { makeCtx } from '../app/js/engine/context.js';
import { exclusionReason } from '../app/js/engine/library.js';
import { addDays } from '../app/js/engine/dates.js';

const T = '2026-12-03';
const base = (o = {}) => ({ log: [], checkins: [], exLog: [], health: { days: {} }, nutrition: { days: {} }, body: { weights: {} }, ...o });

test('Daily 30 ticks itself from what you log', () => {
  const empty = daily(base(), T, { hour: 9 });
  assert.equal(empty.score, 0); assert.equal(empty.next.id, 'checkin');
  assert.ok(empty.plannedMins >= 30, `plan adds up to ${empty.plannedMins} min`);
  const S = base({
    checkins: [{ date: T, pain: 2 }], log: [{ date: T, kind: 'live', mins: 22 }, { date: T, kind: 'posture', mins: 8 }],
    nutrition: { days: { [T]: { entries: [{ meal: 'breakfast', kcal: 500 }, { meal: 'lunch', kcal: 700 }, { meal: 'dinner', kcal: 800 }] } } }, body: { weights: { [T]: 80 } },
  });
  const d = daily(S, T, { hour: 20 });
  assert.equal(d.minutes, 30);
  assert.deepEqual(d.items.filter(i => !i.done).map(i => i.id), ['winddown']);
  assert.equal(d.next.id, 'winddown');
  assert.ok(d.score >= 85 && d.score < 100);
});

test('flare day: relief replaces the main session and the posture block is skipped, not failed', () => {
  const d = daily(base({ checkins: [{ date: T, pain: 8 }], log: [{ date: T, kind: 'flare', mins: 12 }] }), T);
  assert.equal(d.items.find(i => i.id === 'train').title, 'Relief session');
  assert.ok(d.items.find(i => i.id === 'posture').skip);
  assert.equal(d.total, 5);
});

test('30-minute streak counts back from today or yesterday', () => {
  const log = [0, 1, 2, 4].map(i => ({ date: addDays(T, -i - 1), kind: 'live', mins: 30 }));
  assert.equal(streak30(base({ log }), T), 3, 'yesterday back three days');
  assert.equal(streak30(base({ log: [...log, { date: T, kind: 'live', mins: 20 }, { date: T, kind: 'winddown', mins: 10 }] }), T), 4);
  assert.equal(days30(base({ log }), T), 4);
});

test('weekly scorecard: missing data is null, never zero; pillars explain themselves', () => {
  const w = weekScore(base(), T);
  assert.equal(w.pillars.find(p => p.id === 'fuel').score, null);
  assert.equal(w.pillars.find(p => p.id === 'body').score, null);
  assert.equal(w.pillars.find(p => p.id === 'recover').score, null);
  assert.equal(w.pillars.find(p => p.id === 'train').score, 0);
  for (const p of w.pillars) assert.ok(p.why.length > 3);
  // a losing week on plan scores the body pillar high
  const weights = {}; for (let i = 0; i < 30; i++) weights[addDays(T, -29 + i)] = 90 - i * 0.065;
  const S = base({ body: { weights }, nutrition: { days: {}, profile: { goal: 'lose', ratePct: 0.5 }, targets: { kcal: 2000, p: 160, setOn: T } },
    checkins: [0, 1, 2].map(i => ({ date: addDays(T, -i), pain: 2 })), log: [0, 1, 2, 3, 4].map(i => ({ date: addDays(T, -i), kind: 'live', mins: 25 })) });
  const w2 = weekScore(S, T);
  assert.ok(w2.pillars.find(p => p.id === 'body').score >= 60, JSON.stringify(w2.pillars.find(p => p.id === 'body')));
  assert.equal(w2.pillars.find(p => p.id === 'train').score, 100);
  assert.ok(w2.overall > 0 && w2.weakest);
});

test('wind-down: gentle, safe for an extension-intolerant profile, never on top of a flare', () => {
  const ctx = makeCtx({ results: AYAAN, checkins: [], log: [], exLog: [] }, T);
  const w = buildLive(lib, ctx, { mins: 6, variant: 'winddown' });
  assert.equal(w.kind, 'winddown');
  const ids = w.sections.flatMap(s => s.items.map(i => i.id));
  assert.ok(ids.length >= 3);
  for (const id of ids) { assert.ok(WIND_DOWN.includes(id)); assert.equal(exclusionReason(lib.get(id), ctx.flags), null, id); assert.notEqual(lib.get(id).spinal_load, 'extension'); }
  const flare = buildLive(lib, makeCtx({ results: AYAAN, checkins: [{ date: T, pain: 8 }], log: [], exLog: [] }, T), { mins: 6, variant: 'winddown' });
  assert.equal(flare.kind, 'flare');
});
