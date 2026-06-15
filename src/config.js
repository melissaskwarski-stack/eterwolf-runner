// ---------------------------------------------------------------------------
// Phase 2 tunables. The song is the clock (BRIEF §3): obstacle x is derived
// PURELY from music.seek every frame — no offset, no drift. The chart times in
// desert-code-in-d.json are real librosa beat timestamps, so jumps fall in
// rhythm. Everything you'd want to tweak for *feel* lives here.
// ---------------------------------------------------------------------------

export const GAME = {
  WIDTH: 800,
  HEIGHT: 450,
  BG_COLOR: '#2a1408', // only shows during load / letterbox bars
};

export const WORLD = {
  // Running-ground band height. platform-one-block.png is sized to this in the
  // build step and tiled horizontally.
  GROUND_HEIGHT: 96,
};

export const PLAYER = {
  FRAME: 68,
  SCALE: 1.7, // → ~116px tall
  X: 150, // fixed; the world scrolls past

  BODY_W: 22,
  BODY_H: 52,
  BODY_OFFSET_X: 20,
  BODY_OFFSET_Y: 8,

  GRAVITY_Y: 2100,
  JUMP_VELOCITY: -800, // max jump height ≈ 152px

  COYOTE_MS: 90,
  JUMP_BUFFER_MS: 120,
};

// Death hazards. `tex` = loaded image key, `h` = on-screen height (px).
export const HAZARD = {
  VARIANTS: {
    spike: { tex: 'spike', h: 56 },
    'cactus-sm': { tex: 'cactus-sm', h: 60 },
    'cactus-tall': { tex: 'cactus-tall', h: 82 },
    spikes3: { tex: 'spikes3', h: 56 },
    cluster: { tex: 'spikes-cluster', h: 62 },
    pink: { tex: 'pink-spike', h: 60 },
  },
  SINGLE_KEYS: ['spike', 'cactus-sm', 'cactus-tall'],
  INSET_SIDE: 0.24,
  INSET_TOP: 0.12,
};

// Blocks / platforms — solid: land on top = safe, run into the side = crash.
// Art by height: 1 = block, 2 = medium pillar, 3 = large pillar; the labelled
// climax platforms use the platform-one-block tile.
export const BLOCK = {
  UNIT_H: 44, // px of elevation per `height` unit
  MAX_W: 96,
  INSET_SIDE: 0.12,
  LAND_TOL: 16,
};

// Gaps — holes in the ground. Grounded over one = you fell in. Jump across.
export const GAP = {
  UNIT_W: 150,
  COLOR: 0x1a0d05,
  EDGE: 0x3a2412,
};

// The climax (~150s): a 3-platform beat-hop with pink-spike pits between.
export const CLIMAX = {
  START: 150.0,
  END: 150.92,
  REWARD_AT: 151.3, // clear all 3 → camera shake + flash
};

export const DEATH = {
  RESTART_MS: 650,
};

export const LEVEL = {
  KEY: 'level',
  URL: 'levels/desert-code-in-d.json',
};

// Backgrounds scroll end-to-end as a slow parallax loop, overlapping by a soft
// left-edge fade so each vista dissolves into the next (no hard seam).
export const BG = {
  KEYS: ['bg1', 'bg2', 'bg3', 'bg4'], // the looping desert vista
  FINALE: 'bg5', // oasis/crystal scene — the ending backdrop
  SCROLL_FACTOR: 0.3, // slow parallax behind the action
  FADE_FRAC: 0.1, // left-edge crossfade width (must match build-sprites.mjs)
  OUTRO_START: 165, // seconds — begin fading to the finale backdrop
};

export const AUDIO = {
  SONG_KEY: 'song',
  SONG_URL: 'audio/desert-code-in-d.mp3',
  VOLUME: 0.5,
};

// Input offset is for touch-latency on the JUMP timing only — it is NOT applied
// to obstacle positioning (positioning is pure music.seek). Default 0.
export const INPUT = { OFFSET_MS: 0 };

// Press D in-game to toggle a live music.seek / beat readout (sync debugging).
export const DEBUG = { SHOW_SEEK: false };
