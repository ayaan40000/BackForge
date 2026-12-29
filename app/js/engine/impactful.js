// Most Impactful (v4.11): the few moves that matter most for today's findings.
// Deterministic, explainable scoring — the why-receipt prints the top factors
// per pick, with scores. Micro first, always: the 2-minute, 1-move version is
// the headline and counts as done. Flare (pain >= 7) is relief only, here as
// everywhere. Avoid/unreviewed/dismissed saved moves are never ranked.
import { estMins, capSets } from './dose.js';
import { hasBand } from './library.js';
import { available } from './kit.js';
import { exerciseResponse } from './progress.js';
import { patternGrades } from './corrective.js';
import { flareActive, FLARE_ITEMS } from './plan.js';
import { daysBetween } from './dates.js';
import { savedPrescribable, savedStatus, savedAsExercise, savedItem } from './saved.js';
import { activePanelPlan } from './panel.js';

// Finding title -> target pattern (same keys the Live builder reasons with).
export function patternOfFinding(t) {
  const f = String(t || '').toLowerCase();
  return f.includes('rotation') || f.includes('feet turn out') ? 'hip-ir'
    : f.includes('glute') ? 'glute-weak'
    : f.includes('tilt') ? 'apt'
    : f.includes('lateral') ? 'lateral-gap'
    : f.includes('head') || f.includes('shoulder') || f.includes('hunched') ? 'upper-crossed'
    : f.includes('guarding') ? 'glute-weak'
    : f.includes('sciatica') || f.includes('nerve') ? 'sciatica' : '';
}
// Posture-check pattern -> targets it should pull up.
const GRADE_TARGETS = { apt: ['apt', 'hip-flexor'], hips: ['hip-ir', 'glute-weak'], head: ['upper-crossed', 'posture'], back: ['upper-crossed', 'posture'], shoulders: ['upper-crossed', 'posture'] };
const GRADE_PTS = { Priority: 30, Moderate: 18, Mild: 8, Clear: 0 };
// Photo pattern -> target. Capped low on purpose: photos are observations,
// band/test grades outrank them, and photos never change the plan by themselves.
const PHOTO_TARGET = { pelvicTilt: 'apt', forwardHead: 'upper-crossed', shoulderRound: 'upper-crossed', shoulderAsymmetry: 'upper-crossed', pelvicObliquity: 'lateral-gap', lateralShift: 'lateral-gap', thoracicKyphosis: 'upper-crossed' };
const CLUSTERS = ['hip-ir', 'apt', 'upper-crossed', 'glute-weak', 'core-endurance', 'lateral-gap', 'hinge', 'hip-flexor', 'sciatica', 'posture'];
const clusterOf = targets => CLUSTERS.find(c => (targets || []).includes(c)) || 'posture';

/**
 * Rank every prescribable move for today.
 * @returns {Array<{id,name,saved,score,whyParts,primary,est,dose,entry}>}
 */
export function rankImpactful(lib, ctx, S, saved = []) {
  const resp = exerciseResponse(ctx);
  const last = {}; for (const x of ctx.exLog) if (!last[x.id] || x.date > last[x.id]) last[x.id] = x.date;

  const findingPts = {};
  for (const f of ctx.findings) {
    if (!f || f.sev === 'ok') continue;
    const pat = patternOfFinding(f.t); if (!pat) continue;
    findingPts[pat] = Math.min(60, (findingPts[pat] || 0) + (f.sev === 'high' ? 40 : 20));
  }
  const gradePts = {};
  const { grades, source: gradeSource } = patternGrades(S || {});
  const gradeSrc = {};
  for (const [pat, grade] of Object.entries(grades)) {
    const pts = GRADE_PTS[grade] || 0; if (!pts) continue;
    for (const t of GRADE_TARGETS[pat] || []) if (pts > (gradePts[t] || 0)) { gradePts[t] = pts; gradeSrc[t] = gradeSource[pat]; }
  }
  const photoPts = {};
  const latestPanel = (S?.panel?.results || []).at(-1)?.decision === 'accepted' ? (S?.panel?.results || []).at(-1) : null; // panel weighs only after Accept
  const latestPhoto = (S?.posture?.assessments || []).at(-1);
  for (const pats of [latestPanel?.patterns, latestPhoto?.patterns]) {
    if (!pats) continue;
    for (const [k, p] of Object.entries(pats)) {
      const t = PHOTO_TARGET[k]; if (!t || !p) continue;
      const pts = { marked: 10, moderate: 6, mild: 3 }[p.grade] || 0;
      if (pts) photoPts[t] = Math.max(photoPts[t] || 0, pts);
    }
  }
  const plan = activePanelPlan(S, ctx.today);
  const planIds = new Set(plan ? [...(plan.micro || []), ...(plan.daily || [])].map(x => x.id) : []);

  const pool = [
    ...lib.allowed(ctx.flags)
      .filter(e => !['relief', 'cooldown', 'warmup', 'stretch'].includes(e.category) && (e.level || 1) <= 2 && (!ctx.kit || available(e, ctx.kit)))
      .map(e => ({ e, saved: false, entry: null })),
    ...(saved || []).filter(e => savedPrescribable(e, S)).map(e => ({ e: savedAsExercise(e), saved: true, entry: e })).filter(x => !ctx.kit || available(x.e, ctx.kit)),
  ];

  const ranked = pool.map(({ e, saved: isSaved, entry }) => {
    let score = 0; const why = [];
    const targets = e.targets || [];
    const fp = Math.max(0, ...targets.map(t => findingPts[t] || 0));
    if (fp) { score += fp; why.push(fp >= 40 ? 'targets a Priority finding from your assessment' : 'targets a Watch finding from your assessment'); }
    let gp = 0, gpT = ''; for (const t of targets) if ((gradePts[t] || 0) > gp) { gp = gradePts[t]; gpT = t; }
    if (gp) { score += gp; why.push(`${gpT} graded ${gp >= 30 ? 'Priority' : gp >= 18 ? 'Moderate' : 'Mild'} ${gradeSrc[gpT] === 'check' ? 'at your posture check' : 'from your assessment findings'}`); }
    const pp = Math.max(0, ...targets.map(t => photoPts[t] || 0));
    if (pp) { score += pp; why.push('photo review flagged this pattern (observation, weighted low)'); }
    const r = resp[e.id];
    if (r?.verdict === 'helps') { score += 25; why.push('your log says this helps — pain tends to drop the morning after'); }
    else if (r?.verdict === 'watch') { score -= 40; why.push('your log says watch this one — pain tends to rise after it'); }
    else if (r?.verdict === 'learning') { score += 5; why.push('still learning whether this helps you'); }
    if (planIds.has(e.id)) { score += 20; why.push('in your accepted expert-panel focus plan'); }
    const d = last[e.id] ? daysBetween(last[e.id], ctx.today) : null;
    if (d == null) { score += 10; why.push('new to your log'); }
    else if (d === 0) { score -= 100; why.push('already done today'); }
    else if (d === 1) { score -= 15; why.push('done yesterday'); }
    else if (d >= 7) { score += 8; why.push(`not done in ${d} days — it was due`); }
    else if (d >= 3) { score += 3; why.push(`last done ${d} days ago`); }
    if (isSaved && !savedStatus(S, e.id).tried) { score += 6; why.push(`from your saved posts (${entry.creator}), not yet tried`); }
    return { id: e.id, name: e.name, saved: isSaved, entry, score, whyParts: why, primary: clusterOf(targets), est: estMins(e.dose), dose: e.dose, ex: e };
  });
  ranked.sort((a, b) => b.score - a.score
    || ((resp[b.id]?.verdict === 'helps') - (resp[a.id]?.verdict === 'helps'))
    || a.est - b.est || a.id.localeCompare(b.id));
  return ranked;
}

const named = (lib, ctx, items) => items.map(i => { const ex = lib.safeGet(i.id, ctx.flags); return ex && { ...i, name: ex.name }; }).filter(Boolean);

/** Build a Most Impactful workout in the buildLive shape. */
export function buildImpactful(lib, ctx, S, { mins = 2, energy = 'ok', caveats = [], saved = [] } = {}) {
  if (flareActive(ctx) || energy === 'flare') {
    return {
      title: 'Most impactful today is relief', kind: 'flare', mins,
      reasons: ['Pain is at flare level, so the most impactful thing today is the relief protocol only. It still counts.'],
      sections: [{ name: 'Relief', tag: 'cool', items: named(lib, ctx, FLARE_ITEMS.map(([id, dose]) => ({ id, dose }))) }],
    };
  }
  let ranked = rankImpactful(lib, ctx, S, saved).filter(r => r.score > -50);
  if (caveats.includes('noband')) ranked = ranked.filter(r => !hasBand(r.ex));
  if (caveats.includes('knees')) ranked = ranked.filter(r => !['wallsquat', 'sv-grantelliott-bear-plank-leg-ext'].includes(r.id));
  if (caveats.includes('standing') || caveats.includes('quiet')) ranked = ranked.filter(r => !['sidesteps', 'march9090', 'wallsquat', 'pullthrough'].includes(r.id));

  let picks = [];
  if (mins <= 2) picks = ranked.slice(0, 1);
  else {
    const budget = mins >= 20 ? mins - 4 : mins >= 10 ? mins - 2 : mins;
    const seenPat = new Set(); let acc = 0;
    for (const r of ranked) { // coverage first: one move per pattern cluster
      if (seenPat.has(r.primary) || (picks.length && acc + r.est > budget)) continue;
      picks.push(r); seenPat.add(r.primary); acc += r.est;
      if (acc >= budget) break;
    }
    if (acc < budget) for (const r of ranked) {
      if (picks.some(p => p.id === r.id) || (acc + r.est > budget && picks.length)) continue;
      picks.push(r); acc += r.est;
      if (acc >= budget) break;
    }
    if (!picks.length) picks = ranked.slice(0, 1);
  }

  const deload = ctx.deloadUntil && ctx.deloadUntil >= ctx.today;
  let items = picks.map(r => {
    let dose = mins <= 2 ? capSets(r.dose, 1) : r.dose;
    if (deload || energy === 'low') dose = capSets(dose, 2);
    const capped = mins <= 2 || deload || energy === 'low';
    return r.saved ? { ...savedItem(r.entry, dose), capped } : { id: r.id, name: r.name, dose, capped };
  });
  const sections = [];
  if (mins >= 10) {
    const warm = named(lib, ctx, ['catcamel', 'chintuck'].filter(id => !items.some(i => i.id === id)).slice(0, mins >= 20 ? 2 : 1).map(id => ({ id, dose: capSets(lib.get(id).dose, 1) })));
    const cool = named(lib, ctx, ['figure4', 'hipflexorstretch'].filter(id => !items.some(i => i.id === id)).slice(0, mins >= 20 ? 2 : 1).map(id => ({ id, dose: lib.get(id).dose })));
    sections.push({ name: 'Warm-up', tag: 'warm', items: warm }, { name: 'Most impactful', tag: 'main', items }, { name: 'Cool-down', tag: 'cool', items: cool });
  } else {
    sections.push({ name: mins <= 2 ? 'Most impactful — micro' : 'Most impactful', tag: 'main', items });
  }
  const reasons = picks.map(r => `${r.name} (score ${r.score}) — ${r.whyParts.slice(0, 3).join('; ') || 'highest ranked for your findings today'}.`);
  if (mins > 2) reasons.push('One move per pattern cluster first, so tilt work never crowds out your right hip — coverage is the clinical point.');
  if (deload) reasons.push('Deload week is on — sets capped at 2 on purpose.');
  if (energy === 'low') reasons.push('Low energy: sets capped at 2. Finishing small beats skipping.');
  return { title: `Most impactful — ${mins <= 2 ? 'micro · ~2 min' : mins + ' min'}`, kind: 'impactful', mins, reasons, sections: sections.filter(s => s.items.length) };
}

// January 2-minute micro (Dec 29 audit): the smallest viable daily —
// figure-4 + single knee-to-chest + bird-dog, counts as done. Flare
// (pain >= 7) stays relief-only, here as everywhere.
export const JANUARY_MICRO = [
  ['figure4', '1 × 30 sec / side'],
  ['kneechest', '4 reps alternating · 10-sec holds'],
  ['birddog', '1 × 4 / side · 5-sec holds'],
];
export const JANUARY_MICRO_GATE = 'Progress one variable only after two weeks with pain average at or below baseline and no spreading leg symptoms.';
export function buildJanuaryMicro(lib, ctx) {
  if (flareActive(ctx)) {
    return {
      title: 'January micro — relief only today', kind: 'flare', mins: 2,
      reasons: ['Pain is at flare level (7+), so today is relief only. It still counts as done.', JANUARY_MICRO_GATE],
      sections: [{ name: 'Relief', tag: 'cool', items: named(lib, ctx, FLARE_ITEMS.map(([id, dose]) => ({ id, dose }))) }],
    };
  }
  const items = named(lib, ctx, JANUARY_MICRO.map(([id, dose]) => ({ id, dose, capped: true })));
  return {
    title: 'January micro · ~2 min', kind: 'janmicro', mins: 2,
    reasons: ['Figure-4, single knee-to-chest, bird-dog. The 2-minute version counts as done.', JANUARY_MICRO_GATE],
    sections: [{ name: 'January micro', tag: 'main', items }],
  };
}
