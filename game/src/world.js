// The puzzle's state: three slow rings, the dimming they earn, and the breathing cue that
// closes the session. No score, no timer, no fail state — only settling, dimming and quiet.
import {
  BREATH_HOLD_SECONDS, BREATH_IN_SECONDS, BREATH_OUT_SECONDS, BREATH_ROUNDS,
  DIM_PER_RING, DIM_REST, IDLE_DRIFT_DEGREES_PER_SECOND, RINGS, SNAP_DEGREES,
} from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_BREATHING = 'breathing';
export const PHASE_GOODNIGHT = 'goodnight';

export const EVENT_RING_LOCKED = 'ring-locked';
export const EVENT_ALL_SETTLED = 'all-settled';
export const EVENT_BREATH_DONE = 'breath-done';

const TAU = Math.PI * 2;

function angleDistance(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export function createWorld() {
  const rings = RINGS.map((def) => ({
    def,
    rotation: def.start, // degrees; 0 is home, where every symbol meets its guide
    locked: false,
    lockGlow: 0, // 1 just after locking, fading slowly so the settle is visible
    targetRotation: def.home,
  }));
  const listeners = new Map();
  const state = {
    phase: PHASE_TITLE,
    rings,
    selectedRing: 0, // the ring the keyboard turns
    elapsed: 0,
    breathTime: 0, // seconds inside the breathing cue
    breathRound: 0,
    breathPhase: 'in', // in | hold-in | out | hold-out
    startedAt: 0,
    events: [],
  };

  function on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, []);
    listeners.get(event).push(fn);
  }
  function emit(event, detail) {
    state.events.push({ event, detail });
    for (const fn of listeners.get(event) ?? []) fn(detail);
  }

  function lockedCount() {
    return rings.filter((r) => r.locked).length;
  }

  // 0 at the opening, 1 when the room is as dim as it gets.
  function dim() {
    return Math.min(1, DIM_REST + DIM_PER_RING * lockedCount());
  }

  function begin() {
    if (state.phase !== PHASE_TITLE) return;
    state.phase = PHASE_PLAY;
    state.startedAt = state.elapsed;
  }

  // Turn one ring by `delta` degrees. A ring near home eases in and locks; a locked ring
  // does not move. Returns the ring, so the caller can say what happened.
  function turnRing(index, delta) {
    const ring = rings[index];
    if (!ring || ring.locked || state.phase !== PHASE_PLAY) return ring;
    ring.rotation += delta;
    const away = angleDistance(ring.rotation, ring.targetRotation);
    if (Math.abs(away) <= SNAP_DEGREES) {
      ring.rotation = ring.targetRotation;
      ring.locked = true;
      ring.lockGlow = 1;
      emit(EVENT_RING_LOCKED, { ring: index, name: ring.def.name });
      if (lockedCount() === rings.length) {
        emit(EVENT_ALL_SETTLED, {});
      }
    }
    return ring;
  }

  function selectRing(index) {
    if (index >= 0 && index < rings.length) state.selectedRing = index;
  }

  function nearestRingIndex(distanceFromCenter, radii) {
    let best = 0;
    let bestGap = Infinity;
    for (let i = 0; i < radii.length; i += 1) {
      const gap = Math.abs(distanceFromCenter - radii[i]);
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    return best;
  }

  function breathCycleSeconds() {
    return BREATH_IN_SECONDS + BREATH_HOLD_SECONDS + BREATH_OUT_SECONDS + BREATH_HOLD_SECONDS;
  }

  function updateBreath(dt) {
    state.breathTime += dt;
    const cycle = breathCycleSeconds();
    const total = cycle * BREATH_ROUNDS;
    if (state.breathTime >= total) {
      state.phase = PHASE_GOODNIGHT;
      state.breathPhase = 'done';
      emit(EVENT_BREATH_DONE, {});
      return;
    }
    const inCycle = state.breathTime % cycle;
    state.breathRound = Math.floor(state.breathTime / cycle) + 1;
    if (inCycle < BREATH_IN_SECONDS) state.breathPhase = 'in';
    else if (inCycle < BREATH_IN_SECONDS + BREATH_HOLD_SECONDS) state.breathPhase = 'hold-in';
    else if (inCycle < BREATH_IN_SECONDS + BREATH_HOLD_SECONDS + BREATH_OUT_SECONDS) state.breathPhase = 'out';
    else state.breathPhase = 'hold-out';
  }

  // How open the breathing circle is right now, 0 (small, empty lungs) to 1 (full).
  function breathOpenness() {
    const cycle = breathCycleSeconds();
    const inCycle = state.breathTime % cycle;
    if (state.breathPhase === 'in') return inCycle / BREATH_IN_SECONDS;
    if (state.breathPhase === 'hold-in') return 1;
    if (state.breathPhase === 'out') {
      const outAt = inCycle - BREATH_IN_SECONDS - BREATH_HOLD_SECONDS;
      return 1 - outAt / BREATH_OUT_SECONDS;
    }
    return 0;
  }

  function update(dt) {
    state.elapsed += dt;
    for (const ring of rings) {
      if (ring.lockGlow > 0) ring.lockGlow = Math.max(0, ring.lockGlow - dt * 0.25);
    }
    if (state.phase === PHASE_PLAY) {
      // The dial breathes almost imperceptibly on its own; it never solves itself.
      for (const ring of rings) {
        if (!ring.locked) ring.rotation += IDLE_DRIFT_DEGREES_PER_SECOND * dt * 0.2;
      }
    }
    if (state.phase === PHASE_BREATHING) updateBreath(dt);
  }

  function startBreathing() {
    if (state.phase !== PHASE_PLAY) return;
    state.phase = PHASE_BREATHING;
    state.breathTime = 0;
    state.breathRound = 1;
    state.breathPhase = 'in';
  }

  function reset() {
    for (let i = 0; i < rings.length; i += 1) {
      rings[i].rotation = RINGS[i].start;
      rings[i].locked = false;
      rings[i].lockGlow = 0;
    }
    state.phase = PHASE_PLAY;
    state.breathTime = 0;
    state.breathRound = 0;
    state.breathPhase = 'in';
    state.selectedRing = 0;
  }

  return {
    state,
    on,
    begin,
    update,
    turnRing,
    selectRing,
    nearestRingIndex,
    lockedCount,
    dim,
    startBreathing,
    breathOpenness,
    reset,
    angleDistance,
    TAU,
  };
}
