# Lullock — the bedtime puzzle that dims you to sleep

A complete, original, playable web app for make.fun's
“Lullock: the bedtime puzzle that dims you to sleep” bounty.

## What it is

One slow rotating puzzle for an adult who plays to switch off. A moon dial
turns under a night sky: three rings — stars, crescents, clouds — each carrying
glowing symbols. Drag a ring slowly (or pick one with keys 1–3 and nudge it
with the arrow keys) until its symbols meet their faint guides. A ring that
finds its place settles with a soft chime, and the room grows a little darker
and a little quieter. When every ring has settled, the dial dissolves into a
short breathing cue — three slow breaths, in for 4, out for 6 — and the session
ends on “good night”.

There is no score, no timer, no fail state and no fast action.

## How to open it

Serve `game/` with any static HTTP server and open `index.html` in desktop
Chrome. No install, no network: every script is a file under `game/`, the
sound is synthesized live with WebAudio (an original music-box lullaby, a low
drone and a breath of wind), and all art is drawn in code — the app ships no
image or audio file.

```sh
node serve.ts   # serves game/ on http://localhost:8080
```

## How to play

- **Drag** a ring to turn it; the ring follows your hand, never faster.
- **Keys 1 / 2 / 3** pick a ring; **← / →** (or A / D) turn it slowly.
- **Enter / Space** begins from the title screen. The sound button
  bottom-right mutes the room.
- Settle all three rings, breathe three slow breaths, sleep well.

## Screenshots

`screenshots/` holds four real renders of the app's own code in a browser:

1. `1-start.jpg` — the opening: bright twilight, the dial waiting.
2. `2-play.jpg` — one ring settled, the room already a little darker.
3. `3-dimmed.jpg` — every ring settled, the room at its dimmest.
4. `4-breathing.jpg` — the closing breathing cue.

They were staged with `?shot=start|play|dimmed|breathing&seed=7`, the same
scenes the app paints live (`game/src/shots.js`).

## Files

- `game/index.html` — the page, its overlay text and the sound button.
- `game/src/main.js` — boot, the fixed-step loop, the four screens.
- `game/src/world.js` — the puzzle state: rings, locking, dimming, breathing.
- `game/src/render.js` — the night sky, the dial and the breathing circle.
- `game/src/input.js` — pointer drag and keyboard turning.
- `game/src/audio.js` — the synthesized lullaby, drone, wind and chimes.
- `game/src/config.js` — the fixed tuning: palette, rings, melody, breaths.
- `game/src/random.js` — the seeded random source behind the fixed sky.
- `game/src/shots.js` — the staged scenes used for the screenshots.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored
  `vendor/makefun-game.ts` library.
- `serve.ts` — a tiny static server for local play.

## License

MIT — see `LICENSE`.
