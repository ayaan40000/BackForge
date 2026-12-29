// Saved Moves (v4.11): exercises Ayaan saved on Instagram/Facebook, reviewed
// against his safety invariants before they may be prescribed. The catalogue is
// reviewed data (data/saved-moves.json) shipped with the app — the app never
// scrapes social platforms and holds no social credentials. Avoid/unreviewed
// entries stay visible with the reason, and are hard-excluded from every
// builder and from panel-plan import. There is no override, by design.
import { parseDose } from './dose.js';

export const VERDICTS = ['safe', 'modify', 'avoid', 'unreviewed'];
export const VERDICT_LABEL = { safe: 'Safe for you', modify: 'Modify', avoid: 'Avoid for you', unreviewed: 'Not yet reviewed' };
// Dec 29 audit sub-states for unreviewed entries. Informational only: the
// verdict stays 'unreviewed', so hard-exclusion from builders is unchanged.
export const REVIEW_STATES = ['modify-candidate-gated', 'redundant-substitute', 'avoid-until-watched'];
export const REVIEW_STATE_LABEL = { 'modify-candidate-gated': 'Modify candidate — gated', 'redundant-substitute': 'Already covered', 'avoid-until-watched': 'Avoid until watched' };
export const REVIEW_STATE_WHY = {
  'modify-candidate-gated': 'Could become a modified move, but only after the video is watched and the gated pattern is cleared.',
  'redundant-substitute': 'Your library already covers this pattern in reviewed form — do the substitute instead.',
  'avoid-until-watched': 'Treat as avoid until the actual movements are watched and re-reviewed.',
};
// Closed target taxonomy shared with the library (join key for ranking).
export const SAVED_TARGETS = ['apt', 'core-endurance', 'glute-weak', 'hinge', 'hip-flexor', 'hip-ir', 'lateral-gap', 'posture', 'sciatica', 'upper-crossed'];
const BANNED = /press-up|pressup|sphinx|jefferson|russian twist|both knees|double knees/i;

export const savedStatus = (S, id) => (S?.saved?.status?.[id] && typeof S.saved.status[id] === 'object' ? S.saved.status[id] : {});
/** May this saved move be prescribed at all? (dismissal checked separately) */
export const savedEligible = e => !!e && (e.verdict === 'safe' || e.verdict === 'modify');
/** Eligible AND not dismissed by the owner — the builder/import gate. */
export const savedPrescribable = (e, S) => savedEligible(e) && !savedStatus(S, e.id).dismissed;

const CAT = { Hips: 'hip', Glutes: 'glute', Core: 'core', Mobility: 'mobility', Pattern: 'mobility', Posture: 'mobility' };
const EQUIP = { none: ['none'], loop: ['mini-band'], long: ['band'], gym: ['cable'], other: ['none'] };

/** A prescribable saved move in library-exercise shape (for ranking/player). */
export function savedAsExercise(e) {
  return {
    id: e.id, name: e.n, category: CAT[e.cat] || 'mobility', targets: e.targets || [],
    equipment: EQUIP[e.band] || ['none'], dose: e.dose, cues: e.cues || [], mistakes: [],
    regression: e.reg || '', progression: '', spinal_load: 'none', contra: [], level: 1,
    saved: true, verdict: e.verdict, creator: e.creator, source: e.source, url: e.url,
    modification: e.modification || '',
    coach: { setupCue: (e.cues || [])[0] || '', focusCue: (e.cues || [])[1] || (e.cues || [])[0] || '' },
  };
}

/** Workout item for a saved move, carrying its cues into the player. */
export function savedItem(e, dose) {
  const ex = savedAsExercise(e);
  return {
    id: e.id, name: e.n, dose: dose || e.dose,
    note: `From your saved posts (${e.creator})${e.verdict === 'modify' ? ' — modified version, see cues' : ''}`,
    cues: ex.cues, regression: ex.regression, category: ex.category,
    setupCue: ex.coach.setupCue, focusCue: ex.coach.focusCue,
  };
}

/**
 * Catalogue self-check (tests + dev): returns a list of problems, [] when clean.
 * This is the compile-time safety property for uncurated social content.
 */
export function validateSavedCatalogue(entries, lib) {
  const problems = [];
  if (!Array.isArray(entries)) return ['saved catalogue is not a list'];
  const seen = new Set();
  for (const e of entries) {
    const at = e?.id || '(no id)';
    if (!e || typeof e !== 'object') { problems.push(`${at}: not an object`); continue; }
    if (seen.has(e.id)) problems.push(`${at}: duplicate id`);
    seen.add(e.id);
    if (lib?.get(e.id)) problems.push(`${at}: id collides with the library`);
    if (!VERDICTS.includes(e.verdict)) problems.push(`${at}: unknown verdict ${e.verdict}`);
    if (!/^https:\/\/(www\.)?(instagram|facebook)\.com\//.test(e.url || '')) problems.push(`${at}: url is not an instagram/facebook https link`);
    if (!['instagram', 'facebook'].includes(e.source)) problems.push(`${at}: unknown source`);
    for (const t of e.targets || []) if (!SAVED_TARGETS.includes(t)) problems.push(`${at}: target ${t} outside the closed taxonomy`);
    if (!(e.targets || []).length) problems.push(`${at}: no targets`);
    if (e.verdict === 'avoid' && !(e.verdictWhy?.length > 20)) problems.push(`${at}: avoid without a reason`);
    if (e.substituteId && lib && !lib.get(e.substituteId)) problems.push(`${at}: substitute ${e.substituteId} not in library`);
    if (e.verdict === 'unreviewed' && !REVIEW_STATES.includes(e.reviewState)) problems.push(`${at}: unreviewed without a valid reviewState`);
    if (e.verdict !== 'unreviewed' && e.reviewState) problems.push(`${at}: reviewState on a ${e.verdict} entry`);
    if (e.duplicateOf && lib && !lib.get(e.duplicateOf)) problems.push(`${at}: duplicateOf ${e.duplicateOf} not in library`);
    if (savedEligible(e)) {
      if (!(e.cues || []).length) problems.push(`${at}: prescribable without cues`);
      if (!e.reg) problems.push(`${at}: prescribable without a regression (modify, don't stop)`);
      if (parseDose(e.dose || '').sets < 1 || !/\d/.test(e.dose || '')) problems.push(`${at}: dose does not parse: ${e.dose}`);
      if (BANNED.test(`${e.n} ${(e.cues || []).join(' ')} ${e.modification || ''}`)) problems.push(`${at}: prescribable entry matches a banned movement`);
    }
    if (e.verdict === 'modify' && !(e.modification?.length > 20)) problems.push(`${at}: modify without the modification written out`);
  }
  return problems;
}
