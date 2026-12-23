// Gemeinsame Helfer für scan.mjs und assemble.mjs:
// Projekte finden, Typ erkennen, Metadaten sammeln.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const PROJECTS = path.join(ROOT, 'projects');
export const DATA = path.join(ROOT, 'src', 'data', 'projects.json');

// Pfade, die die Hauptseite selbst belegt. Projekte dürfen nicht so heißen.
export const RESERVED = new Set(['en', 'fach', 'ueber-mich', 'about', 'run', 'dl', '_astro', 'fonts', '404', 'favicon.svg', 'assets']);

// Gibt eine Fehlermeldung zurück, wenn ein Ordnername nicht als Adresse taugt, sonst null.
export function checkSlug(slug) {
  if (RESERVED.has(slug.toLowerCase())) return `"${slug}" ist ein reservierter Name (belegt von der Hauptseite). Bitte Ordner umbenennen.`;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(slug)) return `"${slug}": Ordnernamen bitte nur aus Buchstaben ohne Umlaute, Ziffern, Punkt, - und _ bilden (wird Teil der URL).`;
  return null;
}

// Basis-URL der Seite. In GitHub Actions setzt sie der Workflow.
export function siteInfo() {
  const base = normBase(process.env.VAULT_BASE ?? '/');
  const origin = (process.env.VAULT_ORIGIN ?? 'http://localhost:4321').replace(/\/$/, '');
  return { base, origin, url: origin + base };
}
export function normBase(b) {
  if (!b) return '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
}

const exists = (...p) => fs.existsSync(path.join(...p));
const read = (...p) => { try { return fs.readFileSync(path.join(...p), 'utf8'); } catch { return null; } };
const readJSON = (...p) => { const t = read(...p); if (!t) return null; try { return JSON.parse(t); } catch (e) { throw new Error(`Ungültiges JSON in ${path.join(...p)}: ${e.message}`); } };
const files = dir => { try { return fs.readdirSync(dir); } catch { return []; } };

export function listProjects() {
  return files(PROJECTS)
    .filter(n => !n.startsWith('.') && !n.startsWith('_') && fs.statSync(path.join(PROJECTS, n)).isDirectory())
    .sort();
}

// Pakete, an denen man eine baubare Web-App erkennt (TypeScript allein reicht nicht: kann auch ein CLI sein).
const WEB_BUILDERS = ['vite', 'webpack', 'parcel', 'react-scripts', '@angular/cli', 'astro', '@sveltejs/kit', '@vue/cli-service', '@11ty/eleventy', '@rsbuild/core'];
const NODE_SERVERS = ['express', 'fastify', 'koa', '@hapi/hapi', 'socket.io', 'ws', 'discord.js', 'telegraf', 'better-sqlite3', 'sqlite3', 'mysql2', 'pg', 'mongoose', 'prisma', '@prisma/client', 'nodemon', 'hono', '@nestjs/core'];
const PY_WEB = { flask: 5000, fastapi: 8000, django: 8000, streamlit: 8501, gradio: 7860, uvicorn: 8000, bottle: 8080 };

// Typ eines Projekts erkennen.
// kind: 'web' (wird gehostet) | 'program' (bekommt Startskript) | 'other' (nur Download)
export function detect(dir, cfg = {}) {
  const pkg = readJSON(dir, 'package.json');
  const all = files(dir);
  const deps = pkg ? { ...pkg.dependencies, ...pkg.devDependencies } : {};
  const has = n => n in deps;
  const tags = [];
  const t = (...x) => x.forEach(v => v && !tags.includes(v) && tags.push(v));

  if (has('typescript') || all.some(f => f.endsWith('.ts') || f === 'tsconfig.json')) t('TypeScript');
  if (has('react')) t('React');
  if (has('vue')) t('Vue');
  if (has('svelte')) t('Svelte');
  if (has('vite')) t('Vite');

  let kind = null, runtime = null, build = null, port = cfg.run?.port ?? null;

  if (cfg.type) {
    kind = cfg.type === 'static' || cfg.type === 'web' ? 'web' : cfg.type === 'other' ? 'other' : 'program';
    runtime = cfg.runtime ?? (cfg.type === 'static' ? 'static' : cfg.type === 'web' ? 'node-build' : cfg.type);
  }

  if (!kind && (exists(dir, 'platformio.ini'))) { kind = 'program'; runtime = 'platformio'; t('PlatformIO', 'Mikrocontroller'); }
  if (!kind && all.some(f => f.endsWith('.ino'))) { kind = 'program'; runtime = 'arduino'; t('Arduino', 'Mikrocontroller'); }

  if (!kind && pkg) {
    const server = NODE_SERVERS.some(has);
    const webish = WEB_BUILDERS.some(has) || exists(dir, 'index.html');
    if (pkg.scripts?.build && webish && !server) { kind = 'web'; runtime = 'node-build'; }
    else if (!pkg.scripts?.build && exists(dir, 'index.html') && !server) { kind = 'web'; runtime = 'static'; }
    else { kind = 'program'; runtime = 'node'; t('Node.js'); if (has('express')) t('Express'); if (has('discord.js')) t('Discord-Bot'); }
  }

  if (!kind && exists(dir, 'index.html')) { kind = 'web'; runtime = 'static'; t('HTML'); }

  if (!kind && (exists(dir, 'requirements.txt') || exists(dir, 'pyproject.toml') || all.some(f => f.endsWith('.py')))) {
    kind = 'program'; runtime = 'python'; t('Python');
    const req = ((read(dir, 'requirements.txt') ?? '') + '\n' + (read(dir, 'pyproject.toml') ?? '')).toLowerCase();
    for (const [lib, p] of Object.entries(PY_WEB)) if (new RegExp(`(^|[\\s"'])${lib}\\b`, 'm').test(req)) { t(lib[0].toUpperCase() + lib.slice(1)); port ??= p; }
    if (exists(dir, 'manage.py')) { t('Django'); port ??= 8000; }
    if (/sqlite|sqlalchemy|psycopg|mysql|pymongo/.test(req)) t('Datenbank');
  }

  if (!kind && exists(dir, 'CMakeLists.txt')) { kind = 'program'; runtime = 'cmake'; t('C/C++', 'CMake'); }
  if (!kind && exists(dir, 'Makefile')) { kind = 'program'; runtime = 'make'; t(all.some(f => f.endsWith('.cpp')) ? 'C++' : 'C'); }
  if (!kind && all.some(f => f.endsWith('.csproj'))) { kind = 'program'; runtime = 'dotnet'; t('C#', '.NET'); }
  if (!kind && all.some(f => f.endsWith('.cpp') || f.endsWith('.cc'))) { kind = 'program'; runtime = 'cpp'; t('C++'); }
  if (!kind && all.some(f => f.endsWith('.c'))) { kind = 'program'; runtime = 'c'; t('C'); }
  if (!kind) { kind = 'other'; runtime = 'none'; }

  if (kind === 'web') {
    if (runtime === 'node-build') {
      build = {
        command: cfg.build?.command ?? null,
        output: cfg.build?.output ?? null,
        vite: has('vite'),
      };
    }
    if (!tags.length && !cfg.tags?.length) t('HTML');
  }
  if (kind === 'web' && runtime === 'static' && all.some(f => f.endsWith('.js'))) t('JavaScript');
  return { kind, runtime, build, port, tags, pkg };
}

// Titel und Beschreibung aus den Dateien des Projekts ziehen.
export function meta(dir, slug, cfg, det) {
  const html = read(dir, 'index.html') ?? '';
  const readme = read(dir, 'README.md') ?? read(dir, 'readme.md') ?? '';
  const htmlTitle = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim();
  const htmlDesc = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1]?.trim();
  const mdTitle = readme.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const mdPara = readme.replace(/^#.*$/gm, '').split(/\n\s*\n/).map(s => s.trim()).find(s => s && !s.startsWith('![') && !s.startsWith('<') && !s.startsWith('```') && !s.startsWith('|') && !s.startsWith('-'));
  const pretty = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  const loc = v => (v && typeof v === 'object') ? v : (v ? { de: v, en: v } : null);
  const title = loc(cfg.title) ?? loc(htmlTitle || mdTitle || det.pkg?.displayName || pretty);
  const description = loc(cfg.description) ?? loc(det.pkg?.description || htmlDesc || mdPara?.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').slice(0, 220) || '');
  return { title, description, readme };
}

// Datum und Änderungen aus der Git-Historie des Projektordners.
export function gitHistory(dir) {
  try {
    const out = execFileSync('git', ['log', '--format=%h%x09%aI%x09%s', '--', '.'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const log = out ? out.split('\n').map(l => { const [hash, date, ...s] = l.split('\t'); return { hash, date, subject: s.join('\t') }; }) : [];
    return log;
  } catch { return []; }
}

export function fsDate(dir) {
  let latest = 0;
  const walk = d => files(d).forEach(n => {
    if (['node_modules', '.git', 'dist', '.venv', 'build'].includes(n)) return;
    const p = path.join(d, n), s = fs.statSync(p);
    if (s.isDirectory()) walk(p); else latest = Math.max(latest, s.mtimeMs);
  });
  walk(dir);
  return new Date(latest || Date.now()).toISOString();
}

export { exists, read, readJSON, files };
