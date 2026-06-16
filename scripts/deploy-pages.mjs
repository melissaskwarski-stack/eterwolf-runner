// Builds the production site (Vite) and publishes dist/ to the gh-pages branch,
// which GitHub Pages serves at https://melissaskwarski-stack.github.io/eterwolf-runner/
// Assets are served as normal, separately-loaded files (not a giant inline blob),
// so it loads fast and reliably on phones. Run: npm run deploy

import { execSync } from 'node:child_process';
import { rmSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sh = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });

console.log('› Building production site (vite)…');
sh('npm run build');

console.log('› Publishing dist/ to gh-pages…');
const dep = path.join(root, '.deploy');
rmSync(dep, { recursive: true, force: true });
mkdirSync(dep);
cpSync(path.join(root, 'dist'), dep, { recursive: true });
writeFileSync(path.join(dep, '.nojekyll'), ''); // serve files as-is

sh('git init -q', dep);
sh('git add -A', dep);
sh('git -c user.name="Melissa Skwarski" -c user.email="melissa.skwarski@gmail.com" commit -q -m "Deploy: Eterwolf Runner build"', dep);
sh('git push -f https://github.com/melissaskwarski-stack/eterwolf-runner.git HEAD:gh-pages', dep);

rmSync(dep, { recursive: true, force: true });
console.log('\n✓ Deployed → https://melissaskwarski-stack.github.io/eterwolf-runner/');
