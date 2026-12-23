// Läuft nach "astro build": baut Web-Projekte, kopiert sie nach dist/<slug>/,
// legt Quell-Archive (dist/dl/) und Startskripte (dist/run/) ab.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawnSync } from 'node:child_process';
import { PROJECTS, DATA, ROOT } from './lib.mjs';

const DIST = path.join(ROOT, 'dist');
const { site, projects } = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const SKIP = ['node_modules', '.git', '.venv', 'venv', '__pycache__', '.env', '.DS_Store'];
const ci = !!process.env.GITHUB_ACTIONS;
const err = m => console.error(ci ? `::error::${m}` : `✗ ${m}`);
const has = c => spawnSync('sh', ['-c', `command -v ${c}`]).status === 0;
let failed = 0;

const copyDir = (from, to, skip = SKIP) => fs.cpSync(from, to, { recursive: true, filter: s => !skip.includes(path.basename(s)) });

// Gebaut wird in einer Kopie außerhalb des Repos, damit projects/ sauber bleibt.
function buildWeb(p, src, dir) {
  copyDir(src, dir, ['node_modules', '.git']);
  const base = `${site.base}${p.slug}/`;
  const env = { ...process.env, VAULT_BASE_PATH: base, PUBLIC_URL: base.replace(/\/$/, ''), BASE_URL: base, NODE_ENV: 'production' };
  const run = cmd => { console.log(`  $ ${cmd}`); execSync(cmd, { cwd: dir, env, stdio: 'inherit' }); };
  if (fs.existsSync(path.join(dir, 'package.json'))) run(fs.existsSync(path.join(dir, 'package-lock.json')) ? 'npm ci --no-audit --no-fund --include=dev' : 'npm install --no-audit --no-fund --include=dev');
  const b = p.build ?? {};
  if (b.command) run(b.command.replaceAll('{base}', base));
  else if (b.vite) run(`npm run build -- --base=${base}`);
  else run('npm run build');
  const out = b.output ?? ['dist', 'build', 'out', 'public'].find(d => fs.existsSync(path.join(dir, d, 'index.html')));
  if (!out || !fs.existsSync(path.join(dir, out))) throw new Error('Kein Build-Ordner gefunden. In vault.json "build": {"output": "..."} angeben.');
  return path.join(dir, out);
}

function placeholder(p, why) {
  const d = path.join(DIST, p.slug); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${p.slug}</title><body style="font:16px system-ui;padding:40px;background:#18181b;color:#f5f5f4"><h1>Build fehlgeschlagen</h1><p>${why.replace(/</g, '&lt;')}</p><p><a style="color:#3ee0ff" href="${site.base}fach/${p.slug}/">Zur Projektseite</a></p>`);
}

for (const p of projects) {
  const dir = path.join(PROJECTS, p.slug);
  console.log(`▸ ${p.slug} (${p.runtime})`);

  if (p.kind === 'web') {
    const target = path.join(DIST, p.slug);
    if (fs.existsSync(target)) { err(`${p.slug}: dist/${p.slug} existiert schon (Namenskonflikt mit der Hauptseite).`); failed++; continue; }
    try {
      if (p.runtime === 'node-build') {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-build-'));
        try { copyDir(buildWeb(p, dir, tmp), target, ['.DS_Store']); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
      } else copyDir(path.join(dir, p.root ?? '.'), target, [...SKIP, 'vault.json']);
    } catch (e) {
      err(`${p.slug}: ${e.message}`); failed++; placeholder(p, e.message);
    }
  }

  // Quell-Archive: für Startskripte (Programme) und als ZIP-Download (alle).
  const dl = path.join(DIST, 'dl'); fs.mkdirSync(dl, { recursive: true });
  const ex = [...SKIP, 'dist', 'build', 'out'].flatMap(x => ['--exclude', `./${x}`]);
  const t = spawnSync('tar', ['-czf', path.join(dl, `${p.slug}.tar.gz`), ...ex, '-C', dir, '.']);
  if (t.status) { err(`${p.slug}: tar fehlgeschlagen`); failed++; }
  if (has('zip')) {
    const z = spawnSync('zip', ['-qr', path.join(dl, `${p.slug}.zip`), '.', '-x', ...[...SKIP.flatMap(x => [`${x}/*`, `*/${x}/*`, x, `*/${x}`]), 'dist/*', 'build/*', 'out/*']], { cwd: dir });
    if (z.status) { err(`${p.slug}: zip fehlgeschlagen`); failed++; }
  } else console.warn('  zip nicht installiert, ZIP-Archiv übersprungen');

  if (p.scripts) {
    const r = path.join(DIST, 'run'); fs.mkdirSync(r, { recursive: true });
    if (p.scripts.sh) fs.writeFileSync(path.join(r, `${p.slug}.sh`), p.scripts.sh.text, { mode: 0o755 });
    if (p.scripts.ps1) fs.writeFileSync(path.join(r, `${p.slug}.ps1`), p.scripts.ps1.text);
  }
}

fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
console.log(failed ? `Fertig mit ${failed} Fehler(n).` : 'Fertig.');
if (failed && process.env.VAULT_STRICT) process.exit(1);
