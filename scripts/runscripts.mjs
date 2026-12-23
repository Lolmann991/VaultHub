// Erzeugt Startskripte (bash für Linux, PowerShell für Windows) für Programm-Projekte.
// Eigene Skripte im Projekt (run.sh / run.ps1) haben immer Vorrang.
import path from 'node:path';
import { exists, read, files } from './lib.mjs';

const ascii = s => s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[^\x20-\x7e]/g, '');
const sq = s => `'${String(s).replace(/'/g, `'\\''`)}'`;   // bash: einfache Anführungszeichen
const pq = s => `'${ascii(String(s)).replace(/'/g, "''")}'`; // PowerShell
const perOS = (v, os) => (v && typeof v === 'object' && !Array.isArray(v)) ? v[os] : v;
const lines = v => v == null ? [] : Array.isArray(v) ? v : [v];

// Beschreibung, wie ein Projekt eingerichtet und gestartet wird.
// Ergebnis: { linux: {need, setup, run}, windows: {...}, port } oder null.
export function runSpec(dir, slug, det, cfg) {
  const r = cfg.run ?? {};
  const all = files(dir);
  const L = { need: [], setup: [], run: null }, W = { need: [], setup: [], run: null };
  const pyEntry = () => r.entry ?? ['main.py', 'app.py', '__main__.py', 'run.py', 'bot.py', `${slug}.py`].find(f => all.includes(f)) ?? all.find(f => f.endsWith('.py'));

  switch (det.runtime) {
    case 'python': {
      L.need.push(['python3', 'Installieren: sudo apt install python3 python3-venv']);
      W.need.push(['py|python', 'Installieren: winget install Python.Python.3.12']);
      L.setup.push('[ -d .venv ] || python3 -m venv .venv || fail "venv fehlt. Installieren: sudo apt install python3-venv"');
      W.setup.push('if (-not (Test-Path .venv)) { & $py -m venv .venv }');
      if (exists(dir, 'requirements.txt')) { L.setup.push('.venv/bin/pip install -q -r requirements.txt'); W.setup.push('.venv\\Scripts\\pip.exe install -q -r requirements.txt'); }
      else if (exists(dir, 'pyproject.toml')) { L.setup.push('.venv/bin/pip install -q .'); W.setup.push('.venv\\Scripts\\pip.exe install -q .'); }
      const e = pyEntry();
      if (exists(dir, 'manage.py')) { L.run = '.venv/bin/python manage.py runserver'; W.run = '.venv\\Scripts\\python.exe manage.py runserver'; }
      else if (det.tags.includes('Streamlit')) { L.run = `.venv/bin/streamlit run ${e}`; W.run = `.venv\\Scripts\\streamlit.exe run ${e}`; }
      else if (e) { L.run = `.venv/bin/python ${e}`; W.run = `.venv\\Scripts\\python.exe ${e}`; }
      break;
    }
    case 'node': {
      const pkg = det.pkg ?? {};
      for (const T of [L, W]) T.need.push(['node', T === L ? 'Installieren: https://nodejs.org oder sudo apt install nodejs npm' : 'Installieren: winget install OpenJS.NodeJS.LTS'], ['npm', '']);
      const inst = exists(dir, 'package-lock.json') ? 'npm ci --no-audit --no-fund' : 'npm install --no-audit --no-fund';
      L.setup.push(inst); W.setup.push(inst);
      if (pkg.scripts?.build) { L.setup.push('npm run build'); W.setup.push('npm run build'); }
      const run = pkg.scripts?.start ? 'npm start' : `node ${pkg.main ?? 'index.js'}`;
      L.run = run; W.run = run;
      break;
    }
    case 'cmake': {
      const bin = r.binary ?? read(dir, 'CMakeLists.txt')?.match(/add_executable\s*\(\s*([\w.-]+)/)?.[1] ?? slug;
      L.need.push(['cmake', 'Installieren: sudo apt install cmake build-essential']);
      W.need.push(['cmake', 'Installieren: winget install Kitware.CMake (dazu Visual Studio Build Tools)']);
      const b = 'cmake -S . -B build -DCMAKE_BUILD_TYPE=Release'; const c = 'cmake --build build --config Release';
      L.setup.push(b, c); W.setup.push(b, c);
      L.run = `./build/${bin}`; W.run = `if (Test-Path .\\build\\Release\\${bin}.exe) { .\\build\\Release\\${bin}.exe } else { .\\build\\${bin}.exe }`;
      break;
    }
    case 'make': {
      const bin = r.binary ?? slug;
      L.need.push(['make', 'Installieren: sudo apt install build-essential']);
      W.need.push(['make', 'Installieren: MSYS2 (https://www.msys2.org) mit mingw-w64-make']);
      L.setup.push('make'); W.setup.push('make');
      L.run = `./${bin}`; W.run = `.\\${bin}.exe`;
      break;
    }
    case 'c': case 'cpp': {
      const cpp = det.runtime === 'cpp';
      const src = cpp ? '*.cpp' : '*.c';
      L.need.push([cpp ? 'c++' : 'cc', 'Installieren: sudo apt install build-essential']);
      W.need.push([cpp ? 'g++' : 'gcc', 'Installieren: MSYS2 (https://www.msys2.org) mit mingw-w64-gcc']);
      L.setup.push(cpp ? `c++ -O2 -std=c++17 -o app ${src}` : `cc -O2 -o app ${src} -lm`);
      W.setup.push(`${cpp ? 'g++ -O2 -std=c++17' : 'gcc -O2'} -o app.exe (Get-ChildItem ${src} | ForEach-Object { $_.Name })`);
      L.run = './app'; W.run = '.\\app.exe';
      break;
    }
    case 'dotnet': {
      const v = read(dir, all.find(f => f.endsWith('.csproj')) ?? '')?.match(/<TargetFramework>net(\d+)\./)?.[1] ?? '10';
      L.need.push(['dotnet', 'Installieren: https://dotnet.microsoft.com/download']);
      W.need.push(['dotnet', `Installieren: winget install Microsoft.DotNet.SDK.${v}`]);
      L.run = 'dotnet run'; W.run = 'dotnet run';
      break;
    }
    case 'platformio': {
      L.need.push(['python3', 'Installieren: sudo apt install python3 python3-venv']);
      W.need.push(['py|python', 'Installieren: winget install Python.Python.3.12']);
      L.setup.push('[ -d .venv ] || python3 -m venv .venv', '.venv/bin/pip install -q platformio');
      W.setup.push('if (-not (Test-Path .venv)) { & $py -m venv .venv }', '.venv\\Scripts\\pip.exe install -q platformio');
      L.run = '.venv/bin/pio run -t upload'; W.run = '.venv\\Scripts\\pio.exe run -t upload';
      break;
    }
    default: break;
  }

  // Eigene Angaben aus vault.json überschreiben die Automatik.
  if (r.setup) { L.setup = lines(perOS(r.setup, 'linux')); W.setup = lines(perOS(r.setup, 'windows')); }
  if (r.command) { L.run = perOS(r.command, 'linux') ?? L.run; W.run = perOS(r.command, 'windows') ?? W.run; }
  if (r.need) { L.need = lines(perOS(r.need, 'linux')).map(n => [n, '']); W.need = lines(perOS(r.need, 'windows')).map(n => [n, '']); }

  if (!L.run && !W.run) return null;
  return { linux: L.run ? L : null, windows: W.run ? W : null, port: det.port };
}

export function bashScript({ slug, title, page, archive, spec }) {
  const s = spec.linux;
  const needs = s.need.map(([c, h]) => `need ${c} ${sq(h)}`).join('\n');
  const open = spec.port ? `PORT_NR="$(sed -n 's/^PORT=\\([0-9][0-9]*\\).*/\\1/p' .env 2>/dev/null | head -n 1 || true)"; PORT_NR="\${PORT_NR:-${spec.port}}"
( sleep 3; command -v xdg-open >/dev/null 2>&1 && xdg-open "http://localhost:$PORT_NR" >/dev/null 2>&1 ) &
say "Läuft gleich auf http://localhost:$PORT_NR"` : '';
  return `#!/usr/bin/env bash
# VaultHub-Startskript: ${title}
# Projektseite: ${page}
#
#   bash run.sh            herunterladen bzw. aktualisieren, einrichten, starten
#   bash run.sh --remove   alles wieder löschen
#
# Alles landet in ~/vaulthub/${slug} (änderbar mit VAULTHUB_HOME).
# Abhängigkeiten werden nur dort installiert (venv, node_modules), nie global.
set -euo pipefail
SLUG=${sq(slug)}
ARCHIVE=${sq(archive)}
DIR="\${VAULTHUB_HOME:-$HOME/vaulthub}/$SLUG"
say()  { printf '\\033[36m>\\033[0m %s\\n' "$*"; }
fail() { printf '\\033[31mx\\033[0m %s\\n' "$*" >&2; exit 1; }
need() { command -v "$1" >/dev/null 2>&1 || fail "$1 fehlt. $2"; }

# In main(), damit bei "curl | bash" erst alles geladen ist, bevor etwas läuft.
main() {
if [ "\${1:-}" = "--remove" ]; then rm -rf "$DIR"; say "Entfernt: $DIR"; exit 0; fi
# Bei "curl | bash" hängt die Eingabe an der Pipe: zurück auf die Tastatur legen.
if [ ! -t 0 ] && { : </dev/tty; } 2>/dev/null; then exec </dev/tty; fi

need curl 'Installieren: sudo apt install curl'
need tar ''
${needs}

say "Lade ${title.replace(/"/g, '')} nach $DIR"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
curl -fsSL "$ARCHIVE" | tar -xz -C "$TMP"
mkdir -p "$DIR"; cp -a "$TMP/." "$DIR/"
cd "$DIR"

if [ -f .env.example ] && [ ! -f .env ]; then
  say "Erster Start: Einstellungen für .env (Enter übernimmt den Vorschlag)"
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in ''|'#'*) printf '%s\\n' "$line" >> .env; continue;; esac
    key="\${line%%=*}"; def="\${line#*=}"
    read -r -u 3 -p "  $key [$def]: " val || val=""
    printf '%s=%s\\n' "$key" "\${val:-$def}" >> .env
  done 3<&0 < .env.example
fi

say "Einrichten"
${s.setup.join('\n') || ':'}
${open}
say "Starte"
${s.run}
}
main "$@"; exit
`;
}

export function psScript({ slug, title, page, archive, spec }) {
  const s = spec.windows;
  const needs = s.need.map(([c, h]) => c === 'py|python'
    ? `$py = if (Get-Command py -ErrorAction SilentlyContinue) { 'py' } elseif (Get-Command python -ErrorAction SilentlyContinue) { 'python' } else { throw ${pq('Python fehlt. ' + h)} }`
    : `Need ${pq(c)} ${pq(h)}`).join('\n');
  const step = l => /^(if|\$)/.test(l) ? l : `${l}\nif ($LASTEXITCODE -ne 0) { throw 'Schritt fehlgeschlagen: ${ascii(l).replace(/'/g, "''")}' }`;
  const open = spec.port ? `$PortNr = '${spec.port}'
if (Test-Path .env) { $m = Select-String -Path .env -Pattern '^PORT=(\\d+)' | Select-Object -First 1; if ($m) { $PortNr = $m.Matches[0].Groups[1].Value } }
Start-Job { Start-Sleep 3; Start-Process "http://localhost:$using:PortNr" } | Out-Null
Say "Laeuft gleich auf http://localhost:$PortNr"` : '';
  return `# VaultHub-Startskript: ${ascii(title)}
# Projektseite: ${page}
#
#   irm <url>/run/${slug}.ps1 | iex                    herunterladen bzw. aktualisieren, einrichten, starten
#   $env:VAULT_REMOVE=1; irm <url>/run/${slug}.ps1 | iex   alles wieder loeschen
#
# Alles landet in ~\\vaulthub\\${slug} (aenderbar mit $env:VAULTHUB_HOME).
# Abhaengigkeiten werden nur dort installiert (venv, node_modules), nie global.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Slug = ${pq(slug)}
$Archive = ${pq(archive)}
$Root = if ($env:VAULTHUB_HOME) { $env:VAULTHUB_HOME } else { Join-Path $HOME 'vaulthub' }
$Dir = Join-Path $Root $Slug
function Say($m) { Write-Host "> $m" -ForegroundColor Cyan }
function Need($c, $h) { if (-not (Get-Command $c -ErrorAction SilentlyContinue)) { throw "$c fehlt. $h" } }

if ($env:VAULT_REMOVE) {
  Remove-Item -Recurse -Force $Dir -ErrorAction SilentlyContinue
  Remove-Item Env:VAULT_REMOVE
  Say "Entfernt: $Dir"
  return
}

${needs}

Say "Lade ${ascii(title).replace(/"/g, '')} nach $Dir"
$Tmp = Join-Path ([IO.Path]::GetTempPath()) ('vault-' + [guid]::NewGuid())
New-Item -ItemType Directory -Force $Tmp | Out-Null
$Zip = "$Tmp.zip"
Invoke-WebRequest -UseBasicParsing $Archive -OutFile $Zip
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory($Zip, $Tmp)
New-Item -ItemType Directory -Force $Dir | Out-Null
Copy-Item -Recurse -Force (Join-Path $Tmp '*') $Dir
Remove-Item -Recurse -Force $Tmp, $Zip
Set-Location $Dir

if ((Test-Path .env.example) -and -not (Test-Path .env)) {
  Say 'Erster Start: Einstellungen fuer .env (Enter uebernimmt den Vorschlag)'
  Get-Content .env.example | ForEach-Object {
    if ($_ -match '^\\s*(#|$)') { Add-Content .env $_ }
    else { $k, $d = $_ -split '=', 2; $v = Read-Host "  $k [$d]"; if (-not $v) { $v = $d }; Add-Content .env "$k=$v" }
  }
}

Say 'Einrichten'
${s.setup.map(step).join('\n')}
${open}
Say 'Starte'
${s.run}
`;
}
