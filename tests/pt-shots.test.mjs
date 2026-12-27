import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PT_GROUPS, ptGroups } from '../app/js/engine/pt-shots.js';

test('PT shot ids are unique', () => {
  const ids = PT_GROUPS.flatMap(g => g.shots.map(s => s.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 20);
});

test('extension-intolerant backs are not asked to arch', () => {
  const ids = f => ptGroups(f).flatMap(g => g.shots.map(s => s.id));
  assert.ok(ids(false).includes('arch-back'));
  assert.ok(!ids(true).includes('arch-back'));
});
