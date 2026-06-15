// ---------------------------------------------------------------------------
// Phase 2 tunables. The song is the clock (BRIEF §3): obstacle positions are
// derived from music.seek every frame, so they never drift. Everything you'd
// want to tweak for *feel* lives here.
// Desert palette pulled from DESERT-LEVEL-BUILD-PACK.md.
// ---------------------------------------------------------------------------

export const GAME = {
  // 16:9 design resolution. Scale.FIT letterboxes this onto any phone screen.
  WIDTH: 800,
  HEIGHT: 450,
  BG_COLOR: '#2a1408', // dark desert — only shows during load / letterbox bars
};

export const WORLD = {
  // Height of the running ground band. The `platform.png` art is sized to this
  // in the build step (keep them in sync) and tiled horizontally.
  GROUND_HEIGHT: 96,
};

export const PLAYER = {
  // Character sprite sheets are 68×68 per frame (converted from the GIFs).
  FRAME: 68,
  SCALE: 1.7, // → ~116px tall on screen
  X: 150, // fixed horizontal position — the world scrolls past the player

  // Collision body, in *source-frame* pixels. Measured from the sprite's
  // non-transparent silhouette: character spans frame y[8..59], centered x≈31.
  BODY_W: 22,
  BODY_H: 52,
  BODY_OFFSET_X: 20,
  BODY_OFFSET_Y: 8,

  // Jump physics run on normal game time (BRIEF §3 — only obstacle *positions*
  // are slaved to the music). Max jump height ≈ 800²/(2·2100) ≈ 152px.
  GRAVITY_Y: 2100,
  JUMP_VELOCITY: -800,

  // Touchscreen forgiveness windows.
  COYOTE_MS: 90,
  JUMP_BUFFER_MS: 120,
};

// Death hazards — touching any of these kills you. `tex` is the loaded image
// key; `h` is on-screen height in px (width scales proportionally). Spikes in
// the chart cycle through the single-width variants for desert variety; the
// wide triple is sprinkled in only where spacing is comfortable.
export const HAZARD = {
  VARIANTS: {
    spike:       { tex: 'spike',       h: 56 },
    'cactus-sm': { tex: 'cactus-sm',   h: 60 },
    'cactus-tall': { tex: 'cactus-tall', h: 82 },
    spikes3:     { tex: 'spikes3',     h: 56 },
  },
  SINGLE_KEYS: ['spike', 'cactus-sm', 'cactus-tall'],
  INSET_SIDE: 0.24, // trim hitbox width so grazes are forgiving
  INSET_TOP: 0.12,
};

// Blocks — solid platforms. Land on the top = safe; run into the side = crash.
export const BLOCK = {
  UNIT_H: 44, // px of height per `height` unit in the JSON
  MAX_W: 96, // cap display width so tall blocks read as stacks, not giant cubes
  INSET_SIDE: 0.12,
  LAND_TOL: 16, // px tolerance for "landed on top" vs "hit the side"
};

// Gaps — holes in the ground. Grounded over one = you fell in. Jump across.
export const GAP = {
  UNIT_W: 150, // px width per `width` unit
  COLOR: 0x1a0d05, // dark pit
  EDGE: 0x3a2412,
};

export const DEATH = {
  // Retry must be < 1s (BRIEF §2). Long enough for the death anim to read.
  RESTART_MS: 650,
};

export const LEVEL = {
  KEY: 'level',
  URL: 'levels/desert-code-in-d.json',
};

export const BG = {
  KEYS: ['bg1', 'bg2', 'bg3', 'bg4'], // the looping desert vista
  FINALE: 'bg5', // oasis/crystal scene — the ending backdrop
  SCROLL_FACTOR: 0.3, // slow parallax behind the action
  OUTRO_START: 165, // seconds — begin fading to the finale backdrop
};

export const AUDIO = {
  SONG_KEY: 'song',
  SONG_URL: 'audio/desert-code-in-d.mp3',
  VOLUME: 0.5,
};

export const INPUT = {
  // Global input-offset to compensate for touch latency (BRIEF §3/§4). Positive
  // = obstacles arrive later (more reaction time). Tune on your phone; ~+50–100ms
  // is typical. Adjust live in the console: game.scene.keys.GameScene.offsetMs = 60
  OFFSET_MS: 0,
};
