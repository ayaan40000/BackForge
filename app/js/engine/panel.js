// Expert Panel photo review (v4.11): extends the v4.9 physio photo contract
// (engine/photo.js) from one expert to three — physiotherapist (safety veto),
// posture specialist, exercise specialist — who debate, mark up the photos and
// build a plan from the safe catalogue only.
//
// BackForge is a static page with no server and no credentials, so it cannot
// message Muse directly. The button prepares everything (prompt copied,
// packet + photos shared/downloaded); the owner pastes/attaches in Muse
// chat; the verdict JSON comes back here and is validated before anything
// applies. Accepting a plan is bounded: a 28-day ranking weight in Most
// Impactful plus a Today focus card. The assessed plan never changes from
// photos — only the owner's own tests do that.
import { buildRequest, parseResult, VIEWS } from './photo.js';
import { exerciseResponse } from './progress.js';
import { patternGrades } from './corrective.js';
import { flareActive, FLARE_ITEMS } from './plan.js';
import { capSets } from './dose.js';
import { addDays } from './dates.js';
import { savedPrescribable, savedItem, savedAsExercise } from './saved.js';
import { available } from './kit.js';

export const PANEL_INVARIANTS = [
  'extension-intolerant: NO press-ups, sphinx, or prone extension loading',
  'no loaded spinal flexion, no loaded twisting, never both knees to chest',
  'loaded side-bending / torsion can trigger spasms — gentle unloaded only',
  'right hip internal rotation much less than left (sciatica side): right side first, extra set on the weaker side',
  'pain >= 7 means relief work only; leg pain spreading or a nerve tug lingering 10+ seconds ends an exercise',
  'screening, not diagnosis; red flags mean see a clinician in person',
];
export const EXPERTS = { physio: 'Physiotherapist', posture: 'Posture specialist', exercise: 'Exercise specialist' };

/** The accepted, unexpired panel focus plan, or null. */
export function activePanelPlan(S, today) {
  const p = S?.panel?.activePlan;
  if (!p || typeof p !== 'object' || !p.expiresAt || p.expiresAt < today) return null;
  return p;
}

/** Everything the panel may prescribe from: safe library + prescribable saved. */
export function panelCatalogue(lib, ctx, S, saved = []) {
  return [
    ...lib.allowed(ctx.flags).filter(e => (e.level || 1) <= 2 && (!ctx.kit || (e.equipment || ['none']).every(n => n === 'none' || ctx.kit.has(n) || (n === 'band' && ctx.kit.has('tube-band')) || (n === 'strap' && (ctx.kit.has('towel') || ctx.kit.has('band'))))))
      .map(e => ({ id: e.id, n: e.name, targets: e.targets, dose: e.dose, equipment: e.equipment, verdict: 'library' })),
    ...(saved || []).filter(e => savedPrescribable(e, S) && (!ctx.kit || available(savedAsExercise(e), ctx.kit)))
      .map(e => ({ id: e.id, n: e.n, targets: e.targets, dose: e.dose, verdict: e.verdict, modification: e.modification || undefined })),
  ];
}

export function panelContext(lib, ctx, S) {
  const resp = exerciseResponse(ctx);
  const ck = ctx.todaysCheckin();
  return {
    knownPatterns: ctx.findings.filter(f => f.sev !== 'ok' && typeof f.t === 'string').map(f => f.t),
    postureGrades: patternGrades(S || {}).grades,
    painToday: ck ? ck.pain : null,
    painTrend14d: (S?.checkins || []).slice(-14).map(c => ({ date: c.date, pain: c.pain })),
    helps: Object.keys(resp).filter(id => resp[id].verdict === 'helps'),
    watch: Object.keys(resp).filter(id => resp[id].verdict === 'watch'),
    safetyInvariants: PANEL_INVARIANTS,
    notes: '',
  };
}

export function buildPanelPrompt({ requestId, today, capture, context }) {
  const have = VIEWS.filter(v => capture.views?.[v.id]);
  const missing = VIEWS.filter(v => !capture.views?.[v.id]).map(v => v.id);
  const imageList = have.map(v => `${v.id}.jpg (${v.label})`).join(', ');
  return [
    `BACKFORGE EXPERT PANEL REVIEW — request ${requestId} (${today})`,
    '',
    `You are a 3-expert panel reviewing my standing posture photos. Attached: ${imageList} (missing: ${missing.join(', ') || 'none'}), plus backforge-panel-request.json with my assessment context, the landmark spec, and the exercise catalogue you must prescribe from.`,
    '',
    'THE PANEL — argue as three distinct specialists, then converge:',
    '1. PHYSIOTHERAPIST — clinical safety first. Disc/sciatica history, pain behaviour, red flags, what must NOT be loaded. Veto power on safety.',
    '2. POSTURE SPECIALIST — alignment analysis: pelvic tilt, forward head, shoulder rounding/asymmetry, pelvic obliquity, lateral shift, thoracic curve. Landmarks, view by view, with confidence.',
    '3. EXERCISE SPECIALIST — turns findings into training: exercise selection from the catalogue, dose, progression/regression, adherence design (micro version first — I am a procrastinator; the 2-minute version counts as done and leads every plan).',
    '',
    `MY CONTEXT (from the request file — treat as ground truth, do not re-diagnose): known patterns ${context.knownPatterns.join('; ') || 'none recorded'}; posture-check grades ${JSON.stringify(context.postureGrades)}; pain today ${context.painToday == null ? 'not recorded' : context.painToday + '/10'}; exercises that help me ${context.helps.join(', ') || 'none yet'}; exercises to watch ${context.watch.join(', ') || 'none yet'}.`,
    '',
    'SAFETY INVARIANTS — non-negotiable, the physio enforces them:',
    '- Extension-intolerant: NO press-ups, sphinx, or prone extension loading.',
    '- No loaded spinal flexion, no loaded twisting, never both knees to chest.',
    '- Loaded side-bending / torsion can trigger my spasms — gentle unloaded only.',
    '- Right hip internal rotation is much less than left (sciatica side): right side first, extra set on the weaker side.',
    '- Pain >= 7 means relief work only. Leg pain spreading, or a nerve tug lingering 10+ seconds, ends an exercise.',
    '- This is screening, not diagnosis. If anything looks like a red flag, say so plainly and tell me to see a clinician in person.',
    '',
    'LANDMARKS + DRAWINGS: follow the landmark/annotation rules in the request file (landmarkSpec + physioPrompt) for the JSON "views" section — normalised [x,y] coordinates, leave out anything you cannot see, the app re-measures every angle itself. That brief\'s "reply with JSON only" rule is overridden by the deliverable order below.',
    '',
    'DELIVERABLES, in this order:',
    '1. PANEL DEBATE — the three experts discuss the photos view by view. Real disagreement where the evidence is ambiguous; each claim cites the view and landmark it rests on. Mark anything not visible as not-assessable — never invent landmarks or measurements.',
    '2. MARKED-UP IMAGES — one annotated copy per attached view, returned as image files named annotated-<view>.jpg: plumb line, ear-shoulder-hip-ankle markers (side views), shoulder/pelvis level lines (front/back), tilt direction arrows, numbered labels matching your report. Draw only what is visible; label estimates as estimates. Do not alter my body, clothes, or background — annotation layer only. Keep originals intact. If you cannot return annotated images in this session, include per-view landmark coordinates as % of image width/height in the report instead, so markup can be drawn later.',
    '3. THOROUGH REPORT — per-pattern grades (clear|mild|moderate|marked|not-assessable) with confidence and observations; what changed vs my known patterns; the panel\'s converged priorities (max 3); what to stop/avoid; retest timing.',
    '4. PLAN — from the catalogue in the request file ONLY (use exact exercise ids; if the right move is not in the catalogue, name it in the report as a suggestion for review, do not prescribe it). Micro version first (1 move, ~2 min), then the full daily block and weekly shape. Every exercise: dose in the catalogue\'s format, regression, progression gate, and which finding it targets. Respect every invariant above.',
    '5. IMPORT JSON — finish with ONE code block containing ONLY the backforge-panel-result JSON in the schema below, so I can paste it back into BackForge. No commentary inside the code block.',
    '',
    'JSON SCHEMA:',
    JSON.stringify({
      kind: 'backforge-panel-result', version: 1, requestId,
      views: { 'side-right': { quality: { usable: true, issues: [] }, imageSize: { w: 960, h: 1280 }, landmarks: { tragus: [0.562, 0.118] }, annotations: [{ type: 'line', from: [0.47, 0], to: [0.47, 1], label: 'Plumb line' }] } },
      patterns: { pelvicTilt: { grade: 'moderate', confidence: 0.8, viewsUsed: ['side-right'], direction: 'anterior', observations: ['…'] } },
      debate: [{ expert: 'physio|posture|exercise', text: '…' }],
      priorities: ['…'],
      plan: { micro: [{ id: 'deadbug', dose: '1 × 8 / side', why: '…' }], daily: [{ id: '…', dose: '…', why: '…' }], weekly: 'one-paragraph weekly shape', avoid: ['movement classes to avoid, with reason'], retestWeeks: 4 },
      summary: '…', notes: '…',
    }),
  ].join('\n');
}

/** Build the full panel packet. Extends the v3 posture request, never replaces it. */
export function buildPanelRequest({ capture, prevCapture, S, today, lib, ctx, saved = [] }) {
  const base = buildRequest({ capture, prevCapture, S, today });
  const requestId = 'panel_' + today + '_' + Math.random().toString(36).slice(2, 6);
  const context = panelContext(lib, ctx, S);
  const prompt = buildPanelPrompt({ requestId, today, capture, context });
  return {
    kind: 'backforge-panel-request', version: 1, requestId, createdAt: new Date().toISOString(),
    appContext: context,
    assessment: base.assessment, images: base.images, previous: base.previous, missing: base.missing,
    landmarkSpec: base.landmarkSpec, physioPrompt: base.prompt,
    catalogue: panelCatalogue(lib, ctx, S, saved),
    reply: 'Reply with the panel debate, marked-up images, report and plan, finishing with ONE backforge-panel-result JSON code block (see prompt).',
    prompt,
  };
}

const DOSE_RE = /^(\d+)\s*×\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*(sec|breaths)?(\s*\/\s*side)?$/;
// An imported dose may only ever be at or below the catalogue dose.
function doseWithinCatalogue(dose, catalogueDose) {
  if (dose === catalogueDose) return true;
  const m = DOSE_RE.exec(dose); if (!m) return false;
  const catSets = +(/(\d+)\s*×/.exec(catalogueDose)?.[1] || 1);
  const after = catalogueDose.includes('×') ? catalogueDose.split('×')[1] : catalogueDose;
  const catAmt = +(/(\d+)(?:\s*[–-]\s*(\d+))?/.exec(after)?.[2] || /(\d+)/.exec(after)?.[1] || 0);
  const catSec = /sec/.test(after.split('·')[0]);
  if (!!m[4] && (m[4] === 'sec') !== catSec) return false;
  return +m[1] <= catSets && Math.max(+m[2], +(m[3] || 0)) <= catAmt;
}
const BANNED_WHY = /press-up|pressup|sphinx|jefferson|russian twist|both knees|to failure/i;

function cleanPlanItems(list, max, dropped, lookup) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const x of list.slice(0, max)) {
    if (!x || typeof x.id !== 'string') { dropped.n++; continue; }
    const e = lookup(x.id);
    if (!e) { dropped.ids.push(x.id); dropped.n++; continue; }
    let dose = typeof x.dose === 'string' ? x.dose.trim().slice(0, 40) : e.dose;
    const ok = doseWithinCatalogue(dose, e.dose);
    if (!ok) { dose = e.dose; dropped.doseFixed++; }
    let why = typeof x.why === 'string' ? x.why.slice(0, 200) : '';
    if (BANNED_WHY.test(why)) why = '';
    out.push({ id: x.id, dose, why });
  }
  if (list.length > max) dropped.n += list.length - max;
  return out;
}

/**
 * Validate a panel verdict. Patterns/views/landmarks go through the existing
 * posture-result validator (same closed enums, caps, on-device re-measure);
 * debate and plan are validated here. Plan ids must be in the safe catalogue:
 * library moves the safety layer allows, or prescribable (safe/modify, not
 * dismissed) saved moves. Unknown/avoid/unreviewed/dismissed ids are dropped
 * and counted, never silently kept. Throws on wrong kind/version.
 */
export function parsePanelResult(json, today, { lib, ctx, S, saved = [] }) {
  const r = typeof json === 'string' ? JSON.parse(json) : json;
  if (!r || r.kind !== 'backforge-panel-result') throw new Error('That is not a BackForge panel result (kind must be "backforge-panel-result").');
  if (r.version !== 1) throw new Error(`Unsupported panel-result version (${r.version}).`);
  const base = parseResult({ ...r, kind: 'backforge-posture-result', version: 3 }, today);

  let droppedDebate = 0;
  const debate = (Array.isArray(r.debate) ? r.debate : []).filter(d => {
    const ok = d && Object.hasOwn(EXPERTS, d.expert) && typeof d.text === 'string';
    if (!ok) droppedDebate++;
    return ok;
  }).slice(0, 30).map(d => ({ expert: d.expert, text: d.text.slice(0, 600) }));
  if (Array.isArray(r.debate) && r.debate.length > 30) droppedDebate += r.debate.length - 30;

  const catalogue = Object.fromEntries(panelCatalogue(lib, ctx, S, saved).map(x => [x.id, x]));
  const lookup = id => catalogue[id] ? { dose: catalogue[id].dose } : null; // plan ONLY from the safe catalogue
  const dropped = { n: 0, ids: [], doseFixed: 0 };
  const planIn = r.plan && typeof r.plan === 'object' ? r.plan : {};
  const plan = {
    micro: cleanPlanItems(planIn.micro, 3, dropped, lookup),
    daily: cleanPlanItems(planIn.daily, 10, dropped, lookup),
    weekly: typeof planIn.weekly === 'string' ? planIn.weekly.slice(0, 600) : '',
    avoid: Array.isArray(planIn.avoid) ? planIn.avoid.filter(x => typeof x === 'string').slice(0, 10).map(x => x.slice(0, 140)) : [],
    retestWeeks: Math.max(1, Math.min(12, parseInt(planIn.retestWeeks, 10) || 4)),
  };
  return {
    ...base, version: 1,
    summary: typeof r.summary === 'string' ? r.summary.slice(0, 1000) : base.summary,
    notes: typeof r.notes === 'string' ? r.notes.slice(0, 1000) : base.notes,
    debate, droppedDebate,
    priorities: Array.isArray(r.priorities) ? r.priorities.filter(x => typeof x === 'string').slice(0, 3).map(x => x.slice(0, 140)) : [],
    plan, droppedPlan: dropped, annotated: {}, decision: 'pending',
  };
}

/** Accept = bounded effect only: 28-day ranking weight + Today focus card. */
export function acceptPlan(S, today) {
  const res = (S.panel?.results || []).at(-1);
  if (!res || (!(res.plan?.micro || []).length && !(res.plan?.daily || []).length)) return null;
  res.decision = 'accepted';
  S.panel.activePlan = {
    requestId: res.requestId, acceptedAt: today, expiresAt: addDays(today, 28),
    micro: res.plan.micro, daily: res.plan.daily, priorities: res.priorities, retestWeeks: res.plan.retestWeeks,
  };
  return S.panel.activePlan;
}

export function dismissPlan(S) {
  const res = (S.panel?.results || []).at(-1);
  if (res) res.decision = 'dismissed';
  if (S.panel?.activePlan && res && S.panel.activePlan.requestId === res.requestId) S.panel.activePlan = null;
}

/** The panel micro as a Live workout. Flare or no plan -> relief only. */
export function buildPanelMicro(lib, ctx, S, saved = []) {
  const plan = activePanelPlan(S, ctx.today);
  const savedBy = Object.fromEntries((saved || []).map(e => [e.id, e]));
  const items = [];
  if (plan && !flareActive(ctx)) {
    for (const x of plan.micro || []) {
      if (savedBy[x.id]) { if (savedPrescribable(savedBy[x.id], S) && (!ctx.kit || available(savedAsExercise(savedBy[x.id]), ctx.kit))) items.push({ ...savedItem(savedBy[x.id], capSets(typeof x.dose === 'string' && x.dose ? x.dose : savedBy[x.id].dose, 2)), capped: true }); }
      else { const ex = lib.safeGet(x.id, ctx.flags); if (ex && (ex.level || 1) <= 2 && (!ctx.kit || available(ex, ctx.kit))) items.push({ id: x.id, name: ex.name, dose: capSets(typeof x.dose === 'string' && x.dose ? x.dose : ex.dose, 2), note: typeof x.why === 'string' ? x.why : undefined, capped: true }); }
    }
  }
  if (!items.length) {
    return {
      title: 'Panel micro — relief today', kind: 'flare', mins: 2,
      reasons: ['Flare day or no active panel plan: relief only.'],
      sections: [{ name: 'Relief', tag: 'cool', items: FLARE_ITEMS.map(([id, dose]) => ({ id, dose, name: lib.get(id)?.name || id })).filter(i => lib.safeGet(i.id, ctx.flags)) }],
    };
  }
  return {
    title: 'Expert panel micro', kind: 'panel', mins: 2,
    reasons: ['Your accepted panel focus plan, micro version first. It counts as done.'],
    sections: [{ name: 'Panel micro', tag: 'main', items }],
  };
}
