// npm run import -- <repo-url oder lokaler Ordner> [name]
// Kopiert den aktuellen Stand nach projects/<name>/. Das alte Repo bleibt unangetastet.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PROJECTS, checkSlug, detect, readJSON } from './lib.mjs';

const [src, name] = process.argv.slice(2);
if (!src || src.startsWith('-')) { console.error('Aufruf: npm run import -- <repo-url oder ordner> [name]'); process.exit(1); }
const slug = name ?? path.basename(src.replace(/\/+$/, '')).replace(/\.git$/, '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
const bad = checkSlug(slug);
if (bad) { console.error(bad); process.exit(1); }
const dir = path.join(PROJECTS, slug);
if (fs.existsSync(dir)) { console.error(`projects/${slug} gibt es schon. Anderen Namen als zweites Argument angeben.`); process.exit(1); }

let droppedEnv = false;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
try {
  // Auch lokale Ordner werden geklont, wenn sie Git-Repos sind: so kommt nur Versioniertes mit.
  if (fs.existsSync(src) && !fs.existsSync(path.join(src, '.git'))) fs.cpSync(src, path.join(tmp, 'r'), { recursive: true });
  else execFileSync('git', ['clone', '--depth', '1', '--', fs.existsSync(src) ? `file://${path.resolve(src)}` : src, path.join(tmp, 'r')], { stdio: 'inherit' });
  droppedEnv = fs.existsSync(path.join(tmp, 'r', '.env'));
  const drop = ['.git', 'node_modules', '.venv', '__pycache__', '.env'];
  fs.cpSync(path.join(tmp, 'r'), dir, { recursive: true, filter: s => !drop.includes(path.basename(s)) });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

const d = detect(dir, readJSON(dir, 'vault.json') ?? {});
console.log(`\nImportiert: projects/${slug}  (${d.kind === 'web' ? 'wird gehostet' : d.kind === 'program' ? 'bekommt ein Startskript' : 'nur Download'}, erkannt als ${d.runtime})`);
if (droppedEnv) console.log('Hinweis: .env wurde nicht übernommen, weil alles hier öffentlich ist.');
console.log('Prüfen mit: npm run build && npm run preview');
