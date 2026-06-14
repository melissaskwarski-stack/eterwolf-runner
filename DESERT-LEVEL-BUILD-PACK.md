# DESERT CODE (IN D) — Level 1 Build Pack

This is everything Claude Code needs to build the first playable level with the real song. Hand it the prompt at the bottom.

---

## SONG ANALYSIS (measured, not guessed)

- **File:** `desert-code-in-d_.mp3` → rename to `desert-code-in-d.mp3` in repo
- **Duration:** 171.6s
- **Tempo:** 130.8 BPM (1 beat ≈ 0.459s, 1 bar ≈ 1.835s)
- **Key feel:** driving electronic, steady four-on-the-floor groove

### Section map (from energy analysis)

| Time | Section | Energy | Gameplay intent |
|---|---|---|---|
| 0–16s | Intro / build | low, rising | **Grace to 9s.** Then 3 lone teaching spikes, very wide spacing. Player learns "tap = jump." |
| 16–44s | Groove A1 | high, steady | **Light.** Single spikes every ~1.8s. Confidence-building rhythm. |
| 44–72s | Groove A2 | high | **Medium.** Introduce gaps (jump across holes) + first double-spikes. |
| 72–88s | Breakdown 1 | drops | **Breather.** Almost empty. 2 lone blocks teach platforms. |
| 88–116s | Groove B | high | **Medium-hard.** All 3 obstacle types mixed, denser. |
| 116–128s | Breakdown 2 | drops | **Breather.** Recover before the finale. |
| 128–168s | Finale | highest (peaks 0.64) | **Hard.** Spikes on alternating beats + "stairs" (ascending blocks) + a triple-spike at the climax (~150s). |
| 168–171.6s | Outro | tail | **Clear.** Run to the finish line → victory. |

This is a real difficulty ramp: teach → build → introduce → breathe → combine → breathe → climax. The breathers exist on purpose — constant pressure isn't fun, contrast is.

### The level file

`desert-code-in-d.json` is generated and ready (114 obstacles: 89 spikes, 16 blocks, 9 gaps). Drop it in `/levels/`. Tune any section in Chart Studio later if a part feels off — the timestamps are musically aligned but the *feel* is yours to adjust.

⚠️ **One calibration step:** these timings assume zero input latency. On a real phone you'll likely need a small global offset (≈ +50–100ms, approximate — test it). The brief's Chart Studio offset slider handles this. Playtest Level 1 and nudge the offset until jumps land on the beat.

---

## BACKGROUND (parallax loop)

Files in repo: `background-1.png` through `background-4.png` (the loop) + `background-5.png` (the ending screen).

Looking at the uploaded art, they're full painted scenes (~2048×800ish, each a complete desert vista). Treat them as a **horizontally looping back layer**, not separate parallax depths — they're too detailed to split. Approach:

- Tile the four backgrounds end-to-end and scroll them slowly behind the action (`scrollFactor` ~0.3). When background-4 scrolls off, loop back to background-1 → seamless desert that keeps changing.
- They share the same sunset palette and horizon line, so they blend as a continuous world.
- `background-5.png` (the oasis/crystal scene) is the **finale backdrop** — swap to it during the 168s outro as the finish line approaches, so the ending feels like arriving somewhere special.

**Ground:** the art already has a tiled brick floor at the bottom. Use a desert-brick ground texture matching it (sandy stone blocks). If you need a clean separate ground strip, crop the brick band from the bottom of any background, or generate a 256×256 seamless "desert sandstone brick" tile.

**Palette pulled from the art** (for obstacles/UI so they match):
- Sky orange `#E8852E` · deep sunset `#C44216` · sand `#D9A05B` · brick shadow `#7A4424` · cactus green `#5A8C3E` · crystal accent (finale) `#8B5CF6`

Obstacles should read as desert hazards: **spikes = bleached bone spikes or sharp rock shards**, **blocks = stacked sandstone bricks** (matching the ground), **gaps = cracks in the brick floor showing dark below**.

---

## CHARACTER (your GIFs)

You uploaded animated GIFs: `running.gif`, `jump.gif`, `jump-high.gif`, `victory-dance.gif`, `dead.gif`. 

For Phaser these need to be **sprite sheets (PNG strips), not GIFs** — Phaser can't read animated GIFs natively. Two options, tell Claude Code which:
- **Easiest:** Claude Code adds a tiny build step that converts each GIF into a horizontal PNG sprite strip + frame count (ImageMagick or a JS lib). Then loads them as sheets.
- **Manual:** you export frames from Pixel Lab as PNG strips instead of GIFs.

Animation mapping in game:
- `running` → default run loop
- `jump` → normal jump (rising)
- `jump-high` → use for the falling part, OR for jumps over tall blocks/stairs
- `victory-dance` → results screen on level complete
- `dead` → death animation before restart

---

## PHASE 2 PROMPT — paste into Claude Code

> Read BRIEF.md. Phase 1 (core run) is done. Now build Phase 2: real music sync with the first real level.
>
> 1. Load `desert-code-in-d.mp3` and implement the seek-driven obstacle system exactly as described in BRIEF.md §3 — the song's `seek` time is the source of truth, obstacle x-positions are derived from it every frame, so it never drifts. On death, stop and restart the song from 0 and re-derive obstacles.
> 2. Load the level from `/levels/desert-code-in-d.json`. Read `pixelsPerSecond`, `duration`, `graceSeconds`, and the `obstacles` array (types: `spike`, `gap` with width, `block` with height).
> 3. Set up the desert background: tile `background-1.png` through `background-4.png` end-to-end as a slowly-scrolling looping back layer (scrollFactor ~0.3), looping back to 1 after 4. Swap to `background-5.png` as the finale backdrop during the outro (after ~165s).
> 4. Use a desert-brick ground matching the art. Style obstacles as desert hazards (bone/rock spikes, sandstone-brick blocks, cracked-floor gaps) using this palette: spikes/accent from the sunset palette in this doc.
> 5. Convert my uploaded character GIFs (running, jump, jump-high, victory-dance, dead) into sprite sheets and wire them: running = default, jump = rising, jump-high = falling/tall jumps, dead = on death, victory-dance = on reaching the end.
> 6. Win condition: survive to 171.6s → show victory screen with victory-dance, % complete, and best %.
> 7. Add a global input-offset setting (default 0ms) I can adjust to compensate for touch latency.
>
> Build Phase 2 only. When done, give me the local network URL to test on my phone.

After this works, the next session is Phase 3 (Chart Studio) so you can fine-tune this level and build the next song yourself.
