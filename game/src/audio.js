// The sound of the room: an original music-box lullaby, a low drone and a breath of wind,
// all synthesized in the browser with WebAudio — the app ships no audio file. The whole
// room quiets as the rings settle: the master gain follows the dimming, never jumping.
import { LULLABY_BEAT_SECONDS, LULLABY_DRONE, LULLABY_MELODY } from './config.js';

function midiToFrequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let windBus = null;
  let melodyTimer = null;
  let melodyIndex = 0;
  let nextNoteAt = 0;
  let muted = false;
  let started = false;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.9;
    musicBus.connect(master);
    windBus = ctx.createGain();
    windBus.gain.value = 0.05;
    windBus.connect(master);
    startWind();
    startDrone();
    return ctx;
  }

  // Wind: looped noise through a low-pass filter, barely there, like an open window at night.
  function startWind() {
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04; // brown-ish, soft
      data[i] = last * 2.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    source.connect(filter);
    filter.connect(windBus);
    source.start();
    lfo.start();
  }

  function startDrone() {
    for (const midi of LULLABY_DRONE) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = midiToFrequency(midi);
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      const slow = ctx.createOscillator();
      slow.frequency.value = 0.05;
      const slowGain = ctx.createGain();
      slowGain.gain.value = 0.02;
      slow.connect(slowGain);
      slowGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(musicBus);
      osc.start();
      slow.start();
    }
  }

  // One music-box note: a sine with a bright harmonic that dies away slowly.
  function playNote(midi, at, duration) {
    const freq = midiToFrequency(midi);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.value = freq * 2;
    const gain = ctx.createGain();
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.25;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.16, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(musicBus);
    osc.start(at);
    harmonic.start(at);
    osc.stop(at + duration + 0.1);
    harmonic.stop(at + duration + 0.1);
  }

  function scheduleMelody() {
    if (!ctx) return;
    const ahead = 0.6;
    while (nextNoteAt < ctx.currentTime + ahead) {
      const [midi, beats] = LULLABY_MELODY[melodyIndex % LULLABY_MELODY.length];
      const duration = beats * LULLABY_BEAT_SECONDS;
      if (midi > 0) playNote(midi, Math.max(nextNoteAt, ctx.currentTime + 0.02), duration * 1.9);
      nextNoteAt += duration;
      melodyIndex += 1;
    }
  }

  // A soft bell when a ring settles: three high notes, far apart, fading into the room.
  function chime() {
    if (!ctx || muted) return;
    const at = ctx.currentTime + 0.02;
    [84, 88, 91].forEach((midi, i) => {
      playNote(midi, at + i * 0.22, 2.6);
    });
  }

  function start() {
    const audioCtx = ensureContext();
    if (!audioCtx || started) return;
    started = true;
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    nextNoteAt = audioCtx.currentTime + 0.1;
    melodyTimer = window.setInterval(scheduleMelody, 200);
    setVolume(1);
  }

  // `level` is 1 at the opening and 0 when the room is fully quiet.
  function setVolume(level) {
    if (!ctx || !master) return;
    const target = muted ? 0 : 0.5 * Math.max(0, Math.min(1, level));
    master.gain.setTargetAtTime(target, ctx.currentTime, 1.5);
  }

  function setMuted(value) {
    muted = value;
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.4);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { start, setVolume, setMuted, isMuted, chime };
}
