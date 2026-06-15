# Eterwolf Runner

A one-tap, music-synced auto-runner built with **Phaser 3** + **Vite**.

> **Status: Phase 2 — Music sync (the first real level).** Eterwolf runs the song
> **“Desert Code (In D)”**: obstacles are charted to the music and their positions
> are derived from the song's playback time every frame, so they never drift —
> even after deaths. Death restarts the song from 0 for an instant retry; survive
> to the end (171.6s) for the victory screen. Chart Studio, accounts, and the
> world map are later phases in the build brief.

## Run it locally

You need [Node.js](https://nodejs.org) installed.

```bash
npm install        # first time only
npm run dev        # builds assets (sprites/bg/level), then starts Vite
```

Vite prints two URLs:

```
➜  Local:   http://localhost:5180/
➜  Network: http://192.168.110.187:5180/   ← open THIS on your phone
```

### Test on your phone

1. Phone on the **same Wi-Fi** as this computer.
2. Run `npm run dev`, open the **Network** URL it prints (the IP can change — trust
   what Vite prints over the example above) in your phone's browser.
3. First time only: Windows may pop a **Firewall** prompt for Node.js — click
   **Allow** (private networks), or your phone can't reach it.
4. Hold the phone **landscape** — the game is 16:9.

## How to play

- **Tap** anywhere (or **Space / ↑ / W** on desktop) to jump.
- The song + level start on your first tap (browsers block audio until you interact).
- **Spikes & cacti** kill you — jump over them.
- **Gaps** (dark holes in the gold floor) — jump across.
- **Blocks** are platforms — land on top, but smacking the side is a crash.
- Hit something → death animation → the song restarts from 0 (retry in ~0.65s).
- Survive to the end → **victory dance** + your **% complete** and **best %**.

## How the sync works (BRIEF §3)

The song is the clock. Every frame, each obstacle's screen position is computed as
`x = playerX + (obstacle.time − music.seek) × pixelsPerSecond`. Because position is
*derived* from the audio time, the game can never fall out of sync — dropped frames
or deaths just re-derive from wherever the music is.

The level lives in [`desert-code-in-d.json`](desert-code-in-d.json) (114 charted
obstacles: 89 spikes, 16 blocks, 9 gaps) — `pixelsPerSecond`, `duration`,
`graceSeconds`, and the `obstacles` array drive everything.

**Touch latency:** if jumps feel late/early on your phone, nudge the global input
offset in the browser console:
`game.scene.keys.GameScene.offsetMs = 60` (positive = obstacles arrive later).

## How the assets work

A build step (`scripts/build-sprites.mjs`, runs automatically before `dev`/`build`)
prepares everything web-ready:

- Character **GIFs** (`running`, `dead`, `victory-dance`) → PNG sprite sheets
  (Phaser can't read animated GIFs). Plus your `jump-run` / `jump-short` poses.
- Obstacle **singles** (`spike`, `3 spikes`, `small/tall cactus`, `block`, `3d-block`)
  → trimmed, web-safe-named PNGs.
- `platform.png` → trimmed + sized → tiled as the running ground.
- `background-1…5.png` → downscaled for fast mobile loads (1–4 loop behind the
  action, 5 is the finale backdrop).
- The song → copied to a web-safe filename. Generated files are git-ignored.

## Tuning the feel

Gravity, jump strength, run speed, hitboxes, block/gap sizing, ground height,
input offset, music volume — all in [`src/config.js`](src/config.js). To see the
physics hitboxes, uncomment `debug: true` in [`src/main.js`](src/main.js).

## Scripts

- `npm run dev` — build assets + start the network dev server (port 5180)
- `npm run build` — production build into `dist/`
- `npm run preview` — serve the production build on the network
- `npm run build-sprites` — regenerate assets manually

## Project layout

```
index.html                 # Vite entry
vite.config.js             # dev server (host + port 5180)
desert-code-in-d.json      # the charted level
scripts/build-sprites.mjs  # asset pipeline (GIFs, obstacles, bg, platform, song)
public/                    # generated assets (git-ignored)
src/
  main.js                  # Phaser game config + boot
  config.js                # all gameplay tunables
  scenes/GameScene.js      # the run: seek-sync, collisions, backgrounds, win/death
```
