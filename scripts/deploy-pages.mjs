// Builds the self-contained game and publishes it to the gh-pages branch, which
// GitHub Pages serves at https://melissaskwarski-stack.github.io/eterwolf-runner/
// Run: npm run deploy

import { execSync } from 'node:child_process';
import { rmSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

console.log('› Building assets + standalone HTML…');
sh('node scripts/build-sprites.mjs');
sh('node scripts/build-standalone.mjs');

console.log('› Publishing to gh-pages…');
const dep = path.join(root, '.deploy');
rmSync(dep, { recursive: true, force: true });
mkdirSync(dep);
copyFileSync(path.join(root, 'eterwolf.html'), path.join(dep, 'index.html'));
writeFileSync(path.join(dep, '.nojekyll'), ''); // serve files as-is

sh('git init -q', dep);
sh('git add -A', dep);
sh('git -c user.name="Melissa Skwarski" -c user.email="melissa.skwarski@gmail.com" commit -q -m "Deploy: Eterwolf Runner playable build"', dep);
sh('git push -f https://github.com/melissaskwarski-stack/eterwolf-runner.git HEAD:gh-pages', dep);

rmSync(dep, { recursive: true, force: true });
console.log('\n✓ Deployed → https://melissaskwarski-stack.github.io/eterwolf-runner/');
