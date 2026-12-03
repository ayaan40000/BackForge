// Photo posture measurement: geometry, grading, history, overlays, physio-agent contract.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { measure, measuredPatterns, metricHistory, change, overlay, cleanPoints, LANDMARKS, METRICS, facing } from '../app/js/engine/landmarks.js';
import { buildRequest, parseResult, consistency } from '../app/js/engine/photo.js';
import { PHYSIO_PROMPT } from '../app/js/engine/physio.js';

const W = 1000, H = 1000; // square pixels keep the maths readable
const at = (x, y) => [x / W, y / H];
const deg = a => (a * Math.PI) / 180;
const m = (view, points) => Object.fromEntries(measure(view, { w: W, h: H, points }).map(x => [x.id, x]));

test('craniovertebral angle: exact geometry, both facing directions', () => {
  // C7 at (500,300); tragus 100 px away at 40° above horizontal, in front of C7
  for (const dir of [1, -1]) {
    const c7 = [500, 300], tr = [500 + dir * 100 * Math.cos(deg(40)), 300 - 100 * Math.sin(deg(40))];
    const r = m(dir > 0 ? 'side-right' : 'side-left', { c7: at(...c7), tragus: at(...tr) });
    assert.equal(r.cva.value, 40); assert.equal(r.cva.grade, 'moderate');
  }
  const good = m('side-right', { c7: at(500, 300), tragus: at(500 + 100 * Math.cos(deg(55)), 300 - 100 * Math.sin(deg(55))) });
  assert.equal(good.cva.grade, 'clear');
});

test('forward shoulder angle, pelvic tilt and knee position', () => {
  const r = m('side-right', {
    tragus: at(560, 200), c7: at(500, 260), acromion: at(500 + 80 * Math.cos(deg(45)), 260 + 80 * Math.sin(deg(45))),
    asis: at(560, 520 + 60 * Math.tan(deg(18))), psis: at(500, 520), trochanter: at(510, 560), knee: at(515, 760), malleolus: at(505, 960),
  });
  assert.equal(r.fsa.value, 45); assert.equal(r.fsa.grade, 'moderate');
  assert.equal(r.pelvicTilt.value, 18); assert.equal(r.pelvicTilt.grade, 'moderate'); assert.match(r.pelvicTilt.text, /anterior/);
  // knee in front of the hip–ankle line → slight flexion, not locked
  assert.ok(r.knee.value > 0, `knee ${r.knee.value}`);
  const locked = m('side-right', { tragus: at(560, 200), c7: at(500, 260), trochanter: at(510, 560), knee: at(470, 760), malleolus: at(505, 960) });
  assert.ok(locked.knee.value < -5, `locked knee reads negative: ${locked.knee.value}`);
});

test('upper-back proxy is positive when the apex sits behind the neck–hip line', () => {
  const base = { tragus: at(560, 200), c7: at(500, 260), trochanter: at(500, 600) };
  const round = m('side-right', { ...base, thoracicApex: at(450, 380) });
  const flat = m('side-right', { ...base, thoracicApex: at(505, 380) });
  assert.ok(round.upperBack.value > 10, `${round.upperBack.value}`); assert.equal(round.upperBack.grade, 'marked');
  assert.ok(flat.upperBack.value < 2, `${flat.upperBack.value}`);
  const mirrored = m('side-left', { tragus: at(440, 200), c7: at(500, 260), trochanter: at(500, 600), thoracicApex: at(550, 380) });
  assert.equal(mirrored.upperBack.value, round.upperBack.value);
});

test('front and back views: levels, sides and shift', () => {
  // front view: person's left is on the IMAGE right. Left shoulder 3° lower.
  const f = m('front', { acromionL: at(650, 300 + 300 * Math.tan(deg(3))), acromionR: at(350, 300), ankleL: at(560, 950), ankleR: at(440, 950), eyeL: at(530, 150), eyeR: at(470, 150) });
  assert.equal(f.shoulderLevel.value, 3); assert.match(f.shoulderLevel.text, /Left side 3° lower/);
  assert.equal(f.headTilt.grade, 'clear'); assert.equal(f.lateralShift.text, 'Centred');
  const shifted = m('front', { acromionL: at(700, 300), acromionR: at(400, 300), ankleL: at(560, 950), ankleR: at(440, 950) });
  assert.match(shifted.lateralShift.text, /toward the left/);
  const b = m('back', { acromionL: at(350, 300), acromionR: at(650, 300), psisL: at(450, 560), psisR: at(550, 560 + 100 * Math.tan(deg(4))), heelL: at(440, 950), heelR: at(560, 950) });
  assert.match(b.pelvicLevelB.text, /Right side 4° lower/); assert.equal(b.pelvicLevelB.grade, 'moderate');
});

test('bad points are dropped; unknown ids ignored; facing falls back to the view', () => {
  assert.deepEqual(cleanPoints('side-right', { c7: [0.5, 0.3], nose: [0.1, 0.1], knee: [3, 0.2], tragus: { x: 0.6, y: 0.2 }, ankle: 'x' }), { c7: [0.5, 0.3], tragus: [0.6, 0.2] });
  assert.equal(facing('side-left', {}), -1); assert.equal(facing('side-right', {}), 1);
  assert.deepEqual(measure('ceiling', { points: { c7: [0.5, 0.5] } }), []);
});

test('measured patterns, history and change direction', () => {
  const cap = (date, cvaDeg) => ({ date, marks: { 'side-right': { w: W, h: H, points: { c7: at(500, 300), tragus: at(500 + 100 * Math.cos(deg(cvaDeg)), 300 - 100 * Math.sin(deg(cvaDeg))) } } } });
  const hist = metricHistory([cap('2026-11-20', 49), cap('2026-09-01', 41)], 'cva');
  assert.deepEqual(hist.map(h => h.date), ['2026-09-01', '2026-11-20']);
  assert.equal(change('cva', hist[0].value, hist[1].value), 'better');
  assert.equal(change('cva', 45, 46), 'same');
  assert.equal(change('pelvicTilt', 18, 10), 'better'); assert.equal(change('pelvicTilt', 8, 4), 'same');
  assert.equal(measuredPatterns(cap('x', 41).marks).forwardHead.grade, 'moderate');
});

test('overlay: plumb line through the ankle, a labelled line per measurement', () => {
  const o = overlay('side-right', { w: W, h: H, points: { tragus: at(560, 200), c7: at(500, 260), acromion: at(540, 300), malleolus: at(505, 960) } });
  const plumb = o.lines.find(l => l.k === 'plumb'); assert.equal(plumb.a[0], 505);
  assert.ok(o.labels.some(l => l.text.startsWith('Head angle')) && o.labels.some(l => l.text.startsWith('Shoulder angle')));
  assert.equal(o.points.length, 4);
});

test('physio agent: one prompt names every landmark and metric; agents/physio/PROMPT.md is in sync', () => {
  for (const kind of Object.values(LANDMARKS)) for (const l of kind) assert.ok(PHYSIO_PROMPT.includes('`' + l.id + '`'), l.id);
  for (const x of METRICS) assert.ok(PHYSIO_PROMPT.includes(x.label), x.label);
  assert.match(PHYSIO_PROMPT, /Screening, not diagnosis/); assert.match(PHYSIO_PROMPT, /Never "fix", "cure", "heal", "treat"/);
  assert.match(PHYSIO_PROMPT, /Photos never change the plan/);
  const file = fs.readFileSync(new URL('../agents/physio/PROMPT.md', import.meta.url), 'utf8');
  assert.equal(file.trim(), PHYSIO_PROMPT.trim(), 'run: node tools/physio_agent.mjs --write');
});

test('photo contract v3: request carries the full prompt and landmark spec; result landmarks validated', () => {
  const S = { posture: { bandChecks: [{ date: '2026-11-01', summary: { head: 'Moderate', apt: 'Mild' } }] }, results: [], checkins: [] };
  const req = buildRequest({ capture: { views: { 'side-right': 'a', front: 'b' }, viewMeta: { front: { widthPx: 960, heightPx: 1280 } } }, prevCapture: null, S, today: '2026-12-03' });
  assert.equal(req.version, 3); assert.equal(req.prompt, PHYSIO_PROMPT);
  assert.deepEqual(req.landmarkSpec['side-right'].map(l => l.id), LANDMARKS.side.map(l => l.id));
  const r = parseResult({ kind: 'backforge-posture-result', version: 3, requestId: 'x', patterns: { forwardHead: { grade: 'mild' } },
    views: { 'side-right': { landmarks: { c7: [0.5, 0.3], tragus: { x: 0.56, y: 0.22, confidence: 0.8 }, bogus: [0.1, 0.1] }, annotations: [{ type: 'line', from: [0.1, 0.1], to: [0.2, 0.2], label: 'Plumb' }, { type: 'nuke' }], quality: { usable: true, issues: ['Slight camera tilt'] } }, ceiling: { landmarks: { c7: [0.5, 0.5] } } } }, '2026-12-03');
  assert.deepEqual(Object.keys(r.views), ['side-right']);
  assert.deepEqual(r.views['side-right'].landmarks, { c7: [0.5, 0.3], tragus: [0.56, 0.22] });
  assert.equal(r.views['side-right'].annotations.length, 1);
  assert.ok(r.measured.forwardHead, 'measured from the AI landmarks on-device');
  const ex = JSON.parse(fs.readFileSync(new URL('../agents/physio/example-result.json', import.meta.url), 'utf8'));
  const er = parseResult(ex, '2026-12-03'); assert.equal(er.dropped, 0); assert.ok(Object.keys(er.views).length >= 2);
  assert.ok(consistency(er, S.posture.bandChecks[0]).length > 0);
});
