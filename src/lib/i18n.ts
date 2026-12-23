export type Lang = 'de' | 'en';
export type L10n = { de: string; en: string };

export const t = {
  de: {
    projects: 'Projekte', about: 'Über mich', menu: 'Menü', close: 'Schließen',
    theme: 'Hell / Dunkel', language: 'English', langCode: 'EN',
    heroTitle: 'Alle Projekte. Ein Tresor.',
    heroText: 'Jedes Fach ist ein Projekt: Web-Apps laufen direkt hier, Programme starten mit einem Befehl.',
    searchPh: 'Fächer durchsuchen …', searchLabel: 'Projekte durchsuchen',
    stored: 'im Tresor', web: 'Web', webLong: 'Web-Apps', program: 'Programm', programs: 'Programme', other: 'Sonstiges',
    pinned: 'Angepinnt', recent: 'Zuletzt geändert', all: 'Alle Fächer',
    sortNew: 'Zuletzt geändert', sortAdded: 'Neu hinzugekommen', sortAz: 'A–Z',
    filterAll: 'Alle', none: 'Kein Fach passt zur Suche.', sort: 'Sortieren', filter: 'Filtern',
    status: { done: 'Fertig', wip: 'In Arbeit', archived: 'Archiviert' },
    example: 'Beispiel', fach: 'Fach',
    open: 'Öffnen', openTab: 'Neuer Tab', back: 'Alle Fächer', live: 'Live-Ansicht',
    run: 'Ausführen', runIntro: 'Lädt das Projekt nach ~/vaulthub, richtet alles lokal im Projektordner ein und startet es. Erneut ausführen holt die neueste Version.',
    oneliner: 'Ein Befehl', scriptFile: 'Skript herunterladen', remove: 'Befehl zum Entfernen kopieren', checksum: 'SHA-256', viewScript: 'Skript ansehen',
    envNote: 'Beim ersten Start fragt das Skript die Einstellungen aus .env.example ab.',
    ownScript: 'Eigenes Startskript des Projekts', copy: 'Kopieren', copied: 'Kopiert',
    download: 'Quellcode als ZIP', downloadTar: 'als tar.gz', source: 'Auf GitHub', readme: 'Beschreibung', changelog: 'Änderungen',
    version: 'Version', created: 'Hinzugefügt', updated: 'Geändert', type: 'Typ', tags: 'Tags',
    noRun: 'Für dieses Projekt gibt es kein automatisches Startskript. Lade den Quellcode herunter und folge der Beschreibung.',
    port: 'Läuft auf', notFound: 'Dieses Fach ist leer.', notFoundText: 'Unter dieser Adresse liegt nichts. Vielleicht wurde das Projekt umbenannt.',
    skip: 'Zum Inhalt springen', shortcut: 'Suche: / oder Strg+K',
    runtime: { static: 'Statische Seite', 'node-build': 'Web-App (gebaut)', python: 'Python', node: 'Node.js', cmake: 'C/C++ (CMake)', make: 'C/C++ (Make)', c: 'C', cpp: 'C++', dotnet: 'C# / .NET', platformio: 'PlatformIO', arduino: 'Arduino', none: 'Dateien' },
  },
  en: {
    projects: 'Projects', about: 'About', menu: 'Menu', close: 'Close',
    theme: 'Light / Dark', language: 'Deutsch', langCode: 'DE',
    heroTitle: 'Every project. One vault.',
    heroText: 'Each locker holds a project: web apps run right here, programs start with a single command.',
    searchPh: 'Search lockers …', searchLabel: 'Search projects',
    stored: 'in the vault', web: 'Web', webLong: 'Web apps', program: 'Program', programs: 'Programs', other: 'Other',
    pinned: 'Pinned', recent: 'Recently changed', all: 'All lockers',
    sortNew: 'Recently changed', sortAdded: 'Newly added', sortAz: 'A–Z',
    filterAll: 'All', none: 'No locker matches your search.', sort: 'Sort', filter: 'Filter',
    status: { done: 'Done', wip: 'In progress', archived: 'Archived' },
    example: 'Example', fach: 'Locker',
    open: 'Open', openTab: 'New tab', back: 'All lockers', live: 'Live view',
    run: 'Run', runIntro: 'Downloads the project to ~/vaulthub, sets everything up inside the project folder and starts it. Run it again to get the latest version.',
    oneliner: 'One command', scriptFile: 'Download script', remove: 'Copy uninstall command', checksum: 'SHA-256', viewScript: 'View script',
    envNote: 'On first start the script asks for the settings listed in .env.example.',
    ownScript: 'Project’s own start script', copy: 'Copy', copied: 'Copied',
    download: 'Source as ZIP', downloadTar: 'as tar.gz', source: 'On GitHub', readme: 'Description', changelog: 'Changes',
    version: 'Version', created: 'Added', updated: 'Changed', type: 'Type', tags: 'Tags',
    noRun: 'This project has no automatic start script. Download the source and follow the description.',
    port: 'Runs on', notFound: 'This locker is empty.', notFoundText: 'There is nothing at this address. Maybe the project was renamed.',
    skip: 'Skip to content', shortcut: 'Search: / or Ctrl+K',
    runtime: { static: 'Static page', 'node-build': 'Web app (built)', python: 'Python', node: 'Node.js', cmake: 'C/C++ (CMake)', make: 'C/C++ (Make)', c: 'C', cpp: 'C++', dotnet: 'C# / .NET', platformio: 'PlatformIO', arduino: 'Arduino', none: 'Files' },
  },
} as const;

const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';
export const url = (p = '') => base + p.replace(/^\//, '');
export const home = (lang: Lang) => url(lang === 'en' ? 'en/' : '');
export const aboutUrl = (lang: Lang) => url(lang === 'en' ? 'en/about/' : 'ueber-mich/');
export const fachUrl = (lang: Lang, slug: string) => url(`${lang === 'en' ? 'en/' : ''}fach/${slug}/`);
export const loc = (v: L10n | null | undefined, lang: Lang) => (v ? v[lang] || v.de || v.en : '');
export const date = (iso: string, lang: Lang) => new Date(iso).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/Berlin' });
export const pad = (n: number) => String(n).padStart(2, '0');
