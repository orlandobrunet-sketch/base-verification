// Somente GET público, sem credenciais, redirecionamentos ou atalhos de cache.
// Uso a partir do checkout publicado: node scripts/check-public-release.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const committed = file => execFileSync('git', ['show', 'HEAD:' + file], { cwd: root, maxBuffer: 20_000_000 });
const digest = body => createHash('sha256').update(body).digest('hex');
const version = JSON.parse(committed('version.json')).version;
const app = committed('jogar/index.html').toString();
const sw = committed('sw.js').toString();
if (!/^\d+\.\d+$/.test(version) || !sw.includes("const CACHE = 'nefroquest-v" + version + "';") ||
    !app.includes("release: 'nefroquest@" + version + "'")) throw new Error('Versões locais incompatíveis');
const paths = new Set(['version.json', 'sw.js', 'index.html', 'jogar/index.html', 'offline.html', 'confirmar/index.html',
  'js/auth.js', 'js/game.js', 'js/dashboard.js', 'style.css', 'js/study-mode.js', 'data/question-revision-manifest.js']);
for (const hit of app.matchAll(/(?:src|href)="((?:js|styles|data)\/[a-zA-Z0-9_./-]+)\?(?:v|release)=([0-9.]+)"/g)) {
  if (hit[2] === version) paths.add(hit[1]);
}
const failed = [];
for (const file of paths) {
  const wanted = digest(committed(file));
  try {
    const response = await fetch('https://nefroquest.com/' + file.replace(/index\.html$/, ''), {
      method:'GET', redirect:'error', credentials:'omit', signal:AbortSignal.timeout(15_000)
    });
    if (response.status !== 200 || digest(Buffer.from(await response.arrayBuffer())) !== wanted) failed.push(file);
  } catch { failed.push(file); }
}
console.log(JSON.stringify({ at:new Date().toISOString(), version, checked:paths.size, failed }));
if (failed.length) process.exitCode = 1;
