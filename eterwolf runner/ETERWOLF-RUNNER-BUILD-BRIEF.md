# ETERWOLF: RUN THE SOUNDTRACK — Build Brief for Claude Code

**Working title:** Eterwolf Runner (rename anytime — the code shouldn't hardcode the name)
**One-liner:** A one-tap auto-runner where you play as Eterwolf running through worlds built from his real songs. Song 1 is free. The rest unlock with a subscription.
**Owner:** Mel (BACKO) · **Artist:** Eterwolf · **Music source:** Eterwolf originals (Suno-enhanced)

---

## 1. STACK (all things Mel has shipped before)

| Layer | Choice | Why |
|---|---|---|
| Game engine | **Phaser 3** (plain HTML/JS, no framework) | Same as BACKO School. Auto-runners are a core Phaser pattern. |
| Audio | **Web Audio API** via Phaser's sound manager | Gives the precise clock the whole game syncs to. |
| Hosting | **Cloudflare Pages** | Same pipeline as Fallow / BACKO School. |
| Auth + data | **Supabase** | Stores user, subscription status, unlocked skins, best scores. |
| Payments | **Stripe Checkout** + webhook (Cloudflare Worker or Supabase Edge Function) | Same approach as Fallow, but subscription mode instead of one-time. |
| App shell | **PWA** (manifest + service worker) | Installable on phones now; wrap with Bubblewrap → Android TWA later (verify current Bubblewrap steps + Google Play billing rules at that time). |

**GitHub repos to use for MECHANICS (not art):**
- `phaserjs/phaser` — the engine itself (npm: `phaser`).
- `juneekim7/rhy-game` — reference only, for its judgement/timing logic ideas (don't fork; read how it handles ms-accuracy).
- `Garlov/AutoRhythm` — reference only, for the idea of auto-generating obstacle timestamps from audio frequencies (possible future "auto-draft a level" feature).
- `GoogleChromeLabs/bubblewrap` — later, for wrapping the PWA into an Android app.
- `GoogleChrome/workbox` — service worker tooling for the PWA offline shell.

⚠️ Before reusing any code (not just reading it), check the repo's LICENSE file. MIT/Apache = fine for commercial. No license file = don't copy code from it.

---

## 2. CORE GAME RULES

- Eterwolf auto-runs left→right at a constant speed (speed is set per song — see §5).
- **One input: tap = jump.** That's the entire control scheme for V1. (No hold-jump, no double-jump in V1 — add later as a skill unlock if wanted.)
- Hit an obstacle → death animation/particle burst → song restarts from 0 (or last checkpoint, V2) → instant retry. Retry must be < 1 second; fast retry is what makes this genre addictive.
- Win = survive to the end of the song. Show: song title, % complete, best %, "Next World" button.
- Progress = % of song survived (like Geometry Dash's progress bar). The progress bar doubles as the song's waveform/timeline.
- First ~2 seconds of every song are obstacle-free (player settles in).

**Collectibles (V1.5, optional):** 3 "notes" hidden per level (like GD's coins). Collecting all 3 in a world = bonus skin or wallpaper download.

---

## 3. THE SYNC SYSTEM (most important section)

**Principle: the song is the clock. The game renders off the song's position. Never the other way around.**

```js
// every frame
const t = music.seek;                  // current song time in seconds (Phaser sound)
const speed = world.pixelsPerSecond;   // constant per song
for (const ob of level.obstacles) {
  ob.sprite.x = playerX + (ob.time - t) * speed;
}
```

- Each obstacle is `{ time, type }` where `time` = the second in the song the obstacle reaches the player's x position.
- Because position is *derived* from audio time every frame, the game can never drift out of sync — even if frames drop, obstacles snap to where the music says they should be.
- On death: `music.stop()` → reset → `music.play()` → obstacles re-derive automatically. Zero desync risk.
- Jump physics (gravity, jump velocity) run on normal game time — only obstacle *positions* are slaved to the music.

**Level file format (`/levels/<song-slug>.json`):**
```json
{
  "song": "midnight-howl",
  "title": "Midnight Howl",
  "bpm": 96,
  "pixelsPerSecond": 420,
  "duration": 192.4,
  "world": "night-forest",
  "obstacles": [
    { "time": 4.50, "type": "spike" },
    { "time": 5.12, "type": "spike" },
    { "time": 6.75, "type": "gap", "width": 1 },
    { "time": 9.00, "type": "block", "height": 1 }
  ],
  "collectibles": [ { "time": 22.3, "y": "high" } ]
}
```

**Obstacle types for V1 (keep it to 3):**
1. `spike` — jump over it (single, double, triple groupings)
2. `gap` — hole in the ground, jump across (width in ground-tiles)
3. `block` — raised platform you jump onto/off (height in tiles)

Three types is enough for endless variety when placed musically. More types = more art + more bugs. Resist adding more until 5+ levels exist.

---

## 4. THE CHART STUDIO (the "recording mode")

A hidden dev route (`/studio`, behind a password) where Mel builds levels by feel:

**Pass 1 — Record:** Song plays. Mel taps anywhere on screen on every beat/hit where an obstacle should land. Every tap stores `music.seek` into an array. A visual metronome pulse and a live counter show taps landing.
**Pass 2 — Assign:** The recorded timestamps appear as markers on a scrollable timeline. Tap a marker to cycle its type (spike → gap → block) and grouping. Defaults to `spike`.
**Pass 3 — Test:** "Play from here" — scrub to any timestamp and test-play that section without restarting the whole song.
**Export:** "Copy JSON" button outputs the level file ready to paste into `/levels/`.

Extras worth the build time:
- **Offset calibration:** a setting that shifts ALL timestamps by ±ms, because touchscreens add input latency (typically 50–100ms — approximate, test on your phone). Mel taps to a metronome 10 times, studio computes her average offset, applies it automatically.
- **Density warning:** flag any two obstacles < 0.35s apart (roughly the minimum human-reactable gap at normal speed — tune by playtesting).

---

## 5. WORLDS SYSTEM

Each song = one world. A world is pure config — no code changes per world:

```json
{
  "id": "night-forest",
  "layers": [
    { "img": "forest-far.png",  "scrollFactor": 0.1 },
    { "img": "forest-mid.png",  "scrollFactor": 0.4 },
    { "img": "forest-near.png", "scrollFactor": 0.8 }
  ],
  "groundTile": "forest-ground.png",
  "palette": { "obstacle": "#8FB996", "glow": "#D7F9E9", "ui": "#1A2E22" },
  "ambientParticles": "fireflies"
}
```

Backgrounds are Phaser `tileSprite` layers scrolling at different factors (parallax). 2–3 layers per world. Particles (fireflies, rain, embers, snow) are Phaser's built-in particle emitter — pure config, big immersion win.

### Genre → World mapping (defaults; Mel's song analysis can override)

| Genre / mood | World theme | Palette feel | Speed (px/s) | Obstacle density |
|---|---|---|---|---|
| Reggaeton | Neon street carnival / beach at night | Hot pink, teal, gold | 460–520 | High, syncopated (place on the dembow off-beats) |
| Downtempo | Misty forest at dawn | Sage, cream, soft gold | 340–380 | Sparse, flowing |
| Electronic / EDM | Cyber city, neon grid | Electric blue, magenta, black | 480–560 | Builds with the drop: sparse verse → dense drop |
| Enya-style / ethereal | Floating islands, aurora ocean | Lavender, seafoam, pearl | 320–360 | Very sparse, wide gentle jumps, "gliding" feel |
| Classical | Marble palace in the clouds | Ivory, gold, sky blue | varies with movement | Mirror the dynamics: quiet = empty, crescendo = clusters |
| Pop | Candy-color skyline, sunset rooftops | Coral, sky, lemon | 420–470 | Medium, hits on every chorus downbeat |
| Synth / retrowave | Sunset grid horizon, chrome mountains | Purple, hot orange, cyan | 440–500 | Steady, hypnotic, regular spacing |
| Metal | Volcanic ridge, ruined fortress | Black, ember red, ash | 540–600 | Dense, brutal, double/triple spike clusters on riffs |
| Jazz | Smoky noir city, rain, neon signs | Ink blue, amber, smoke grey | 360–420 | Irregular — obstacles land on the swing, not the grid |
| Gregorian / sacred | Gothic cathedral interior, candlelight | Stone grey, candle gold, deep violet | 300–340 | Long empty stretches, obstacles on chant phrase-endings |

Speeds are starting points — playtest each. Faster = harder, independent of obstacle count.

---

## 6. SONG → LEVEL WORKFLOW (repeat for every song)

1. **Mel uploads the MP3 to Claude (this chat app).**
2. **Claude analyzes it with code** (librosa in the code environment): BPM, duration, energy curve, section boundaries (intro / verse / chorus / drop / outro).
3. **Claude returns a Level Spec:** world theme + palette hexes, `pixelsPerSecond`, a section map ("0:00–0:14 intro: no obstacles · 0:14–0:45 verse: light spikes on beats 1&3 · 0:45–1:10 chorus: dense…"), a background image prompt for each parallax layer, and a particle suggestion.
4. **Mel generates the 2–3 background layers** from those prompts (any image tool), exports per the sizes in the Asset Spec doc.
5. **Mel opens Chart Studio**, records the taps following the section map, assigns types, tests, exports JSON.
6. **Drop the JSON + images into the repo**, add the song to `worlds.json`, push → Cloudflare deploys.
7. **Play it. If a section feels unfair or boring, re-record just that section in Studio.**

Time per level once the pipeline exists: realistically one evening.

---

## 7. MONETIZATION & ACCOUNT FLOW

- **Free:** World 1 (pick the catchiest song — it's the hook). Playable forever, no account needed.
- **Account (free, Supabase magic link):** saves progress + best scores. Prompt to create one *after* they finish/nearly finish World 1, never before.
- **Subscription (Stripe Checkout, monthly + a discounted yearly):** unlocks all worlds + all current and future songs + subscriber skin. Locked worlds are VISIBLE on the map, greyed out with their song titles showing — desire comes from seeing what exists.
- Webhook updates `subscriptions` table in Supabase; the game checks entitlement on world select. Cache entitlement locally so the game works offline for subscribers.
- **Skins:** earned, not bought, in V1 (finish a world = its skin; all collectibles = bonus skin; subscriber-exclusive golden Eterwolf). Skins are retention, not revenue, for now.
- Every world's results screen has a quiet "♪ Listen on Spotify/YouTube" link → the game funnels into streams too.

⚠️ Verify Suno's commercial license terms for paid-app use before charging. ⚠️ When wrapping for Google Play later, check Play's current billing-policy rules for subscriptions.

---

## 8. SCREENS (V1 complete list — keep it this small)

1. **Title** — logo, Eterwolf idle animation, PLAY, ⚙ settings (volume, calibration), socials row.
2. **World Map** — horizontal scroll of world cards (art + song title + best %). Locked cards greyed with a lock. Tapping a locked card → paywall sheet.
3. **Game** — the run. Progress bar top, % counter, pause button.
4. **Results** — % / best %, retry, next world, listen link, (share button V2).
5. **Paywall** — one sheet: what you get, price, Stripe Checkout button. No dark patterns.
6. **Chart Studio** — dev only, password-gated route.

---

## 9. BUILD ORDER FOR CLAUDE CODE (phases = separate sessions)

**Phase 1 — Core run (no audio yet):** Phaser scaffold, ground, gravity, tap-jump, placeholder rectangle player, spike collision, death + instant restart. *Done when: it feels snappy on a phone.*
**Phase 2 — Music sync:** load one song, implement the seek-driven obstacle system with a hand-written 10-obstacle JSON. *Done when: obstacles land on beats and never drift, even after deaths.*
**Phase 3 — Chart Studio:** record / assign / test / export + offset calibration. *Done when: Mel charts a full song without touching JSON by hand.*
**Phase 4 — Worlds + sprite:** parallax layers from config, particles, swap rectangle for the Eterwolf sprite sheet (see Asset Spec doc), skin system reading the same sheet layout.
**Phase 5 — Map, results, PWA:** world map, results screen, manifest + service worker, deploy to Cloudflare Pages.
**Phase 6 — Accounts + Stripe:** Supabase auth, entitlements, Stripe Checkout + webhook, paywall sheet.
**Phase 7 — Polish:** sound effects (jump/death/unlock), screen shake on death, combo glow when surviving a dense section, haptics (`navigator.vibrate`, Android only).

How to hand this to Claude Code: put this file in the repo root as `BRIEF.md`, then per phase prompt: *"Read BRIEF.md. Build Phase N only. Don't build ahead."* Commit after every phase. Test on your actual phone (Cloudflare preview deploys) before moving on — desktop feel lies about mobile feel.

---

## 10. NON-GOALS FOR V1 (write these down so scope doesn't creep)

No level editor for players. No multiplayer/leaderboards. No iOS App Store. No ads. No coins/gems economy. No more than 3 obstacle types. No story cutscenes. Ship 3 worlds (1 free + 2 locked), then grow one world per new song.
