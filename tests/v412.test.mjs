// v4.12: Saved Moves audit sub-states, January micro, small repairs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lib, json, AYAAN } from './helpers.mjs';
import { makeCtx } from '../app/js/engine/context.js';
import { buildLive } from '../app/js/engine/live.js';
import { validateSavedCatalogue, REVIEW_STATES } from '../app/js/engine/saved.js';
import { buildJanuaryMicro, JANUARY_MICRO } from '../app/js/engine/impactful.js';
import { normalise } from '../app/js/store.js';

const TODAY = '2026-12-29';
const SAVED = json('data/saved-moves.json').entries;
const baseS = (o = {}) => normalise({ results: AYAAN, checkins: [], log: [], exLog: [], profile: { extIntolerant: { since: '2026-09-26' } }, ...o });
const idsOf = w => w.sections.flatMap(s => s.items.map(i => i.id));

test('reviewState: 2 modify-candidate-gated / 3 redundant / 4 avoid-until-watched, verdict stays unreviewed', () => {
  const un = SAVED.filter(e => e.verdict === 'unreviewed');
  assert.equal(un.length, 9);
  const count = rs => un.filter(e => e.reviewState === rs).length;
  assert.deepEqual(REVIEW_STATES.map(count), [2, 3, 4]);
  for (const e of SAVED) if (e.verdict !== 'unreviewed') assert.equal(e.reviewState, undefined, e.id);
  assert.deepEqual(validateSavedCatalogue(SAVED, lib), []);
  // sub-state never makes an entry prescribable
  const S = baseS(), c = makeCtx(S, TODAY);
  const w = buildLive(lib, c, { mins: 2, variant: 'custom', S, saved: SAVED, ids: un.map(e => e.id) });
  assert.equal(w.kind, 'flare');
  for (const id of idsOf(w)) assert.ok(!un.some(e => e.id === id));
});

test('validator: closed reviewState enum, substitute existence for every verdict, banned scan covers modification', () => {
  const clone = () => JSON.parse(JSON.stringify(SAVED));
  let bad = clone(); bad.find(e => e.verdict === 'unreviewed').reviewState = 'looks-fine';
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('reviewState')));
  bad = clone(); delete bad.find(e => e.verdict === 'unreviewed').reviewState;
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('reviewState')));
  bad = clone(); bad.find(e => e.verdict === 'modify').reviewState = 'avoid-until-watched';
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('reviewState')));
  bad = clone(); bad.find(e => e.verdict === 'modify').substituteId = 'no-such-move';
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('substitute')));
  bad = clone(); bad.find(e => e.verdict === 'unreviewed').substituteId = 'no-such-move';
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('substitute')));
  bad = clone(); bad.find(e => e.verdict === 'modify').modification += ' Finish with a press-up.';
  assert.ok(validateSavedCatalogue(bad, lib).some(p => p.includes('banned')));
});

test('january micro: figure-4 + single knee-to-chest + bird-dog, counts as done; pain 7+ is relief only', () => {
  assert.deepEqual(JANUARY_MICRO.map(([id]) => id), ['figure4', 'kneechest', 'birddog']);
  const S = baseS(), c = makeCtx(S, TODAY);
  const w = buildJanuaryMicro(lib, c);
  assert.equal(w.kind, 'janmicro');
  assert.deepEqual(idsOf(w), ['figure4', 'kneechest', 'birddog']);
  assert.ok(w.reasons.join(' ').includes('counts as done'));
  assert.ok(w.reasons.join(' ').includes('two weeks'));
  assert.deepEqual(idsOf(buildLive(lib, c, { mins: 2, variant: 'janmicro', S, saved: SAVED })), idsOf(w));
  const flareS = baseS({ checkins: [{ date: TODAY, pain: 7 }] });
  const f = buildJanuaryMicro(lib, makeCtx(flareS, TODAY));
  assert.equal(f.kind, 'flare');
  assert.ok(!idsOf(f).includes('birddog'), 'no strength work at pain 7+');
  assert.equal(buildLive(lib, makeCtx(flareS, TODAY), { mins: 2, variant: 'janmicro', S: flareS, saved: SAVED }).kind, 'flare');
});

test('small repairs wired: note autosave debounce, tried on completion not tap, em-dash dose hidden', () => {
  const screen = readFileSync(new URL('../app/js/screens/saved.js', import.meta.url), 'utf8');
  assert.ok(screen.includes('setTimeout(() => set({ note:'), 'debounced autosave');
  assert.ok(!/Try it[\s\S]{0,200}set\(\{ tried: true/.test(screen), 'Try tap must not mark tried');
  assert.ok(screen.includes("e.dose !== '—'"), 'em-dash dose hidden in list');
  const session = readFileSync(new URL('../app/js/live/session.js', import.meta.url), 'utf8');
  assert.ok(session.includes("id.startsWith('sv-')") && session.includes('tried: true'), 'finish() marks saved moves tried');
});
