// Nutrition coach: trend weight, adaptive expenditure, targets and their safety floors, food search.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { json } from './helpers.mjs';
import { addDays } from '../app/js/engine/dates.js';
import { trendSeries, trendMap, expenditure, targets, bmr, portion, searchFoods, intakeByDay, weighIns, coach, fromOpenFoodFacts, calorieFloor, KCAL_PER_KG } from '../app/js/engine/nutrition.js';

const START = '2026-08-01';
// deterministic noise
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const noise = a => (rnd() - 0.5) * 2 * a;

function simulate({ days = 70, tdee = 2500, intakeKcal = 2000, kg0 = 82, logEvery = 1, weighEvery = 1, wNoise = 0.6, iNoise = 150 }) {
  const weights = {}, intake = {}; let kg = kg0;
  for (let i = 0; i < days; i++) {
    const d = addDays(START, i);
    const eat = intakeKcal + noise(iNoise);
    kg += (eat - tdee) / KCAL_PER_KG;
    if (i % weighEvery === 0) weights[d] = Math.round((kg + noise(wNoise)) * 10) / 10;
    if (i % logEvery === 0) intake[d] = { kcal: Math.round(eat), complete: true };
  }
  return { weights, intake, today: addDays(START, days - 1), kg };
}

test('trend weight smooths noise and follows the real change', () => {
  const { weights, today, kg } = simulate({});
  const s = trendSeries(weights, today);
  assert.equal(s.length, 70);
  assert.ok(Math.abs(s.at(-1).trend - kg) < 0.9, `trend ${s.at(-1).trend} vs true ${kg}`);
  const jumps = s.slice(1).map((x, i) => Math.abs(x.trend - s[i].trend));
  assert.ok(Math.max(...jumps) < 0.25, 'a single weigh-in never moves the trend by much');
});

test('expenditure converges on the true value from a wrong starting guess', () => {
  for (const [tdee, eat] of [[2500, 2000], [2200, 2600], [2800, 2800]]) {
    const { weights, intake, today } = simulate({ tdee, intakeKcal: eat, days: 84 });
    const tm = trendMap(trendSeries(weights, today));
    const e = expenditure({ intake, trend: tm, profile: {}, today });
    assert.ok(Math.abs(e.tdee - tdee) < 200, `true ${tdee}, eating ${eat}: estimated ${e.tdee} (started ${e.initial})`);
    assert.equal(e.confidence, 'good');
  }
});

test('expenditure works with sparse weigh-ins and gaps in logging', () => {
  const { weights, intake, today } = simulate({ tdee: 2400, intakeKcal: 1900, days: 90, weighEvery: 3, logEvery: 2 });
  const e = expenditure({ intake, trend: trendMap(trendSeries(weights, today)), profile: {}, today });
  assert.ok(Math.abs(e.tdee - 2400) < 250, `estimated ${e.tdee}`);
});

test('expenditure never moves more than 40 kcal a day, and incomplete days are ignored', () => {
  const { weights, intake, today } = simulate({ days: 60 });
  const e = expenditure({ intake, trend: trendMap(trendSeries(weights, today)), profile: {}, today });
  for (let i = 1; i < e.series.length; i++) assert.ok(Math.abs(e.series[i].tdee - e.series[i - 1].tdee) <= 40);
  const junk = Object.fromEntries(Object.keys(intake).map(d => [d, { kcal: 400, complete: false }]));
  const e2 = expenditure({ intake: junk, trend: trendMap(trendSeries(weights, today)), profile: {}, today });
  assert.equal(e2.confidence, 'initial');
  assert.equal(e2.tdee, e2.initial);
});

test('targets: safe rates, calorie floors, macros add up', () => {
  const prof = { sex: 'male', birthYear: 1995, heightCm: 178, proteinGPerKg: 1.8, macroStyle: 'balanced' };
  const t = targets({ tdee: 2600, kg: 85, goal: 'lose', ratePct: 0.5, profile: prof, today: '2026-12-03' });
  assert.equal(t.delta, Math.round(-0.005 * 85 * 7700 / 7));
  assert.ok(Math.abs(t.p * 4 + t.c * 4 + t.f * 9 - t.kcal) < 25, 'macros add up to the calories');
  assert.equal(t.p, Math.round(1.8 * 85));
  // a crazy rate is capped at 1 %/week
  const fast = targets({ tdee: 2600, kg: 85, goal: 'lose', ratePct: 3, profile: prof, today: '2026-12-03' });
  assert.equal(fast.rate, -1);
  // never below the floor
  const small = targets({ tdee: 1500, kg: 55, goal: 'lose', ratePct: 1, profile: { sex: 'female', birthYear: 1990, heightCm: 160 }, today: '2026-12-03' });
  assert.ok(small.kcal >= 1200 && small.floorHit);
  assert.ok(small.kcal >= bmr({ sex: 'female', age: 36, heightCm: 160, kg: 55 }));
  assert.equal(calorieFloor({ sex: 'male' }, 70, '2026-12-03'), 1500);
  // gain capped at 0.5 %
  assert.equal(targets({ tdee: 2600, kg: 70, goal: 'gain', ratePct: 2, profile: {}, today: '2026-12-03' }).rate, 0.5);
  for (const k of ['kcal', 'p', 'c', 'f']) assert.ok(small[k] >= 0);
});

test('food logs win over synced calories; manual weigh-ins win over synced', () => {
  const S = { health: { days: { '2026-11-01': { caloriesIn: 2100, weightKg: 80 }, '2026-11-02': { caloriesIn: 1800, weightKg: 79.8 } } },
    nutrition: { days: { '2026-11-02': { entries: [{ kcal: 500, p: 30, c: 50, f: 20 }, { kcal: 700, p: 40, c: 60, f: 30 }] }, '2026-11-03': { entries: [{ kcal: 300 }], complete: false } } },
    body: { weights: { '2026-11-02': 79.5 } } };
  const i = intakeByDay(S);
  assert.equal(i['2026-11-01'].kcal, 2100); assert.equal(i['2026-11-01'].source, 'sync');
  assert.equal(i['2026-11-02'].kcal, 1200); assert.equal(i['2026-11-02'].p, 70);
  assert.equal(i['2026-11-03'].complete, false);
  assert.equal(weighIns(S)['2026-11-02'], 79.5);
  const c = coach({ ...S, nutrition: { ...S.nutrition, profile: { goal: 'lose', ratePct: 0.5 } } }, '2026-11-03');
  assert.ok(c.setUp && c.checkinDue && c.suggested.kcal > 0);
});

test('food database: valid records, every food has servings, search finds common foods', () => {
  const db = json('data/foods.json');
  assert.ok(db.foods.length >= 150, `${db.foods.length} foods`);
  const ids = new Set();
  for (const f of db.foods) {
    assert.ok(f.id && !ids.has(f.id), `unique id ${f.id}`); ids.add(f.id);
    for (const k of ['kcal', 'p', 'c', 'f']) assert.ok(typeof f[k] === 'number' && f[k] >= 0, `${f.id}.${k}`);
    // Atwater check: energy within 25 % of 4/4/9 (alcohol and fibre explain the rest)
    const atw = f.p * 4 + f.c * 4 + f.f * 9;
    if (f.kcal > 40 && !(f.tags || []).includes('alcohol')) assert.ok(Math.abs(atw - f.kcal) / f.kcal < 0.25, `${f.id}: ${f.kcal} kcal vs ${Math.round(atw)} from macros`);
    assert.ok(Array.isArray(f.servings) && f.servings.length >= 1 && f.servings.every(s => s.g > 0 && s.label), `${f.id} servings`);
    assert.ok(db.categories[f.cat], `${f.id} category ${f.cat}`);
  }
  for (const q of ['roti', 'dal', 'chicken breast', 'egg', 'oats', 'banana', 'paneer', 'rice', 'whey', 'greek yogurt']) assert.ok(searchFoods(db.foods, q).length > 0, q);
  assert.equal(searchFoods(db.foods, 'egg')[0].id.startsWith('egg'), true);
  const roti = db.foods.find(f => f.id === 'roti');
  assert.equal(portion(roti, roti.per * 2).kcal, roti.kcal * 2);
});

test('Open Food Facts products map to food records, junk is rejected', () => {
  const f = fromOpenFoodFacts({ product_name: 'Peanut butter', brands: 'Acme, Other', serving_quantity: '32', nutriments: { 'energy-kcal_100g': 588, proteins_100g: 25, carbohydrates_100g: 20, fat_100g: 50, fiber_100g: '6' } }, '123');
  assert.equal(f.kcal, 588); assert.equal(f.brand, 'Acme'); assert.equal(f.servings[0].g, 32); assert.equal(f.fiber, 6);
  assert.equal(fromOpenFoodFacts({ product_name: 'x', nutriments: {} }), null);
});
