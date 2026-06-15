// Builds eterwolf.html — a single self-contained file you can DOUBLE-CLICK to
// play (no server, no npm). It inlines Phaser, every asset (as base64 data
// URLs), and the game code. Run: node scripts/build-standalone.mjs
// (Run build-sprites.mjs first so public/ assets exist — `npm run build:html` does both.)

import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');

const phaser = await readFile(path.join(root, 'node_modules', 'phaser', 'dist', 'phaser.min.js'), 'utf8');

// Inline every asset the game loads, keyed by its runtime URL (public-relative).
const MIME = { '.png': 'image/png', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const WANT = { sprites: ['.png'], bg: ['.png'], audio: ['.mp3'], levels: ['.json'] };
const assets = {};
let bytes = 0;
for (const [sub, exts] of Object.entries(WANT)) {
  for (const file of await readdir(path.join(pub, sub))) {
    const ext = path.extname(file).toLowerCase();
    if (!exts.includes(ext)) continue;
    const buf = await readFile(path.join(pub, sub, file));
    bytes += buf.length;
    assets[`${sub}/${file}`] = `data:${MIME[ext]};base64,${buf.toString('base64')}`;
  }
}

// Inline the game source as classic script (strip ES import/export).
const strip = (s) => s.replace(/^[ \t]*import\s+[^\n]*\n/gm, '').replace(/^export\s+/gm, '');
const config = strip(await readFile(path.join(root, 'src', 'config.js'), 'utf8'));
const scene = strip(await readFile(path.join(root, 'src', 'scenes', 'GameScene.js'), 'utf8'));
const main = strip(await readFile(path.join(root, 'src', 'main.js'), 'utf8'));

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<meta name="theme-color" content="#2a1408" />
<title>Eterwolf Runner — Desert Code (In D)</title>
<style>
  html, body { margin: 0; height: 100%; background: #1a0d05; overflow: hidden; touch-action: none; overscroll-behavior: none; }
  #game { position: fixed; inset: 0; }
  #game canvas { display: block; }
</style>
</head>
<body>
<div id="game"></div>
<script>${phaser}</script>
<script>
(function () {
  "use strict";
  var ASSETS = ${JSON.stringify(assets)};
  // Route the game's asset URLs to the inlined data URLs.
  ['image', 'spritesheet', 'audio', 'json'].forEach(function (m) {
    var orig = Phaser.Loader.LoaderPlugin.prototype[m];
    Phaser.Loader.LoaderPlugin.prototype[m] = function (key, url) {
      var a = Array.prototype.slice.call(arguments);
      if (typeof url === 'string' && ASSETS[url]) a[1] = ASSETS[url];
      return orig.apply(this, a);
    };
  });
${config}
${scene}
${main}
})();
</script>
</body>
</html>
`;

await writeFile(path.join(root, 'eterwolf.html'), html);
const mb = (s) => (s / 1024 / 1024).toFixed(1) + ' MB';
console.log(`eterwolf.html written — ${Object.keys(assets).length} assets, ${mb(bytes)} of media, ${mb(html.length)} total.`);
console.log('Double-click eterwolf.html to play (no server needed).');
