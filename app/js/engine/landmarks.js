// Photo posture measurement — pure geometry, no DOM.
// Landmarks are stored normalised to the photo: [x, y] with 0..1 across and down
// (y grows downwards, like the image). Angles are computed in pixels, so the
// photo's width/height matter. A landmark comes from the physio AI ("ai") or from
// you ("you"); either way, BackForge computes every number itself, so the same
// points always give the same measurement.
//
// Screening thresholds are deliberately conservative published reference points
// (see agents/physio/PROTOCOL.md for sources). Photos are observations: they never
// change the plan — only the tests do (AGENTS.md §4).

export const VIEW_KIND = { 'side-right': 'side', 'side-left': 'side', front: 'front', back: 'back' };

/** Landmark definitions per view kind. L/R are the PERSON's left/right. */
export const LANDMARKS = {
  side: [
    { id: 'tragus', label: 'Ear', hint: 'The small flap in front of the ear hole (tragus).' },
    { id: 'c7', label: 'Base of neck', hint: 'The bony bump at the bottom of the neck (C7), most visible with the chin slightly down.' },
    { id: 'acromion', label: 'Shoulder tip', hint: 'Bony tip of the shoulder (acromion), top-centre of the upper arm.' },
    { id: 'thoracicApex', label: 'Upper-back peak', hint: 'The most rounded point of the upper back, seen side-on.', optional: true },
    { id: 'asis', label: 'Front hip bone', hint: 'Bony point at the front of the pelvis (ASIS).' },
    { id: 'psis', label: 'Back hip dimple', hint: 'The dimple at the back of the pelvis (PSIS).' },
    { id: 'trochanter', label: 'Hip joint', hint: 'Bony point on the side of the hip (greater trochanter).' },
    { id: 'knee', label: 'Knee', hint: 'Middle of the knee joint line, side-on.' },
    { id: 'malleolus', label: 'Ankle', hint: 'Outer ankle bone (lateral malleolus).' },
  ],
  front: [
    { id: 'eyeR', label: 'Right eye', hint: "Centre of the person's right eye (on the image's left)." },
    { id: 'eyeL', label: 'Left eye', hint: "Centre of the person's left eye." },
    { id: 'acromionR', label: 'Right shoulder tip', hint: 'Bony tip of the right shoulder.' },
    { id: 'acromionL', label: 'Left shoulder tip', hint: 'Bony tip of the left shoulder.' },
    { id: 'asisR', label: 'Right front hip bone', hint: 'Right ASIS (bony point at the front of the pelvis).' },
    { id: 'asisL', label: 'Left front hip bone', hint: 'Left ASIS.' },
    { id: 'kneeR', label: 'Right kneecap', hint: 'Centre of the right kneecap.', optional: true },
    { id: 'kneeL', label: 'Left kneecap', hint: 'Centre of the left kneecap.', optional: true },
    { id: 'ankleR', label: 'Right ankle', hint: 'Midpoint between the right ankle bones.' },
    { id: 'ankleL', label: 'Left ankle', hint: 'Midpoint between the left ankle bones.' },
  ],
  back: [
    { id: 'occiput', label: 'Back of head', hint: 'Centre of the back of the head.', optional: true },
    { id: 'acromionL', label: 'Left shoulder tip', hint: "Bony tip of the person's left shoulder (on the image's left)." },
    { id: 'acromionR', label: 'Right shoulder tip', hint: 'Bony tip of the right shoulder.' },
    { id: 'scapulaL', label: 'Left shoulder-blade tip', hint: 'Lowest point of the left shoulder blade (inferior angle).', optional: true },
    { id: 'scapulaR', label: 'Right shoulder-blade tip', hint: 'Lowest point of the right shoulder blade.', optional: true },
    { id: 'psisL', label: 'Left back hip dimple', hint: 'Left PSIS dimple.' },
    { id: 'psisR', label: 'Right back hip dimple', hint: 'Right PSIS dimple.' },
    { id: 'heelL', label: 'Left heel', hint: 'Centre of the left heel.' },
    { id: 'heelR', label: 'Right heel', hint: 'Centre of the right heel.' },
  ],
};
export const landmarksFor = view => LANDMARKS[VIEW_KIND[view]] || [];

const DEG = 180 / Math.PI;
const okPt = p => Array.isArray(p) && p.length >= 2 && p.every((v, i) => i > 1 || (typeof v === 'number' && isFinite(v) && v >= -0.05 && v <= 1.05));
/** Keep only known, in-range landmark ids. Accepts [x,y] or {x,y}. */
export function cleanPoints(view, raw) {
  const ids = new Set(landmarksFor(view).map(l => l.id)), out = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (!ids.has(k)) continue;
    const p = Array.isArray(v) ? v : v && typeof v === 'object' ? [v.x, v.y] : null;
    if (okPt(p)) out[k] = [Math.round(Math.min(1, Math.max(0, p[0])) * 10000) / 10000, Math.round(Math.min(1, Math.max(0, p[1])) * 10000) / 10000];
  }
  return out;
}

/** Which way the person faces in a side photo: +1 = toward image right. */
export function facing(view, pts) {
  if (pts.tragus && pts.c7 && Math.abs(pts.tragus[0] - pts.c7[0]) > 0.005) return Math.sign(pts.tragus[0] - pts.c7[0]);
  if (pts.asis && pts.psis && Math.abs(pts.asis[0] - pts.psis[0]) > 0.005) return Math.sign(pts.asis[0] - pts.psis[0]);
  return view === 'side-left' ? -1 : 1;
}

const G4 = (cut, v, higherIsBetter) => { // cut = [clear, mild, moderate] boundaries
  if (higherIsBetter) return v >= cut[0] ? 'clear' : v >= cut[1] ? 'mild' : v >= cut[2] ? 'moderate' : 'marked';
  return v <= cut[0] ? 'clear' : v <= cut[1] ? 'mild' : v <= cut[2] ? 'moderate' : 'marked';
};
const r1 = v => Math.round(v * 10) / 10;

/**
 * Metric catalogue. `needs` landmark ids; `calc(P, dir)` gets pixel points; returns a number.
 * `grade(v)` → clear|mild|moderate|marked or null (informational only).
 */
export const METRICS = [
  { id: 'cva', kind: 'side', label: 'Craniovertebral angle', short: 'Head angle', unit: '°', pattern: 'forwardHead', better: 'higher', needs: ['tragus', 'c7'],
    normal: '≥ 50° (smaller = head further forward)', calc: (P, dir) => Math.atan2(P.c7[1] - P.tragus[1], (P.tragus[0] - P.c7[0]) * dir) * DEG, grade: v => G4([50, 45, 40], v, true) },
  { id: 'fsa', kind: 'side', label: 'Forward shoulder angle', short: 'Shoulder angle', unit: '°', pattern: 'shoulderRound', better: 'higher', needs: ['c7', 'acromion'],
    normal: '≥ 52° (smaller = shoulders rounded forward)', calc: (P, dir) => Math.atan2(P.acromion[1] - P.c7[1], (P.acromion[0] - P.c7[0]) * dir) * DEG, grade: v => G4([52, 47, 42], v, true) },
  { id: 'pelvicTilt', kind: 'side', label: 'Pelvic tilt (ASIS–PSIS)', short: 'Pelvic tilt', unit: '°', pattern: 'pelvicTilt', better: 'range', range: [0, 12], needs: ['asis', 'psis'],
    normal: '0–12° anterior (positive = front of pelvis lower)', calc: P => Math.atan2(P.asis[1] - P.psis[1], Math.abs(P.asis[0] - P.psis[0])) * DEG,
    grade: v => (v < -3 ? 'mild' : G4([12, 16, 20], v, false)) },
  { id: 'upperBack', kind: 'side', label: 'Upper-back rounding (proxy)', short: 'Upper back', unit: '%', pattern: 'thoracicKyphosis', better: 'lower', needs: ['c7', 'thoracicApex', 'trochanter'],
    normal: '< 4 % of trunk length behind the neck–hip line (a photo proxy, not a Cobb angle)',
    calc: (P, dir) => {
      const [ax, ay] = P.c7, [bx, by] = P.trochanter, [px, py] = P.thoracicApex, L = Math.hypot(bx - ax, by - ay) || 1;
      const dist = Math.abs((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / L;          // perpendicular distance to the neck–hip line
      const lineX = ax + (bx - ax) * ((py - ay) / ((by - ay) || 1));                      // that line's x at the apex height
      return ((px - lineX) * dir < 0 ? 1 : -1) * (dist / L) * 100;                        // + = behind the line (rounded)
    },
    grade: v => G4([4, 7, 10], v, false) },
  { id: 'headOffset', kind: 'side', label: 'Ear ahead of shoulder', short: 'Ear vs shoulder', unit: '%', pattern: null, better: 'lower', needs: ['tragus', 'acromion', 'malleolus'],
    normal: 'close to 0 % of height (ear over shoulder)', calc: (P, dir) => ((P.tragus[0] - P.acromion[0]) * dir) / Math.max(1, P.malleolus[1] - P.tragus[1]) * 100, grade: () => null },
  { id: 'trunkLean', kind: 'side', label: 'Trunk lean', short: 'Trunk lean', unit: '°', pattern: null, better: 'closer0', needs: ['acromion', 'trochanter'],
    normal: 'within ±5° of vertical (positive = leaning forward)', calc: (P, dir) => Math.atan2((P.acromion[0] - P.trochanter[0]) * dir, P.trochanter[1] - P.acromion[1]) * DEG, grade: v => G4([5, 8, 12], Math.abs(v), false) },
  { id: 'knee', kind: 'side', label: 'Knee position', short: 'Knee', unit: '°', pattern: null, better: 'closer0', needs: ['trochanter', 'knee', 'malleolus'],
    normal: '0 to +5° (negative = knee pushed back / locked)',
    calc: (P, dir) => { const a = Math.atan2((P.knee[0] - P.trochanter[0]) * dir, P.knee[1] - P.trochanter[1]), b = Math.atan2((P.malleolus[0] - P.knee[0]) * dir, P.malleolus[1] - P.knee[1]); return (a - b) * DEG; },
    grade: v => (v >= -5 ? 'clear' : v >= -10 ? 'mild' : 'moderate') },

  { id: 'headTilt', kind: 'front', label: 'Head tilt', short: 'Head tilt', unit: '°', pattern: null, better: 'closer0', needs: ['eyeL', 'eyeR'], side: ['eyeL', 'eyeR'],
    normal: 'within 2° of level', calc: P => levelAngle(P.eyeL, P.eyeR), grade: v => G4([2, 4, 6], Math.abs(v), false) },
  { id: 'shoulderLevel', kind: 'front', label: 'Shoulder height difference', short: 'Shoulders level', unit: '°', pattern: 'shoulderAsymmetry', better: 'closer0', needs: ['acromionL', 'acromionR'], side: ['acromionL', 'acromionR'],
    normal: 'within 1.5° of level', calc: P => levelAngle(P.acromionL, P.acromionR), grade: v => G4([1.5, 3, 5], Math.abs(v), false) },
  { id: 'pelvicLevel', kind: 'front', label: 'Pelvis level', short: 'Pelvis level', unit: '°', pattern: 'pelvicObliquity', better: 'closer0', needs: ['asisL', 'asisR'], side: ['asisL', 'asisR'],
    normal: 'within 1.5° of level', calc: P => levelAngle(P.asisL, P.asisR), grade: v => G4([1.5, 3, 5], Math.abs(v), false) },
  { id: 'lateralShift', kind: 'front', label: 'Sideways shift', short: 'Sideways shift', unit: '%', pattern: 'lateralShift', better: 'closer0', needs: ['acromionL', 'acromionR', 'ankleL', 'ankleR'],
    normal: 'within 5 % of shoulder width', calc: (P, _d, kind) => shift(P.acromionL, P.acromionR, P.ankleL, P.ankleR, kind), grade: v => G4([5, 10, 15], Math.abs(v), false) },

  { id: 'shoulderLevelB', kind: 'back', label: 'Shoulder height difference', short: 'Shoulders level', unit: '°', pattern: 'shoulderAsymmetry', better: 'closer0', needs: ['acromionL', 'acromionR'], side: ['acromionL', 'acromionR'],
    normal: 'within 1.5° of level', calc: P => levelAngle(P.acromionL, P.acromionR), grade: v => G4([1.5, 3, 5], Math.abs(v), false) },
  { id: 'scapulaLevel', kind: 'back', label: 'Shoulder-blade height difference', short: 'Blades level', unit: '°', pattern: null, better: 'closer0', needs: ['scapulaL', 'scapulaR'], side: ['scapulaL', 'scapulaR'],
    normal: 'within 2° of level', calc: P => levelAngle(P.scapulaL, P.scapulaR), grade: v => G4([2, 4, 6], Math.abs(v), false) },
  { id: 'pelvicLevelB', kind: 'back', label: 'Pelvis level', short: 'Pelvis level', unit: '°', pattern: 'pelvicObliquity', better: 'closer0', needs: ['psisL', 'psisR'], side: ['psisL', 'psisR'],
    normal: 'within 1.5° of level', calc: P => levelAngle(P.psisL, P.psisR), grade: v => G4([1.5, 3, 5], Math.abs(v), false) },
  { id: 'lateralShiftB', kind: 'back', label: 'Sideways shift', short: 'Sideways shift', unit: '%', pattern: 'lateralShift', better: 'closer0', needs: ['acromionL', 'acromionR', 'heelL', 'heelR'],
    normal: 'within 5 % of shoulder width', calc: (P, _d, kind) => shift(P.acromionL, P.acromionR, P.heelL, P.heelR, kind), grade: v => G4([5, 10, 15], Math.abs(v), false) },
];
export const METRIC = Object.fromEntries(METRICS.map(m => [m.id, m]));

/** Signed angle of the L→R line from level: positive = the person's LEFT point is LOWER. */
function levelAngle(L, R) { const dx = Math.abs(R[0] - L[0]) || 1; return Math.atan2(L[1] - R[1], dx) * DEG; }
/** Shoulder midpoint vs foot midpoint, % of shoulder width; positive = trunk shifted to the person's LEFT. */
function shift(aL, aR, fL, fR, kind) {
  const mid = (aL[0] + aR[0]) / 2, base = (fL[0] + fR[0]) / 2, w = Math.abs(aL[0] - aR[0]) || 1;
  const toLeft = kind === 'front' ? 1 : -1; // front view: person's left is image right
  return ((mid - base) * toLeft / w) * 100;
}

/** Human sentence for a measured value. */
export function describe(m, v) {
  if (m.side) return Math.abs(v) < 0.3 ? 'Level' : `${v > 0 ? 'Left' : 'Right'} side ${Math.abs(r1(v))}° lower`;
  if (m.id.startsWith('lateralShift')) return Math.abs(v) < 0.5 ? 'Centred' : `${Math.abs(r1(v))} % toward the ${v > 0 ? 'left' : 'right'}`;
  if (m.id === 'pelvicTilt') return `${Math.abs(r1(v))}° ${v >= 0 ? 'anterior' : 'posterior'}`;
  if (m.id === 'trunkLean') return `${Math.abs(r1(v))}° ${v >= 0 ? 'forward' : 'back'}`;
  if (m.id === 'knee') return v < -5 ? `${Math.abs(r1(v))}° locked back` : `${r1(v)}°`;
  return `${r1(v)}${m.unit === '%' ? ' %' : m.unit}`;
}

/**
 * Measure one photo. `mark` = { points, w, h }.
 * @returns {{id,label,short,value,unit,grade,text,pattern,normal}[]}
 */
export function measure(view, mark) {
  const kind = VIEW_KIND[view]; if (!kind || !mark?.points) return [];
  const w = mark.w || 900, h = mark.h || 1200, pts = cleanPoints(view, mark.points), dir = facing(view, pts);
  const P = Object.fromEntries(Object.entries(pts).map(([k, [x, y]]) => [k, [x * w, y * h]]));
  const out = [];
  for (const m of METRICS) {
    if (m.kind !== kind || !m.needs.every(k => P[k])) continue;
    const v = m.calc(P, dir, kind);
    if (!isFinite(v)) continue;
    out.push({ id: m.id, label: m.label, short: m.short, value: r1(v), unit: m.unit, grade: m.grade(v), text: describe(m, v), pattern: m.pattern, normal: m.normal, view });
  }
  return out;
}

const PSEV = { clear: 0, mild: 1, moderate: 2, marked: 3 };
/** Per photo-pattern grade from measurements across all views (worst view wins; side views averaged). */
export function measuredPatterns(marks = {}) {
  const by = {};
  for (const [view, mark] of Object.entries(marks)) for (const x of measure(view, mark)) if (x.pattern && x.grade) (by[x.pattern] ||= []).push(x);
  const out = {};
  for (const [pat, xs] of Object.entries(by)) {
    const worst = xs.reduce((a, b) => (PSEV[b.grade] > PSEV[a.grade] ? b : a));
    out[pat] = { grade: worst.grade, value: worst.value, metric: worst.id, text: worst.text, views: [...new Set(xs.map(x => x.view))] };
  }
  return out;
}

/** Same metric's values over capture dates (oldest first): for charts and then-vs-now deltas. */
export function metricHistory(captures, metricId) {
  const m = METRIC[metricId]; if (!m) return [];
  const out = [];
  for (const c of captures || []) {
    const vals = Object.entries(c.marks || {}).filter(([v]) => VIEW_KIND[v] === m.kind).flatMap(([v, mk]) => measure(v, mk).filter(x => x.id === metricId).map(x => x.value));
    if (vals.length) out.push({ date: c.date, value: r1(vals.reduce((a, b) => a + b, 0) / vals.length), grade: m.grade(vals.reduce((a, b) => a + b, 0) / vals.length) });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** Did it improve? 'better' | 'worse' | 'same' (within the metric's noise band). */
export function change(metricId, from, to) {
  const m = METRIC[metricId]; if (!m || from == null || to == null) return null;
  const noise = m.unit === '%' ? 1.5 : 2;
  let d;
  if (m.better === 'higher') d = to - from;
  else if (m.better === 'lower') d = from - to;
  else if (m.better === 'range') { const dist = v => (v < m.range[0] ? m.range[0] - v : v > m.range[1] ? v - m.range[1] : 0); d = dist(from) - dist(to); }
  else d = Math.abs(from) - Math.abs(to);
  return Math.abs(d) < noise ? 'same' : d > 0 ? 'better' : 'worse';
}

/**
 * Overlay primitives in PIXELS for one photo: reference lines, measurement lines, labels.
 * k: 'plumb' | 'ref' | 'seg' | 'joint'. The UI draws them; tests check them.
 */
export function overlay(view, mark) {
  const kind = VIEW_KIND[view]; const w = mark?.w || 900, h = mark?.h || 1200;
  const pts = cleanPoints(view, mark?.points), dir = facing(view, pts);
  const P = Object.fromEntries(Object.entries(pts).map(([k, [x, y]]) => [k, [x * w, y * h]]));
  const L = [], txt = [], ms = Object.fromEntries(measure(view, mark).map(x => [x.id, x]));
  const seg = (a, b, k = 'seg') => P[a] && P[b] && L.push({ a: P[a], b: P[b], k });
  const hz = (p, len, k = 'ref') => p && L.push({ a: [p[0] - len, p[1]], b: [p[0] + len, p[1]], k });
  const lab = (p, id, dx = 12, dy = -10) => p && ms[id] && txt.push({ at: [p[0] + dx, p[1] + dy], text: `${ms[id].short} ${ms[id].text}`, grade: ms[id].grade });
  if (kind === 'side') {
    if (P.malleolus) L.push({ a: [P.malleolus[0], 0], b: [P.malleolus[0], h], k: 'plumb' });
    hz(P.c7, w * 0.12); seg('c7', 'tragus'); lab(P.tragus, 'cva', 14 * dir, -14);
    seg('c7', 'acromion'); lab(P.acromion, 'fsa', 16 * dir, 4);
    if (P.asis && P.psis) { seg('psis', 'asis'); hz(P.psis, w * 0.1); lab(P.asis, 'pelvicTilt', 14 * dir, 18); }
    if (P.thoracicApex) { seg('c7', 'trochanter', 'ref'); seg('c7', 'thoracicApex'); seg('thoracicApex', 'trochanter'); lab(P.thoracicApex, 'upperBack', -150 * (dir > 0 ? 1 : -0.1), 0); }
    seg('trochanter', 'knee', 'joint'); seg('knee', 'malleolus', 'joint');
  } else if (kind === 'front' || kind === 'back') {
    const pair = kind === 'front' ? [['eyeL', 'eyeR', 'headTilt'], ['acromionL', 'acromionR', 'shoulderLevel'], ['asisL', 'asisR', 'pelvicLevel'], ['kneeL', 'kneeR', null]]
      : [['acromionL', 'acromionR', 'shoulderLevelB'], ['scapulaL', 'scapulaR', 'scapulaLevel'], ['psisL', 'psisR', 'pelvicLevelB']];
    for (const [a, b, id] of pair) { if (!P[a] || !P[b]) continue; seg(a, b); const mid = [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]; hz(mid, Math.abs(P[a][0] - P[b][0]) * 0.7); if (id) lab([Math.max(P[a][0], P[b][0]), mid[1]], id, 14, -8); }
    const fa = kind === 'front' ? ['ankleL', 'ankleR'] : ['heelL', 'heelR'];
    if (P[fa[0]] && P[fa[1]]) { const x = (P[fa[0]][0] + P[fa[1]][0]) / 2; L.push({ a: [x, 0], b: [x, h], k: 'plumb' }); }
    if (P.acromionL && P.acromionR) { const sid = kind === 'front' ? 'lateralShift' : 'lateralShiftB'; const mx = (P.acromionL[0] + P.acromionR[0]) / 2, my = (P.acromionL[1] + P.acromionR[1]) / 2; if (ms[sid]) txt.push({ at: [mx + 12, my + 60], text: `${ms[sid].short} ${ms[sid].text}`, grade: ms[sid].grade }); }
  }
  return { w, h, lines: L, labels: txt, points: Object.entries(P).map(([id, p]) => ({ id, p })) };
}
