// Pointer and keyboard input: drag a ring to turn it slowly, or pick a ring with 1/2/3
// and nudge it with the arrow keys. A drag follows the pointer's angle around the dial's
// centre, so the ring turns exactly as far as the hand does — never faster.
import { KEY_NUDGE_DEGREES } from './config.js';

export const ACTION_BEGIN = 'begin';
export const ACTION_QUIT_TO_TITLE = 'quit-to-title';

export function createInput(canvas, world, callbacks) {
  const rect = () => canvas.getBoundingClientRect();
  let dragging = null; // { ring, lastAngle }
  let downAt = 0;
  let moved = false;

  function pointerAngle(event) {
    const r = rect();
    const x = event.clientX - r.left - r.width / 2;
    const y = event.clientY - r.top - r.height / 2;
    return (Math.atan2(y, x) * 180) / Math.PI;
  }

  function pointerRadius(event) {
    const r = rect();
    const x = event.clientX - r.left - r.width / 2;
    const y = event.clientY - r.top - r.height / 2;
    return Math.hypot(x, y);
  }

  function onPointerDown(event) {
    if (world.state.phase === 'title') {
      callbacks.onAction(ACTION_BEGIN);
      return;
    }
    if (world.state.phase !== 'play') return;
    const radii = callbacks.ringRadii();
    const ring = world.nearestRingIndex(pointerRadius(event), radii);
    dragging = { ring, lastAngle: pointerAngle(event) };
    world.selectRing(ring);
    downAt = performance.now();
    moved = false;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!dragging) return;
    const angle = pointerAngle(event);
    let delta = angle - dragging.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    if (Math.abs(delta) > 0.01) moved = true;
    dragging.lastAngle = angle;
    world.turnRing(dragging.ring, delta);
  }

  function onPointerUp(event) {
    if (!dragging) return;
    dragging = null;
    canvas.classList.remove('dragging');
    if (performance.now() - downAt < 250 && !moved) {
      // A still tap on a ring just selects it for the keyboard.
      const radii = callbacks.ringRadii();
      world.selectRing(world.nearestRingIndex(pointerRadius(event), radii));
    }
  }

  function onKeyDown(event) {
    if (event.key === '1' || event.key === '2' || event.key === '3') {
      world.selectRing(Number(event.key) - 1);
      return;
    }
    if (world.state.phase === 'title' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      callbacks.onAction(ACTION_BEGIN);
      return;
    }
    if (world.state.phase !== 'play') return;
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      world.turnRing(world.state.selectedRing, -KEY_NUDGE_DEGREES);
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      world.turnRing(world.state.selectedRing, KEY_NUDGE_DEGREES);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  return {
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
