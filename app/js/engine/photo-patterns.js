// Shared names for the photo posture patterns (split out so photo.js and physio.js don't import each other).
export const PHOTO_PATTERNS = ['pelvicTilt', 'forwardHead', 'shoulderRound', 'thoracicKyphosis', 'shoulderAsymmetry', 'pelvicObliquity', 'lateralShift'];
export const PHOTO_LABEL = { pelvicTilt: 'Pelvic tilt', forwardHead: 'Forward head', shoulderRound: 'Rounded shoulders', thoracicKyphosis: 'Hunched upper back', shoulderAsymmetry: 'Shoulder height difference', pelvicObliquity: 'Pelvis level', lateralShift: 'Sideways shift' };
/** photo pattern → posture-check pattern */
export const TO_TEST = { pelvicTilt: 'apt', forwardHead: 'head', thoracicKyphosis: 'back', shoulderRound: 'shoulders' };
export const PGRADES = ['clear', 'mild', 'moderate', 'marked', 'not-assessable'];
