// Build step: prepares web-ready assets for the game. Runs automatically before
// `dev` and `build` via npm predev/prebuild hooks.
//   1. Character GIFs        → PNG sprite sheets (Phaser can't read GIFs)
//   2. jump-run / jump-short → resized single-frame poses
//   3. Obstacle sprites      → trimmed, web-safe-named PNGs (the clean singles)
//   4. Backgrounds           → downscaled for fast mobile loads
//   5. Level JSON            → public/levels/
//   6. Song                  → public/audio/ (web-safe filename)

import sharp from 'sharp';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spritesOut = path.join(root, 'public', 'sprites');
const bgOut = path.join(root, 'public', 'bg');
const audioOut = path.join(root, 'public', 'audio');
const levelsOut = path.join(root, 'public', 'levels');

for (const dir of [spritesOut, bgOut, audioOut, levelsOut]) {
  await mkdir(dir, { recursive: true });
}

// ── 1. Character GIFs → sprite strips ────────────────────────────────────────
// running = run loop, jump-high = jump (velocity-driven), dead = death,
// victory-dance = win screen.
const GIFS = ['running', 'jump-high', 'dead', 'victory-dance'];
const manifest = {};

for (const name of GIFS) {
  const input = path.join(root, `${name}.gif`);
  const meta = await sharp(input, { animated: true }).metadata();
  const frameWidth = meta.width;
  const frameHeight = meta.pageHeight;
  const frameCount = meta.pages;

  const { data, info } = await sharp(input, { animated: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .png()
    .toFile(path.join(spritesOut, `${name}.png`));

  manifest[name] = { frameWidth, frameHeight, frameCount };
  console.log(`  gif  ${name}: ${frameCount} frames @ ${frameWidth}x${frameHeight}`);
}

// ── 3. Obstacle sprites — the clean single assets, trimmed + web-safe named ────
// Source files have spaces / unsafe names; map them to stable keys the game
// loads. `.trim()` removes the transparent canvas margin so scaling + hitboxes
// are tight and predictable.
const OBSTACLES = [
  { src: 'spike.png',         key: 'spike' },          // death — gold spike
  { src: '3 spikes.png',      key: 'spikes3' },        // death — wide triple
  { src: 'small cactus.png',  key: 'cactus-sm' },      // death — short cactus
  { src: 'tall-cactus.png',   key: 'cactus-tall' },    // death — tall cactus
  { src: 'cluster-spikes.png', key: 'spikes-cluster' }, // death — spike cluster
  { src: 'pink-spike.png',    key: 'pink-spike' },     // death — climax pit hazard
  { src: 'block.png',         key: 'block' },          // platform — 1 high
  { src: 'meduim platform.png', key: 'platmed' },      // platform — medium pillar (h2)
  { src: 'large platform.png', key: 'platlarge' },     // platform — large pillar (h3)
];

for (const { src, key } of OBSTACLES) {
  // Trim transparent margin, then cap to 220px — these render at ≤132px, so the
  // original 1000px+ PNGs just waste file size and (badly) mobile GPU memory.
  const img = sharp(path.join(root, src))
    .trim()
    .resize({ width: 220, height: 220, fit: 'inside', withoutEnlargement: true });
  const out = await img.png().toBuffer({ resolveWithObject: true });
  await writeFile(path.join(spritesOut, `${key}.png`), out.data);
  console.log(`  obs  ${key}: ${out.info.width}x${out.info.height} (trimmed + capped)`);
}

// ── 4. Backgrounds → downscaled, with a soft left-edge fade on the looping ─────
// vistas (1–4) so each dissolves into the next while scrolling (no hard seam).
// FADE_FRAC must match BG.FADE_FRAC in src/config.js.
const BG_FADE_FRAC = 0.1;
for (let i = 1; i <= 5; i++) {
  const base = await sharp(path.join(root, `background-${i}.png`))
    .resize({ height: 512 }) // game renders them at 450px tall anyway
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = base.info;
  let out = sharp(base.data);
  if (i <= 4) {
    const fade = BG_FADE_FRAC.toFixed(4);
    const mask = Buffer.from(
      `<svg width="${W}" height="${H}"><defs>` +
        `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">` +
        `<stop offset="0" stop-color="#fff" stop-opacity="0"/>` +
        `<stop offset="${fade}" stop-color="#fff" stop-opacity="1"/>` +
        `<stop offset="1" stop-color="#fff" stop-opacity="1"/>` +
        `</linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/></svg>`
    );
    out = out.composite([{ input: mask, blend: 'dest-in' }]);
  }
  await out.png({ quality: 90 }).toFile(path.join(bgOut, `background-${i}.png`));
  console.log(`  bg   background-${i}: 512h${i <= 4 ? ' + left-edge fade' : ''}`);
}

// ── 4b. Ground tile → platform-one-block, trimmed + sized to the ground band ───
// Tiles seamlessly in-game (single repeating block). Also used for the climax
// platform tops. Height in sync with WORLD.GROUND_HEIGHT in src/config.js.
await sharp(path.join(root, 'platform-one-block.png'))
  .trim()
  .resize({ height: 96 })
  .png()
  .toFile(path.join(spritesOut, 'platblock.png'));
console.log('  ground: platform-one-block → platblock (96h)');

// ── 5. Level JSON → served path /levels/ ──────────────────────────────────────
await copyFile(
  path.join(root, 'desert-code-in-d.json'),
  path.join(levelsOut, 'desert-code-in-d.json')
);
console.log('  level: desert-code-in-d.json copied');

// ── 6. Song → web-safe filename ───────────────────────────────────────────────
await copyFile(
  path.join(root, 'desert-code-in-d#.mp3'),
  path.join(audioOut, 'desert-code-in-d.mp3')
);
console.log('  audio: desert-code-in-d.mp3 copied');

await writeFile(path.join(spritesOut, 'sprites.json'), JSON.stringify(manifest, null, 2));
console.log('Asset build complete.');
