// Liest alle Ordner in projects/, erkennt ihren Typ und schreibt src/data/projects.json.
// Die Astro-Seiten lesen nur diese Datei. assemble.mjs nutzt sie nach dem Build.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { marked } from 'marked';
import { PROJECTS, DATA, ROOT, checkSlug, siteInfo, listProjects, detect, meta, gitHistory, fsDate, readJSON, read, exists } from './lib.mjs';
import { runSpec, bashScript, psScript } from './runscripts.mjs';

const site = siteInfo();
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const ICONS = { static: 'browser', 'node-build': 'app-window', python: 'terminal-window', node: 'hard-drives', cmake: 'brackets-curly', make: 'brackets-curly', c: 'brackets-curly', cpp: 'brackets-curly', dotnet: 'code', platformio: 'cpu', arduino: 'circuitry', none: 'package' };
const STATUS = ['done', 'wip', 'archived'];

function repoUrl() {
  if (process.env.GITHUB_REPOSITORY) return `https://github.com/${process.env.GITHUB_REPOSITORY}`;
  try {
    const u = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: ROOT, encoding: 'utf8' }).trim();
    const m = u.replace(/\.git$/, '').match(/([^/:]+)\/([^/]+)$/);
    if (m) return `https://github.com/${m[1]}/${m[2]}`;
  } catch {}
  return null;
}
function branch() {
  if (process.env.GITHUB_REF_NAME) return process.env.GITHUB_REF_NAME;
  try { return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return 'main'; }
}

const repo = repoUrl(), ref = branch();

// Relative Links und Bilder in READMEs zeigen auf die Dateien bei GitHub.
function md(text, slug) {
  const html = marked.parse(text);
  if (!repo) return html;
  const at = (kind, p) => new URL(p, `${repo}/${kind}/${ref}/projects/${slug}/`).href;
  return html
    .replace(/(<a[^>]*\shref=")(?![a-z][a-z0-9+.-]*:|#|\/)([^"]+)/gi, (_, a, p) => a + at('blob', p))
    .replace(/(<img[^>]*\ssrc=")(?![a-z][a-z0-9+.-]*:|\/)([^"]+)/gi, (_, a, p) => a + at('raw', p));
}
const problems = [];
const list = [];

for (const slug of listProjects()) {
  const dir = path.join(PROJECTS, slug);
  const bad = checkSlug(slug);
  if (bad) { problems.push(bad); continue; }

  const twin = list.find(p => p.slug.toLowerCase() === slug.toLowerCase());
  if (twin) { problems.push(`"${slug}" und "${twin.slug}" unterscheiden sich nur in Groß-/Kleinschreibung.`); continue; }

  const cfg = readJSON(dir, 'vault.json') ?? {};
  const det = detect(dir, cfg);
  const m = meta(dir, slug, cfg, det);
  const log = gitHistory(dir);
  const created = cfg.created ?? log.at(-1)?.date ?? fsDate(dir);
  // Direkt nach einem Import kennt Git nur den Import selbst, dann gilt das Datum aus dem alten Repo.
  const updated = (log.length <= 1 && cfg.updated) || log[0]?.date || fsDate(dir);
  const status = STATUS.includes(cfg.status) ? cfg.status : 'done';
  const tags = [...new Set([...(cfg.tags ?? []), ...det.tags])];

  const page = `${site.url}fach/${slug}/`;
  const p = {
    slug,
    kind: det.kind,
    runtime: det.runtime,
    title: m.title,
    description: m.description,
    tags,
    status,
    pinned: !!cfg.pinned,
    unlisted: !!cfg.unlisted,
    example: !!cfg.example,
    icon: cfg.icon ?? (det.runtime === 'python' && det.port ? 'globe' : ICONS[det.runtime] ?? 'package'),
    version: cfg.version ?? det.pkg?.version ?? null,
    created, updated,
    changelog: log.slice(0, 40),
    readmeHtml: m.readme ? md(m.readme.replace(/^\s*#\s+.+\n/, ''), slug) : null,
    changelogHtml: exists(dir, 'CHANGELOG.md') ? md(read(dir, 'CHANGELOG.md'), slug) : null,
    build: det.build,
    root: cfg.root ?? null,
    spa: !!cfg.spa,
    port: det.port,
    source: repo ? `${repo}/tree/${ref}/projects/${slug}` : null,
    links: cfg.links ?? [],
    scripts: null,
  };

  if (det.kind === 'program') {
    const own = { sh: read(dir, 'run.sh'), ps1: read(dir, 'run.ps1') };
    const spec = runSpec(dir, slug, det, cfg);
    const title = m.title.de;
    const args = { slug, title, page, spec };
    const sh = own.sh ?? (spec?.linux ? bashScript({ ...args, archive: `${site.url}dl/${slug}.tar.gz` }) : null);
    const ps1 = own.ps1 ?? (spec?.windows ? psScript({ ...args, archive: `${site.url}dl/${slug}.zip` }) : null);
    if (sh || ps1) p.scripts = {
      own: { sh: !!own.sh, ps1: !!own.ps1 },
      sh: sh && { text: sh, sha256: sha(sh) },
      ps1: ps1 && { text: ps1, sha256: sha(ps1) },
      hasEnv: exists(dir, '.env.example'),
    };
  }
  list.push(p);
}

// Fach-Nummern: in der Reihenfolge, in der Projekte dazugekommen sind.
[...list].sort((a, b) => a.created.localeCompare(b.created) || a.slug.localeCompare(b.slug)).forEach((p, i) => { p.number = i + 1; });

fs.mkdirSync(path.dirname(DATA), { recursive: true });
fs.writeFileSync(DATA, JSON.stringify({ generated: new Date().toISOString(), site, repo, projects: list }, null, 2));

for (const pr of problems) console.warn('⚠ ' + pr);
console.log(`VaultHub: ${list.length} Projekte erkannt (${list.filter(p => p.kind === 'web').length} Web, ${list.filter(p => p.kind === 'program').length} Programme)`);
for (const p of list) console.log(`  ${String(p.number).padStart(2, '0')}  ${p.slug.padEnd(24)} ${p.kind.padEnd(8)} ${p.runtime}`);
if (problems.length && process.env.CI) process.exit(1);
