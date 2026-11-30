// The night sky, painted on one canvas: a slow gradient that deepens as the rings settle,
// a seeded field of twinkling stars, the moon, the drifting fireflies, the three rings of
// the dial, and the breathing circle that closes the session. Everything is drawn from code;
// the app ships no image at all.
import { createRandom } from './random.js';
import { SEED, SKY_BOTTOM_END, SKY_BOTTOM_START, SKY_TOP_END, SKY_TOP_START } from './config.js';
import { PHASE_BREATHING, PHASE_GOODNIGHT, PHASE_PLAY, PHASE_TITLE } from './world.js';

const TAU = Math.PI * 2;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(from, to, t) {
  return `rgb(${Math.round(lerp(from[0], to[0], t))}, ${Math.round(lerp(from[1], to[1], t))}, ${Math.round(lerp(from[2], to[2], t))})`;
}

function drawStarShape(ctx, x, y, radius, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.42;
    const a = (i / 10) * TAU - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCrescent(ctx, x, y, radius, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.arc(0, 0, radius, Math.PI * 0.35, Math.PI * 1.65);
  ctx.arc(radius * 0.45, -radius * 0.15, radius * 0.82, Math.PI * 1.55, Math.PI * 0.45, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCloud(ctx, x, y, radius) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(-radius * 0.55, radius * 0.15, radius * 0.55, 0, TAU);
  ctx.arc(0, -radius * 0.25, radius * 0.7, 0, TAU);
  ctx.arc(radius * 0.6, radius * 0.2, radius * 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(SEED);
  // The fixed sky: 130 stars and 26 fireflies, placed once and never moved.
  const stars = Array.from({ length: 130 }, () => ({
    x: rng.next(),
    y: rng.next() * 0.82,
    r: rng.range(0.6, 1.9),
    phase: rng.range(0, TAU),
    speed: rng.range(0.25, 0.7),
  }));
  const fireflies = Array.from({ length: 26 }, () => ({
    x: rng.next(),
    y: rng.range(0.55, 0.92),
    r: rng.range(1.2, 2.4),
    phase: rng.range(0, TAU),
    drift: rng.range(4, 14),
    speed: rng.range(0.12, 0.3),
  }));
  const hills = Array.from({ length: 9 }, (_, i) => ({
    x: (i / 8) * 1.15 - 0.07,
    y: rng.range(0.86, 0.94),
    r: rng.range(0.16, 0.3),
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }

  function geometry() {
    const w = canvas.width;
    const h = canvas.height;
    const side = Math.min(w, h);
    return {
      w, h, side,
      cx: w / 2,
      cy: h * 0.52,
      unit: side / 1000,
    };
  }

  function drawSky(g, dim, time) {
    const top = mixColor(SKY_TOP_START, SKY_TOP_END, dim);
    const bottom = mixColor(SKY_BOTTOM_START, SKY_BOTTOM_END, dim);
    const grad = ctx.createLinearGradient(0, 0, 0, g.h);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, g.w, g.h);

    // Stars fade a little as the room darkens, and twinkle slowly — never flashing.
    const starAlpha = 0.95 - dim * 0.35;
    for (const s of stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * s.speed + s.phase);
      ctx.globalAlpha = starAlpha * twinkle;
      ctx.fillStyle = '#fdf6e3';
      ctx.beginPath();
      ctx.arc(s.x * g.w, s.y * g.h, s.r * (g.unit * 1.6), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // The moon: a soft disc with a halo, dimming with the room.
    const moonX = g.w * 0.82;
    const moonY = g.h * 0.16;
    const moonR = g.side * 0.055;
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.2);
    halo.addColorStop(0, `rgba(255, 240, 200, ${0.32 - dim * 0.18})`);
    halo.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(moonX - moonR * 3.2, moonY - moonR * 3.2, moonR * 6.4, moonR * 6.4);
    ctx.fillStyle = `rgba(250, 238, 205, ${0.96 - dim * 0.25})`;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(214, 196, 160, ${0.5 - dim * 0.2})`;
    for (const [dx, dy, dr] of [[-0.3, 0.15, 0.16], [0.25, -0.3, 0.12], [0.1, 0.4, 0.09]]) {
      ctx.beginPath();
      ctx.arc(moonX + dx * moonR, moonY + dy * moonR, dr * moonR, 0, TAU);
      ctx.fill();
    }

    // Fireflies drift low over the hills, slower and fainter as the night deepens.
    for (const f of fireflies) {
      const x = f.x * g.w + Math.sin(time * f.speed + f.phase) * f.drift * g.unit;
      const y = f.y * g.h + Math.cos(time * f.speed * 0.8 + f.phase) * 6 * g.unit;
      const glow = 0.35 + 0.3 * Math.sin(time * f.speed * 1.6 + f.phase);
      ctx.globalAlpha = Math.max(0.05, glow * (1 - dim * 0.55));
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x, y, f.r * g.unit * 1.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Faint hills along the bottom, darker as the sky darkens.
    ctx.fillStyle = `rgba(12, 14, 34, ${0.55 + dim * 0.35})`;
    for (const hill of hills) {
      ctx.beginPath();
      ctx.ellipse(hill.x * g.w, hill.y * g.h + g.side * 0.12, hill.r * g.w, g.side * 0.09, 0, Math.PI, TAU);
      ctx.fill();
    }
    ctx.fillRect(0, g.h * 0.94, g.w, g.h * 0.06);
  }

  function drawSymbol(kind, x, y, size, rotation, color, alpha) {
    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 0.9;
    if (kind === 'star') drawStarShape(ctx, x, y, size, rotation);
    else if (kind === 'crescent') drawCrescent(ctx, x, y, size, rotation);
    else drawCloud(ctx, x, y, size);
    ctx.restore();
  }

  function drawGuide(x, y, size, kind, alpha) {
    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * alpha;
    ctx.strokeStyle = '#e8ddc0';
    ctx.lineWidth = Math.max(1, size * 0.09);
    ctx.setLineDash([size * 0.28, size * 0.24]);
    ctx.beginPath();
    if (kind === 'cloud') {
      ctx.arc(x, y, size * 1.05, 0, TAU);
    } else {
      // A dotted outline in the symbol's own shape, so the target is readable at a glance.
      ctx.translate(x, y);
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? size * 1.05 : size * 0.44;
        const a = (i / 10) * TAU - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawRings(g, state, world, time) {
    const selected = state.selectedRing;
    state.rings.forEach((ring, index) => {
      const radius = ring.def.radius * g.side;
      const size = g.side * 0.026;
      const locked = ring.locked;
      const isSelected = index === selected && state.phase === PHASE_PLAY && !locked;

      // The ring itself: a hairline circle, brighter while it is the one being turned.
      ctx.save();
      ctx.strokeStyle = locked
        ? `rgba(255, 217, 138, ${0.5 + ring.lockGlow * 0.4})`
        : isSelected
          ? 'rgba(242, 233, 216, 0.6)'
          : 'rgba(242, 233, 216, 0.22)';
      ctx.lineWidth = isSelected ? g.unit * 2.2 : g.unit * 1.4;
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, radius, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // Faint guides: where each symbol belongs when the ring is home.
      ring.def.symbolAngles.forEach((angleDeg, i) => {
        const a = ((angleDeg + ring.def.home) * Math.PI) / 180 - Math.PI / 2;
        const x = g.cx + Math.cos(a) * radius;
        const y = g.cy + Math.sin(a) * radius;
        drawGuide(x, y, size, ring.def.symbols[i], locked ? 0.12 : 0.4);
      });

      // The symbols, riding the ring at its current rotation.
      ring.def.symbolAngles.forEach((angleDeg, i) => {
        const a = ((angleDeg + ring.rotation) * Math.PI) / 180 - Math.PI / 2;
        const x = g.cx + Math.cos(a) * radius;
        const y = g.cy + Math.sin(a) * radius;
        const glow = locked ? 1 : 0.85;
        const alpha = locked ? 0.95 : 0.8 + 0.15 * Math.sin(time * 0.7 + i * 1.7 + index);
        drawSymbol(ring.def.symbols[i], x, y, size, (ring.rotation * Math.PI) / 180, ring.def.glow, glow * alpha);
      });

      // A soft pulse where the ring has just settled.
      if (ring.lockGlow > 0) {
        ctx.save();
        ctx.globalAlpha = ctx.globalAlpha * ring.lockGlow * 0.35;
        ctx.strokeStyle = ring.def.glow;
        ctx.lineWidth = g.unit * 3;
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, radius + g.unit * 8 * (1 - ring.lockGlow), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    });
  }

  function drawBreathing(g, world, time) {
    const openness = world.breathOpenness();
    const base = g.side * 0.1;
    const radius = base + openness * g.side * 0.085;
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.5);
    const glow = ctx.createRadialGradient(g.cx, g.cy, radius * 0.2, g.cx, g.cy, radius * 1.7);
    glow.addColorStop(0, `rgba(255, 226, 160, ${0.28 + openness * 0.12 + pulse * 0.04})`);
    glow.addColorStop(1, 'rgba(255, 226, 160, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(g.cx - radius * 1.7, g.cy - radius * 1.7, radius * 3.4, radius * 3.4);
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 238, 205, 0.85)';
    ctx.lineWidth = g.unit * 1.6;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = `rgba(250, 238, 205, ${0.1 + openness * 0.12})`;
    ctx.beginPath();
    ctx.arc(g.cx, g.cy, radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function draw(state, world, time) {
    const g = geometry();
    const dim = world.dim();
    drawSky(g, dim, time);
    if (state.phase === PHASE_TITLE || state.phase === PHASE_PLAY) {
      drawRings(g, state, world, time);
    } else if (state.phase === PHASE_BREATHING) {
      // The dial dissolves: its rings fade out as the breathing circle fades in.
      const fade = Math.min(1, state.breathTime * 1.2);
      ctx.save();
      ctx.globalAlpha = 1 - fade;
      drawRings(g, state, world, time);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = fade;
      drawBreathing(g, world, time);
      ctx.restore();
    } else if (state.phase === PHASE_GOODNIGHT) {
      drawBreathing(g, world, time);
    }
    // The dimming veil: the whole room darkens as the session winds down.
    ctx.fillStyle = `rgba(4, 6, 20, ${dim * 0.34})`;
    ctx.fillRect(0, 0, g.w, g.h);
  }

  return {
    resize,
    draw,
    ringRadii() {
      const g = geometry();
      return [0.315, 0.235, 0.155].map((f) => f * g.side);
    },
  };
}
