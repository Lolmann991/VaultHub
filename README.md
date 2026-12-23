# VaultHub

Ein Repo für alle Mini-Projekte. Jeder Ordner in `projects/` wird automatisch zu einem Fach im Tresor:

- **Web-Projekte** (HTML oder Vite/React/TypeScript …) werden gebaut und laufen unter `/<ordnername>/`.
- **Programme** (Python, Node, C/C++, C#, PlatformIO) bekommen eine Seite mit Startskript für Linux und Windows.

## Einmalig einrichten

1. Unter **Settings → Pages → Source** „GitHub Actions“ wählen.
2. Für die Adresse `https://lolmann991.github.io/` das Repo in `lolmann991.github.io` umbenennen. Ohne Umbenennen läuft alles unter `/VaultHub/`. Die Pfade passen sich beim nächsten Push an.

Eigene Domain: eine Datei `public/CNAME` mit dem Domainnamen anlegen und die Domain unter Settings → Pages eintragen.

## Projekt hinzufügen

Ordner nach `projects/` legen, committen, auf `main` pushen. Oder:

```bash
npm run new -- mein-projekt
```

```bash
npm run import -- https://github.com/Lolmann991/altes-repo
```

Der Import kopiert den aktuellen Stand ohne Git-Historie. Danach kannst du das alte Repo archivieren. War dort GitHub Pages aktiv, vorher abschalten, sonst verdeckt die alte Seite die neue unter derselben Adresse.

Die mitgelieferten Beispiele (`hallo-html`, `ts-zaehler`, `py-wuerfel`, `node-uhr`) kannst du einfach löschen.

## Lokal ansehen

Braucht Node 22.12 oder neuer.

```bash
npm install
```

```bash
npm run build && npm run preview
```

`npm run dev` ist schneller, zeigt aber nur die Hauptseite: Die Projekte selbst laufen dort nicht.

## vault.json (optional)

Titel, Beschreibung, Tags, Datum und Änderungen werden aus Dateien und Git erkannt. Eine `vault.json` im Projektordner überschreibt das. Alle Felder sind freiwillig:

| Feld | Bedeutung |
| --- | --- |
| `title`, `description` | Text oder `{ "de": "…", "en": "…" }` |
| `tags` | Zusätzliche Tags, z. B. `["Spiel"]` |
| `status` | `done` (Standard), `wip`, `archived` |
| `pinned` | `true`: groß oben auf der Startseite (die ersten zwei) |
| `unlisted` | `true`: nicht in der Übersicht. Per Link trotzdem öffentlich |
| `icon` | Name von [phosphoricons.com](https://phosphoricons.com), z. B. `"robot"` |
| `version` | Sonst aus `package.json` |
| `links` | `[{ "label": "Doku", "url": "https://…" }]` |
| `type` | Erkennung überstimmen: `static`, `web`, `python`, `node`, `cmake`, `make`, `c`, `cpp`, `dotnet`, `platformio`, `other` |
| `build` | `{ "command": "npx vite build --base={base}", "output": "dist" }` |
| `run` | `{ "entry": "bot.py", "port": 5000, "binary": "app", "setup": ["…"], "command": "…" }`. `setup` und `command` gehen auch getrennt: `{ "linux": "…", "windows": "…" }` |

Eine eigene `run.sh` oder `run.ps1` im Projektordner ersetzt das erzeugte Startskript. Liegt eine `.env.example` im Projekt, fragt das erzeugte Skript die Werte beim ersten Start ab.

## Gut zu wissen

- GitHub Pages ist **öffentlich**, auch ungelistete Projekte, Quellcode-ZIPs und Startskripte. Keine Passwörter oder API-Keys committen.
- Web-Projekte brauchen relative Pfade (`style.css` statt `/style.css`). Bei Vite passiert das automatisch.
- Schlägt der Build eines Projekts fehl, geht der Rest trotzdem online. Der Fehler steht im Actions-Log.
- Alle Projekte teilen sich eine Domain und damit `localStorage`. Schlüssel am besten mit dem Projektnamen beginnen lassen.

Über-mich-Texte: `content/`. Name und Links: `src/config.ts`. Farben und Schriften: `src/styles/global.css`.
