// npm run new -- mein-projekt   legt projects/mein-projekt/ mit Startdateien an.
import fs from 'node:fs';
import path from 'node:path';
import { PROJECTS, checkSlug } from './lib.mjs';

const slug = process.argv[2];
const bad = slug ? checkSlug(slug) : 'Aufruf: npm run new -- mein-projekt';
if (bad) { console.error(bad); process.exit(1); }
const dir = path.join(PROJECTS, slug);
if (fs.existsSync(dir)) { console.error(`projects/${slug} gibt es schon.`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>\n<html lang="de">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${slug}</title>\n<h1>${slug}</h1>\n</html>\n`);
fs.writeFileSync(path.join(dir, 'vault.json'), JSON.stringify({ description: '', status: 'wip' }, null, 2) + '\n');
console.log(`Angelegt: projects/${slug}`);
