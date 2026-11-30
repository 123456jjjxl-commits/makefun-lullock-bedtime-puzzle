// Staged scenes for screenshots: ?shot=start|play|dimmed|breathing (with &seed=N) paints one
// moment of a session instead of running the loop, twice, then sets window.__shotReady so a
// screenshot tool knows the frame is settled. Every scene is the app's own code, mid-session.
import { PHASE_BREATHING, PHASE_PLAY, PHASE_TITLE } from './world.js';

function lockRing(world, index) {
  const ring = world.state.rings[index];
  ring.rotation = ring.def.home;
  ring.locked = true;
  ring.lockGlow = 0.6;
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    state.phase = PHASE_TITLE;
    return { screen: PHASE_TITLE };
  }
  if (name === 'play') {
    state.phase = PHASE_PLAY;
    lockRing(world, 0); // the star ring has settled; two rings still turn
    state.rings[1].rotation = -20;
    state.rings[2].rotation = 45;
    return { screen: PHASE_PLAY };
  }
  if (name === 'dimmed') {
    state.phase = PHASE_PLAY;
    lockRing(world, 0);
    lockRing(world, 1);
    lockRing(world, 2); // every ring settled: the room at its dimmest, just before the breath
    return { screen: PHASE_PLAY };
  }
  if (name === 'breathing') {
    state.phase = PHASE_BREATHING;
    lockRing(world, 0);
    lockRing(world, 1);
    lockRing(world, 2);
    state.breathTime = 2; // mid-inhale of the first slow breath
    state.breathRound = 1;
    state.breathPhase = 'in';
    return { screen: PHASE_BREATHING };
  }
  state.phase = PHASE_TITLE;
  return { screen: PHASE_TITLE };
}
