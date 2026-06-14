# ETERWOLF RUNNER — Asset Spec & Pixel Lab Prompts

Everything Mel produces, with exact sizes. All character/obstacle art = transparent PNG, pixel art. Backgrounds can be pixel art or painted — just keep one style across a world.

---

## 1. CHARACTER SPRITE SHEET (Eterwolf — humanoid)

**Canvas per frame: 96 × 96 px.** Character stands ~80 px tall inside it, feet on a consistent baseline ~8 px from the bottom edge, horizontally centered. (96 px design size renders crisp at the ~120–180 px display height phones need; Phaser scales it with `pixelArt: true` so it stays sharp, never blurry.)

**Sheet layout — one horizontal strip, every skin uses the EXACT same order:**

| Frames | Animation | Notes |
|---|---|---|
| 1–8 | Run cycle | 8 frames, loops at ~12 fps. Contact–down–pass–up rhythm ×2. Lead with silhouette: hair/jacket movement sells it. |
| 9 | Jump (rising) | Knees up, arms back, determined |
| 10 | Jump (falling) | Legs extending, bracing to land |
| 11–13 | Death | Quick 3-frame "shatter/knockback" — OR skip and use a particle burst (zero art) |
| 14–15 | Idle | 2-frame breathing loop for title screen & world map |

**Full sheet: 1440 × 96 px** (15 frames × 96). Name: `eterwolf-base.png`. Skins: `eterwolf-<world>.png`, identical layout — the code swaps one file and everything works.

**Readability test before animating all 15:** export frame 1, set it as ~90 px tall on your actual phone screen. If you can't instantly tell it's Eterwolf (hair? jacket? colors?), simplify the design and re-test. Detail that vanishes at 90 px is wasted work × 15 frames × every skin.

### Pixel Lab prompts — base character

Feed your real Eterwolf reference image alongside these. Replace bracketed bits with his actual features.

> **Base/model sheet:** "Pixel art game character, side view facing right, full body, humanoid male, [hair description], [signature jacket/outfit description], [color palette], 80 pixels tall, clean black outline, strong readable silhouette, transparent background, modern indie pixel art style, no anti-aliasing"

> **Run cycle:** "Same character, 8-frame side-scrolling run cycle animation, side view facing right, consistent proportions and palette across frames, feet on same baseline, dynamic hair and jacket movement, sprite sheet horizontal strip, transparent background"

> **Jump frames:** "Same character, two jump poses side view facing right: frame 1 rising with knees tucked and arms swept back, frame 2 falling with legs extended downward bracing to land, transparent background"

> **Idle:** "Same character, 2-frame idle breathing animation, side view, subtle chest rise and hair sway, transparent background"

### Skin prompts (same template per world)

> "Same character and pose sheet, alternate skin: [world theme] outfit — e.g. 'hooded forest ranger cloak in sage and moss tones' / 'neon cyberpunk jacket with glowing cyan trim' / 'golden royal variant, gleaming gold and cream' — identical frame layout, proportions and baseline, transparent background"

Suggested V1 skin list: Base, one per world (Forest, City, etc.), Golden Eterwolf (subscriber exclusive).

---

## 2. WORLD BACKGROUNDS (per song)

3 parallax layers per world, each a **seamless horizontal loop** (left edge must tile into right edge):

| Layer | Size | Content |
|---|---|---|
| Far | 2048 × 1152 px | Sky, sun/moon, distant mountains/skyline. Lowest detail. |
| Mid | 2048 × 1152 px, transparent PNG | Trees / buildings / pillars silhouettes |
| Near | 2048 × 1152 px, transparent PNG | Foreground silhouettes, fog wisps, close foliage — sparse, mostly empty |

**Ground tile: 256 × 256 px**, seamless horizontally, themed per world.

Image-gen prompt skeleton (Claude fills the theme per song in each Level Spec):
> "Side-scrolling game background, [world theme], [palette], horizontal seamless tiling composition, [pixel art / painted] style, no characters, wide landscape, atmospheric depth"

Tip: generate wider than needed and crop; check the seam by placing two copies side-by-side before exporting.

---

## 3. OBSTACLES & PROPS (per world, tiny set)

| Asset | Size | Notes |
|---|---|---|
| Spike | 64 × 64 px | Themed per world: thorn / antenna / icicle / candelabra etc. |
| Block (platform) | 128 × 64 px | Top surface must read clearly as "stand here" |
| Collectible note | 48 × 48 px | Glowing music note, 2-frame shimmer, same across worlds |

Prompt: "Pixel art game obstacle, [theme] spike hazard, 64x64, clean silhouette, reads as dangerous at small size, transparent background, matches [palette]"

---

## 4. UI & PWA ASSETS

| Asset | Size |
|---|---|
| Game logo (title screen) | ~1024 × 400 px, transparent |
| World map card art (per world) | 800 × 1000 px |
| App icon (PWA/Android) | 512 × 512 px + 192 × 192 px |
| PWA splash/social share image | 1200 × 630 px |

---

## 5. AUDIO DELIVERY SPEC (the songs themselves)

- Format: **MP3, 128–192 kbps** (small files = fast level loads on mobile data; full quality lives on streaming platforms, the game funnels people there)
- Trim silence from the start of the file — dead air at 0:00 makes charting and the 2-second grace period messy
- Filename = the song slug used everywhere: `midnight-howl.mp3` → `midnight-howl.json` → world id
