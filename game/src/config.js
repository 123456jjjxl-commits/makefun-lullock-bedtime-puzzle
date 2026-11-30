// Lullock's fixed tuning: the palette, the three rings, the lullaby and the breathing cue.
// Nothing here is random at run time; the sky's stars come from a seeded shuffle in random.js.
export const SEED = 7;

// Twilight at the start, near-night at the end: the sky lerps between these as rings settle.
export const SKY_TOP_START = [38, 48, 96];
export const SKY_TOP_END = [7, 9, 26];
export const SKY_BOTTOM_START = [94, 84, 138];
export const SKY_BOTTOM_END = [16, 18, 44];

// How dark the room gets once every ring has settled (0 = opening light, 1 = fully dimmed).
export const DIM_PER_RING = 0.3;
export const DIM_REST = 0.1;

// Snap window: a ring within this many degrees of home eases in and locks.
export const SNAP_DEGREES = 7;
// A drag may turn a ring no faster than this (degrees per second of pointer travel is
// converted through the pointer angle, so this caps keyboard nudges instead).
export const KEY_NUDGE_DEGREES = 0.55;

// One slow turn: the rings drift on their own only this much, so the puzzle never solves itself.
export const IDLE_DRIFT_DEGREES_PER_SECOND = 0.12;

// The three rings of the moon dial, outside in. `home` is the rotation (degrees) where every
// symbol meets its guide; `start` is where the dial begins, so each ring has one slow turn to make.
export const RINGS = [
  {
    name: 'star ring',
    radius: 0.315, // fraction of the smaller canvas side
    symbols: ['star', 'star', 'star'],
    symbolAngles: [18, 138, 258], // degrees around the ring, relative to the ring
    home: 0,
    start: 52,
    glow: '#ffd98a',
  },
  {
    name: 'moon ring',
    radius: 0.235,
    symbols: ['crescent', 'crescent'],
    symbolAngles: [62, 242],
    home: 0,
    start: -38,
    glow: '#ffe9b8',
  },
  {
    name: 'dream ring',
    radius: 0.155,
    symbols: ['cloud', 'cloud'],
    symbolAngles: [105, 285],
    home: 0,
    start: 71,
    glow: '#cdd8ff',
  },
];

// The closing breathing cue: inhale 4 s, hold 1 s, exhale 6 s, hold 1 s, three slow rounds.
export const BREATH_IN_SECONDS = 4;
export const BREATH_HOLD_SECONDS = 1;
export const BREATH_OUT_SECONDS = 6;
export const BREATH_ROUNDS = 3;

// An original music-box lullaby in C major pentatonic: [midi note, beats]. One beat is slow.
export const LULLABY_BEAT_SECONDS = 0.62;
export const LULLABY_MELODY = [
  [72, 1], [76, 1], [79, 1], [81, 2], [79, 1], [76, 1],
  [74, 1], [76, 2], [72, 1], [67, 1], [69, 2], [67, 1],
  [72, 1], [74, 1], [76, 2], [79, 1], [81, 1], [79, 2],
  [76, 1], [74, 1], [72, 2], [69, 1], [67, 3], [0, 1],
];
// A low drone under the melody: two soft roots that never hurry.
export const LULLABY_DRONE = [48, 55];
