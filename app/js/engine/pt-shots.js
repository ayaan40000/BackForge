// Photos and clips to bring to a physical therapist (pure list; storage is in ../media.js).
// Separate from the four-view photo check in photo.js: nothing here is measured or graded.
export const PT_SETUP = [
  'Barefoot, shorts, fitted top or bare back',
  'Camera level at waist height, whole body in frame',
  'Stand and sit as you naturally do. Do not correct your posture',
  'Do not turn or strain your neck to bring on tingling',
  'Skip any pose that causes sharp pain or pain down a leg',
];

const s = (id, label, hint, extra = {}) => ({ id, label, hint, ...extra });
export const PT_GROUPS = [
  { title: 'Standing', shots: [
    s('stand-front', 'Front', 'Face the camera, arms relaxed.'),
    s('stand-back', 'Back', 'Back to the camera, arms relaxed.'),
    s('stand-left', 'Left side', 'Left shoulder toward the camera.'),
    s('stand-right', 'Right side', 'Right shoulder toward the camera.'),
    s('stand-long', 'Back, after standing', 'Stand until the ache starts, then take it. Stop before it gets bad.'),
    s('bend-forward', 'Bend forward', 'Side view. Only as far as is comfortable.'),
    s('arch-back', 'Arch back', 'Side view. Small and gentle.', { extension: true }),
    s('leg-right', 'On right leg', 'From behind. Hold a wall nearby if needed.'),
    s('leg-left', 'On left leg', 'From behind. Hold a wall nearby if needed.'),
    s('squat', 'Small squat', 'From the front.'),
  ] },
  { title: 'Upper body, from behind', shots: [
    s('arms-side', 'Arms to the sides', 'Raise to shoulder height.'),
    s('arms-up', 'Arms overhead', 'Raise only as far as is comfortable.'),
  ] },
  { title: 'At your desk', shots: [
    s('desk-side', 'Sitting, side', 'Sit the way you usually work.'),
    s('desk-back', 'Sitting, back', 'Sit the way you usually work.'),
  ] },
  { title: 'On the floor', shots: [
    s('lie-back', 'Lying on your back', 'Taken from your feet. Let the feet rest.'),
    s('hip-ir', 'Hip internal rotation', 'On your front, knees together and bent 90 degrees, feet fall outward.'),
    s('bridge-side', 'Glute bridge, side', 'Lift only as far as is comfortable.'),
    s('bridge-feet', 'Glute bridge, from feet', 'Keep the hips as level as you can.'),
    s('bridge-right', 'One-leg bridge, right', 'Right foot down. Only if pain-free.'),
    s('bridge-left', 'One-leg bridge, left', 'Left foot down. Only if pain-free.'),
  ] },
];
export const PT_VIDEOS = [
  s('walk', 'Walking', 'Toward the camera and away from it.'),
  s('breathing', 'Relaxed breathing', 'On your back, one hand on chest and one on belly.'),
];

/** Groups with back-arching poses removed for an extension-intolerant back. */
export const ptGroups = extIntolerant => PT_GROUPS.map(g => ({ ...g, shots: g.shots.filter(x => !(extIntolerant && x.extension)) }));
