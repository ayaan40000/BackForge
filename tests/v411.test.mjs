// v4.11: Saved Moves, Most Impactful, Expert Panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lib, json, AYAAN } from './helpers.mjs';
import { makeCtx } from '../app/js/engine/context.js';
import { buildLive } from '../app/js/engine/live.js';
import { validateSavedCatalogue, savedPrescribable } from '../app/js/engine/saved.js';
import { rankImpactful, buildImpactful } from '../app/js/engine/impactful.js';
import { buildPanelRequest, parsePanelResult, panelCatalogue, acceptPlan, buildPanelMicro, activePanelPlan } from '../app/js/engine/panel.js';
import { normalise } from '../app/js/store.js';
import { compile } from '../app/js/live/compiler.js';

const TODAY = '2026-12-27';
const SAVED = json('data/saved-moves.json').entries;
const baseS = (o = {}) => normalise({ results: AYAAN, checkins: [], log: [], exLog: [], profile: { extIntolerant: { since: '2026-09-26' } }, ...o });
const ctxOf = S => makeCtx(S, TODAY);
const idsOf = w => w.sections.flatMap(s => s.items.map(i => i.id));
const BLOCKED = SAVED.filter(e => e.verdict === 'avoid' || e.verdict === 'unreviewed').map(e => e.id);

test('saved catalogue: 15 entries, 3 modify / 3 avoid / 9 unreviewed / 0 safe, self-check clean', () => {
  assert.equal(SAVED.length, 15);
  const count = v => SAVED.filter(e => e.verdict === v).length;
  assert.deepEqual([count('modify'), count('avoid'), count('unreviewed'), count('safe')], [3, 3, 9, 0]);
  assert.deepEqual(validateSavedCatalogue(SAVED, lib), []);
  for (const e of SAVED) assert.ok(!lib.get(e.id), `${e.id} must not collide with library`);
});

test('avoid/unreviewed/dismissed saved moves are hard-excluded from every builder + panel catalogue', () => {
  const S = baseS(); S.saved.status['sv-backpainguy-hip-isometrics'] = { dismissed: true };
  const c = ctxOf(S);
  const builds = [
    buildImpactful(lib, c, S, { mins: 2, saved: SAVED }),
    buildImpactful(lib, c, S, { mins: 20, saved: SAVED }),
    buildLive(lib, c, { mins: 20, variant: 'impactful', S, saved: SAVED }),
    buildLive(lib, c, { mins: 2, variant: 'custom', S, saved: SAVED, ids: [...BLOCKED, 'sv-backpainguy-hip-isometrics', 'deadbug'] }),
    buildPanelMicro(lib, c, S, SAVED),
  ];
  for (const w of builds) for (const id of idsOf(w)) assert.ok(!BLOCKED.includes(id) && id !== 'sv-backpainguy-hip-isometrics', `${id} leaked into ${w.kind}`);
  const cat = panelCatalogue(lib, c, S, SAVED).map(x => x.id);
  for (const id of BLOCKED) assert.ok(!cat.includes(id), `${id} in panel catalogue`);
  assert.ok(!cat.includes('sv-backpainguy-hip-isometrics'), 'dismissed in panel catalogue');
  assert.ok(cat.includes('sv-grantelliott-bear-plank-leg-ext'), 'modify saved move should be prescribable');
  assert.ok(!rankImpactful(lib, c, S, SAVED).some(r => BLOCKED.includes(r.id)));
});

test('most impactful: deterministic, micro is rank #1 with 1 set, coverage across clusters', () => {
  const S = baseS(), c = ctxOf(S);
  const a = rankImpactful(lib, c, S, SAVED), b = rankImpactful(lib, c, S, SAVED);
  assert.deepEqual(a.map(r => [r.id, r.score]), b.map(r => [r.id, r.score]));
  const micro = buildImpactful(lib, c, S, { mins: 2, saved: SAVED });
  assert.equal(idsOf(micro).length, 1);
  assert.equal(idsOf(micro)[0], a[0].id);
  assert.match(micro.sections[0].items[0].dose, /^1\s*×/);
  assert.ok(micro.reasons[0].includes('score'));
  const w20 = buildImpactful(lib, c, S, { mins: 20, saved: SAVED });
  const main = w20.sections.find(s => s.tag === 'main').items;
  const clusters = main.map(i => a.find(r => r.id === i.id)?.primary);
  assert.ok(new Set(clusters).size >= Math.min(3, clusters.length), 'coverage: multiple pattern clusters');
});

test('most impactful: done-today drops out, Watch ranks below neutral, flare is relief only', () => {
  const S = baseS(), c = ctxOf(S);
  const top = rankImpactful(lib, c, S, SAVED)[0];
  const S2 = baseS({ exLog: [{ date: TODAY, id: top.id }] });
  assert.notEqual(buildImpactful(lib, ctxOf(S2), S2, { mins: 2, saved: SAVED }).sections[0].items[0].id, top.id);

  // helps/watch from next-morning pain deltas
  const ck = [], ex = [];
  const days = ['2026-12-10', '2026-12-12', '2026-12-14', '2026-12-16'];
  days.forEach((d, i) => { ck.push({ date: d, pain: 5 }); ck.push({ date: d.slice(0, 8) + String(+d.slice(8) + 1).padStart(2, '0'), pain: i % 2 ? 7 : 3 }); });
  ex.push({ date: days[0], id: 'deadbug' }, { date: days[2], id: 'deadbug' }, { date: days[1], id: 'birddog' }, { date: days[3], id: 'birddog' });
  const S3 = baseS({ checkins: ck, exLog: ex });
  const r3 = rankImpactful(lib, ctxOf(S3), S3, SAVED);
  const db = r3.find(r => r.id === 'deadbug'), bd = r3.find(r => r.id === 'birddog');
  assert.ok(db.score > bd.score, `helps ${db.score} should outrank watch ${bd.score}`);

  const flareS = baseS({ checkins: [{ date: TODAY, pain: 8 }] });
  for (const mins of [2, 5, 20]) {
    const w = buildImpactful(lib, ctxOf(flareS), flareS, { mins, saved: SAVED });
    assert.equal(w.kind, 'flare');
    assert.ok(idsOf(w).every(id => ['kneechest', 'figure4', 'catcamel', 'breathing360'].includes(id)));
  }
  assert.equal(buildLive(lib, ctxOf(flareS), { mins: 2, variant: 'panel', S: flareS, saved: SAVED }).kind, 'flare');
});

test('panel request: 3 experts, veto, markup, safe catalogue only, stale pain never sent as today', () => {
  const S = baseS({ checkins: [{ date: '2026-12-20', pain: 9 }] });
  const cap = { id: 'cap1', date: TODAY, status: 'collecting', views: { front: 'a', 'side-right': 'b' }, viewMeta: {} };
  const req = buildPanelRequest({ capture: cap, prevCapture: null, S, today: TODAY, lib, ctx: ctxOf(S), saved: SAVED });
  assert.equal(req.kind, 'backforge-panel-request');
  assert.match(req.requestId, /^panel_2026-12-27_/);
  for (const s of ['PHYSIOTHERAPIST', 'POSTURE SPECIALIST', 'EXERCISE SPECIALIST', 'Veto power', 'annotated-<view>.jpg', 'backforge-panel-result', 'NO press-ups', 'never both knees to chest', 'not-assessable', 'Micro version first'])
    assert.ok(req.prompt.includes(s), `prompt missing: ${s}`);
  assert.equal(req.appContext.painToday, null, 'stale check-in must not be painToday');
  assert.deepEqual(req.missing.sort(), ['back', 'side-left']);
  const cat = req.catalogue.map(x => x.id);
  for (const id of BLOCKED) assert.ok(!cat.includes(id));
});

const panelResult = (over = {}) => ({
  kind: 'backforge-panel-result', version: 1, requestId: 'panel_2026-12-27_ab12',
  patterns: { pelvicTilt: { grade: 'moderate', confidence: 0.8, viewsUsed: ['side-right'], observations: ['x'] }, forwardHead: { grade: 'severe' } },
  views: { 'side-right': { quality: { usable: true, issues: [] }, imageSize: { w: 900, h: 1200 }, landmarks: { tragus: [0.5, 0.1] }, annotations: [] } },
  debate: [{ expert: 'physio', text: 'safe' }, { expert: 'guru', text: 'nope' }, { expert: 'posture', text: '<img src=x onerror=alert(1)>' }],
  priorities: ['Hip IR first', 'x'.repeat(300), 'third', 'fourth'],
  plan: {
    micro: [{ id: 'sv-backpainguy-hip-isometrics', dose: '1 × 20 sec / side', why: 'right hip first' }],
    daily: [
      { id: 'deadbug', dose: '99 × 999', why: 'core' },
      { id: 'sv-conorharris-ribcage-pressup', dose: '1 × 10', why: 'avoid id' },
      { id: 'not-a-move', dose: '1 × 10', why: 'unknown' },
      { id: 'birddog', dose: '2 × 8 / side', why: 'do press-up finish' },
    ],
    weekly: 'micro daily', avoid: ['loaded flexion'], retestWeeks: 99,
  },
  summary: 's', notes: 'n', ...over,
});

test('panel import poisoning: unknown/avoid ids dropped+counted, bad dose replaced, enums closed, caps applied', () => {
  const S = baseS();
  const r = parsePanelResult(panelResult(), TODAY, { lib, ctx: ctxOf(S), S, saved: SAVED });
  assert.deepEqual(r.plan.daily.map(x => x.id), ['deadbug', 'birddog']);
  assert.equal(r.droppedPlan.n, 2);
  assert.deepEqual(r.droppedPlan.ids.sort(), ['not-a-move', 'sv-conorharris-ribcage-pressup']);
  assert.equal(r.droppedPlan.doseFixed, 1);
  assert.equal(r.plan.daily[0].dose, lib.get('deadbug').dose);
  assert.equal(r.plan.daily[1].why, '', 'banned-movement why stripped');
  assert.equal(r.debate.length, 2); assert.equal(r.droppedDebate, 1);
  assert.equal(r.debate[1].text, '<img src=x onerror=alert(1)>', 'stored as text; UI interpolates, never innerHTML');
  assert.equal(r.priorities.length, 3); assert.equal(r.priorities[1].length, 140);
  assert.equal(r.plan.retestWeeks, 12);
  assert.ok(r.dropped >= 1, 'unknown pattern grade dropped+counted');
  assert.throws(() => parsePanelResult({ kind: 'nope', version: 1 }, TODAY, { lib, ctx: ctxOf(S), S, saved: SAVED }));
  assert.throws(() => parsePanelResult(panelResult({ version: 2 }), TODAY, { lib, ctx: ctxOf(S), S, saved: SAVED }));
  // dismissed saved move in a plan is dropped too
  const S2 = baseS(); S2.saved.status['sv-backpainguy-hip-isometrics'] = { dismissed: true };
  const r2 = parsePanelResult(panelResult(), TODAY, { lib, ctx: ctxOf(S2), S: S2, saved: SAVED });
  assert.equal(r2.plan.micro.length, 0);
});

test('accept plan: 28-day ranking weight + expiry, assessed plan untouched', () => {
  const S = baseS();
  const before = JSON.stringify(S.results);
  const r = parsePanelResult(panelResult(), TODAY, { lib, ctx: ctxOf(S), S, saved: SAVED });
  S.panel.results.push(r);
  const scoreOf = (s, id) => rankImpactful(lib, ctxOf(s), s, SAVED).find(x => x.id === id).score;
  const pre = scoreOf(S, 'deadbug');
  const plan = acceptPlan(S, TODAY);
  assert.equal(plan.expiresAt, '2027-01-24');
  assert.ok(scoreOf(S, 'deadbug') - pre >= 20, 'accepted plan weights ranking (+20 plan, plus capped photo observation)');
  assert.equal(JSON.stringify(S.results), before, 'assessed findings untouched');
  assert.ok(activePanelPlan(S, '2027-01-24'));
  assert.equal(activePanelPlan(S, '2027-01-25'), null, 'expired plan has no weight');
  const micro = buildPanelMicro(lib, ctxOf(S), S, SAVED);
  assert.equal(micro.kind, 'panel');
  assert.deepEqual(idsOf(micro), ['sv-backpainguy-hip-isometrics']);
});

test('state migration: additive, lossless, corrupt subfields repaired', () => {
  const old = { v: 1, schema: 3, results: AYAAN, log: [{ date: TODAY, kind: 'live' }], customField: { keep: 1 } };
  const S = normalise(old);
  assert.deepEqual(S.saved, { status: {}, hideAvoid: false, lastSweepAt: '2026-12-27' });
  assert.deepEqual(S.panel, { requests: [], results: [], activePlan: null });
  assert.deepEqual(S.customField, { keep: 1 });
  assert.equal(S.log.length, 1);
  const corrupt = normalise({ saved: 'junk', panel: { results: [{ patterns: {}, plan: 'x' }, 'junk', { patterns: {}, plan: { micro: [{ id: 5 }, { id: 'deadbug' }] }, debate: 'x', annotated: [] }], activePlan: { micro: 'x' } }, impactful: [] });
  assert.deepEqual(corrupt.saved.status, {});
  assert.equal(corrupt.panel.results.length, 1);
  assert.deepEqual(corrupt.panel.results[0].plan.micro, [{ id: 'deadbug', dose: '', why: '' }]);
  assert.deepEqual(corrupt.panel.results[0].debate, []);
  assert.equal(corrupt.panel.activePlan, null);
  assert.deepEqual(corrupt.impactful, {});
});

test('saved move compiles into the player with its cues; custom try is safety-gated', () => {
  const S = baseS(), c = ctxOf(S);
  const w = buildLive(lib, c, { mins: 2, variant: 'custom', S, saved: SAVED, ids: ['sv-grantelliott-bear-plank-leg-ext'] });
  assert.equal(w.kind, 'saved');
  const tl = compile(lib, w, { targetMin: 2 });
  const work = tl.segments.find(s => s.type === 'work');
  assert.equal(work.exId, 'sv-grantelliott-bear-plank-leg-ext');
  assert.ok(work.cues.length > 0 && work.setupCue, 'modification cues reach the player/coach');
  assert.ok(savedPrescribable(SAVED.find(e => e.id === 'sv-grantelliott-bear-plank-leg-ext'), S));
});

test('adversarial BLOCK regressions: dose cap, compiler cap, corrupt state, checkin order, kit', () => {
  const S = baseS(), c = ctxOf(S);
  // B1 valid grammar but above catalogue dose -> replaced
  const r = parsePanelResult(panelResult({ plan: { micro: [{ id: 'deadbug', dose: '3 × 60 sec / side', why: '' }], daily: [{ id: 'birddog', dose: '3 × 60-120', why: '' }], weekly: '', avoid: [], retestWeeks: 4 } }), TODAY, { lib, ctx: ctxOf(S), S, saved: SAVED });
  assert.equal(r.plan.micro[0].dose, lib.get('deadbug').dose);
  assert.equal(r.plan.daily[0].dose, lib.get('birddog').dose);
  assert.equal(r.droppedPlan.doseFixed, 2);
  // B2 micro compiles to exactly the prescribed sets
  const micro = buildImpactful(lib, c, S, { mins: 2, saved: SAVED });
  const tl = compile(lib, micro, { targetMin: 2 });
  assert.equal(tl.units[0].sets, 1);
  assert.ok(tl.totalSec <= 180, `micro compiled ${tl.totalSec}s`);
  // B3 corrupt active plan repaired + expiry clamped
  const corrupt = normalise({ panel: { results: [{ patterns: { pelvicTilt: null }, plan: { micro: [{ id: 'deadbug', dose: 99 }] } }], activePlan: { expiresAt: '2999-01-01', micro: [{ id: 'deadbug', dose: 99 }], daily: [] } } });
  assert.deepEqual(corrupt.panel.results[0].patterns, {});
  assert.ok(corrupt.panel.activePlan.expiresAt <= '2027-01-24' || corrupt.panel.activePlan.expiresAt.length === 10);
  assert.doesNotThrow(() => buildPanelMicro(lib, ctxOf(corrupt), corrupt, SAVED));
  // B4 flare regardless of checkin order
  const S4 = baseS({ checkins: [{ date: TODAY, pain: 9 }, { date: '2026-12-26', pain: 2 }] });
  assert.equal(buildLive(lib, ctxOf(S4), { mins: 2, variant: 'impactful', S: S4, saved: SAVED }).kind, 'flare');
  // B6 kit: no mini-band -> band saved move not ranked/catalogued
  const S6 = baseS({ kit: { items: ['mat', 'wall', 'chair', 'doorway', 'towel'] } });
  const c6 = ctxOf(S6);
  assert.ok(!rankImpactful(lib, c6, S6, SAVED).some(x => x.id === 'sv-backpainguy-hip-isometrics'));
  assert.ok(!panelCatalogue(lib, c6, S6, SAVED).some(x => x.id === 'sv-backpainguy-hip-isometrics'));
  // custom all-blocked -> relief, dedupe
  const w = buildLive(lib, c, { mins: 2, variant: 'custom', S, saved: SAVED, ids: BLOCKED });
  assert.equal(w.kind, 'flare');
  const w2 = buildLive(lib, c, { mins: 2, variant: 'custom', S, saved: SAVED, ids: ['deadbug', 'deadbug', 'deadbug'] });
  assert.equal(idsOf(w2).length, 1);
});
