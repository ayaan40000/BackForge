// v4.13: offline shell, migration hardening, accessibility repairs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { normalise } from '../app/js/store.js';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('migration: corrupt entries dropped, pain clamped, profile repaired, unknowns kept', () => {
  const S = normalise({
    log: [null, 'x', { date: '2026-12-01', kind: 'live' }, { date: 'nope' }],
    checkins: [{ date: '2026-12-01', pain: 99 }, { date: '2026-12-02', pain: -3 }, null],
    exLog: [{ date: '2026-12-01', id: 'bird-dog' }, { date: '2026-12-01' }],
    profile: 'corrupt', futureField: { keep: true },
  });
  assert.equal(S.log.length, 1);
  assert.deepEqual(S.checkins.map(c => c.pain), [10, 0]);
  assert.equal(S.exLog.length, 1);
  assert.deepEqual(S.profile, {});
  assert.deepEqual(S.futureField, { keep: true });
  assert.deepEqual(normalise([1, 2]).log, []);
});

test('service worker: precache exists on disk, errors/range never cached, offline nav fallback', () => {
  const sw = read('sw.js');
  const list = [...sw.matchAll(/^  '([^']+)',?$/gm)].map(m => m[1]);
  assert.ok(list.length > 70, 'shell + js + data precached');
  for (const u of list) if (u !== './') assert.ok(existsSync(new URL('../' + u, import.meta.url)), u);
  assert.match(sw, /r\.ok/);
  assert.match(sw, /headers\.has\('range'\)/);
  assert.match(sw, /mode === 'navigate'/);
  assert.match(sw, /bf-4\.13\.0/);
  assert.ok(!list.some(u => u.includes('app/voice/') && u.endsWith('.m4a')), 'voice pack not precached');
});

test('accessibility wiring: skip link, no nested interactive mini-player, keyboard timeline, save banner', () => {
  const main = read('app/js/main.js'), live = read('app/js/screens/live.js'), store = read('app/js/store.js');
  assert.match(main, /skip-link/);
  assert.match(main, /tabindex="-1"/);
  assert.ok(!/<a class="mini-player/.test(main), 'mini-player is not a link wrapping a button');
  assert.match(main, /lastSaveError/);
  assert.match(store, /export const lastSaveError/);
  assert.match(live, /ArrowRight/);
  assert.match(live, /aria-valuetext/);
  assert.ok(!/innerHTML.*e\.message/.test(main), 'startup error is text, not HTML');
});
