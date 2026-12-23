// npm run import -- <repo-url oder ordner> [name] [--branch <branch>]
// Kopiert den aktuellen Stand nach projects/<name>/. Das alte Repo bleibt unangetastet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { PROJECTS, checkSlug, detect, readJSON } from './lib.mjs';

const die = m => { console.error(m); process.exit(1); };
const { values, positionals: [src, name] } = parseArgs({ allowPositionals: true, options: { branch: { type: 'string', short: 'b' } } });
if (!src) die('Aufruf: npm run import -- <repo-url oder ordner> [name] [--branch <branch>]');
// Name wie das alte Repo (auch Großbuchstaben), damit die Adresse gleich bleibt.
const slug = name ?? path.basename(src.replace(/\/+$/, '')).replace(/\.git$/, '').replace(/[^A-Za-z0-9._-]+/g, '-');
const bad = checkSlug(slug);
if (bad) die(bad);
const dir = path.join(PROJECTS, slug);
if (fs.existsSync(dir)) die(`projects/${slug} gibt es schon. Anderen Namen als zweites Argument angeben.`);

const local = fs.existsSync(src), isGit = !local || fs.existsSync(path.join(src, '.git'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-')), from = path.join(tmp, 'r');
const extra = {};
let droppedEnv = false;
try {
  if (isGit) {
    // Auch lokale Repos werden geklont: so kommt nur Versioniertes mit.
    const opt = values.branch ? ['--branch', values.branch] : [];
    execFileSync('git', ['clone', '-q', '--single-branch', '--filter=blob:none', ...opt, '--', local ? `file://${path.resolve(src)}` : src, from], { stdio: 'inherit' });
    const dates = execFileSync('git', ['log', '--format=%aI'], { cwd: from, encoding: 'utf8' }).trim().split('\n').sort((a, b) => new Date(a) - new Date(b));
    extra.created = dates[0]; extra.updated = dates.at(-1);
    if (/^https:\/\/github\.com\//.test(src)) extra.links = [{ label: 'Altes Repo', url: src.replace(/\.git$/, '') }];
  } else fs.cpSync(src, from, { recursive: true });
  droppedEnv = fs.existsSync(path.join(from, '.env'));
  // .github: Workflows laufen nur im Hauptordner eines Repos, hier wären sie wirkungslos.
  const drop = ['.git', '.github', 'node_modules', '.venv', '__pycache__', '.env', '.DS_Store'];
  fs.cpSync(from, dir, { recursive: true, filter: s => !drop.includes(path.basename(s)) });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const cfg = { ...extra, ...(readJSON(dir, 'vault.json') ?? {}) };
fs.writeFileSync(path.join(dir, 'vault.json'), JSON.stringify(cfg, null, 2) + '\n');
const d = detect(dir, cfg);
console.log(`Importiert: projects/${slug}  (${d.kind === 'web' ? 'wird gehostet' : d.kind === 'program' ? 'bekommt ein Startskript' : 'nur Download'}, erkannt als ${d.runtime})`);
if (droppedEnv) console.log('Hinweis: .env wurde nicht übernommen, weil alles hier öffentlich ist.');
