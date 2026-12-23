// Spielkonstanten, Karrierestufen, Upgrades und Auftragsvorlagen.
// Reine Daten: hier lässt sich das Balancing anpassen, ohne die Logik anzufassen.

export const SAVE_KEY = 'konzern.save.v1';
export const SAVE_VERSION = 1;

export const MONTH_SECONDS = 60;              // 1 Spielmonat = 60 s Echtzeit
export const OFFLINE_SECONDS_PER_MONTH = 300; // offline: 1 Spielmonat je 5 Minuten
export const OFFLINE_MAX_MONTHS = 12;         // höchstens 12 Monate werden nachgerechnet
export const BASE_PASSIVE = 3;                // Leistungspunkte pro Sekunde ohne Upgrades
export const TASK_BASE_VALUE = 35;            // Punkte pro abgetipptem Auftrag
export const SHARE_DISCOUNT = 0.15;           // Mitarbeiterrabatt auf KB-Aktien
export const SHARES_OUTSTANDING = 4_800_000;  // Grundkapital der KB AG in Stück
export const DIVIDEND_PER_SHARE = 3.2;        // DM, ausgezahlt im Dezember (bis zum Vorstand)
export const PRIVATE_LOAN_RATE = 0.05;        // Zinsen im Jahr für ein Privatdarlehen an KB
export const PRIVATE_LOAN_STEPS = [1000, 10000, 100000]; // in der Anzeigewährung

export const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli',
  'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTH_SHORT = ['JAN', 'FEB', 'MÄR', 'APR', 'MAI', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEZ'];
export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const DIFFICULTIES = {
  leicht: {
    id: 'leicht', label: 'Leicht', target: 0.75, warningsLimit: Infinity, warnDecay: 2, offline: 1,
    text: 'Kein Game Over. Ein schlechter Monat kostet 10 % Grundgehalt.',
  },
  normal: {
    id: 'normal', label: 'Normal', target: 1, warningsLimit: 3, warnDecay: 4, offline: 1,
    text: 'Die dritte Abmahnung ist die Kündigung. Vier gute Monate in Folge tilgen eine.',
  },
  hardcore: {
    id: 'hardcore', label: 'Hardcore', target: 1.25, warningsLimit: 2, warnDecay: Infinity, offline: 0.5,
    text: 'Höheres Monatsziel, Abmahnungen verfallen nie, die zweite ist die Kündigung. Halber Offline-Fortschritt.',
  },
};

// Karrierestufen der Story. Nur die ersten beiden sind im Prototyp spielbar.
export const STAGES = [
  { title: 'Junior-Sachbearbeiter', dept: 'Rechenzentrum', salary: 2400, target: 500, living: 1200, year: 1978 },
  { title: 'Sachbearbeiter', dept: 'Rechenzentrum', salary: 3100, target: 800, living: 1450, year: 1980 },
  { title: 'Teamleiter', dept: 'Gruppe Heimcomputer', salary: 4500, target: 2100, living: 1900, year: 1983 },
  { title: 'Abteilungsleiter', dept: 'PC-Sparte', salary: 7000, target: 3600, living: 2600, year: 1987 },
  { title: 'Bereichsleiter', dept: 'Geschäftsbereich Netz', salary: 11000, target: 4000, living: 3400, year: 1993 },
  { title: 'Vorstand', dept: 'Ressort Finanzen', salary: 18000, target: 4500, living: 5200, year: 1999 },
  { title: 'CEO', dept: 'Konzernleitung', salary: 36000, target: 5000, living: 8000, year: 2001 },
];
export const PLAYABLE_STAGES = 7;

// Kapitel-Karten: erscheinen beim Erreichen einer Stufe (intro) und bei der nächsten Beförderung (outro).
export const CHAPTERS = [
  { no: 1, title: 'Der erste Tag', stage: 0 },
  { no: 2, title: 'Lochkarten und Ehrgeiz', stage: 1,
    intro: 'Du bist jetzt Sachbearbeiter und hast einen Platz am Fenster. Neu ist das Programm PROJ: Dort übernimmst du eigene Projekte. Aber Vorsicht, jede Stunde im Projekt fehlt deinem Monatsziel.' },
  { no: 3, title: 'Das erste Team', stage: 2,
    intro: 'Du leitest jetzt die Gruppe Heimcomputer. Neu sind die Programme PERS und PROD: Stelle Leute ein, halte die Moral hoch und bring den ersten Heimcomputer von KB auf den Markt. Ab jetzt zählt die Leistung des ganzen Teams.' },
  { no: 4, title: 'Abteilung PC', stage: 3, jumpYear: 1987,
    intro: 'Vier Jahre später, Januar 1987. Du leitest die neue PC-Sparte und hast ein eigenes Büro mit Tür. Neu sind die Programme F&E (Forschung) und ABT (Abteilungsergebnis). Im Programm PROD führst du jetzt mehrere Produktlinien. Dein Erfolg wird am Ergebnis der Abteilung gemessen.' },
  { no: 5, title: 'Die Netz-Wette', stage: 4, jumpYear: 1993,
    intro: 'Sechs Jahre später, Januar 1993. Du leitest den Geschäftsbereich Netz, mit größerem Büro und Sitzecke. Neu ist das Programm NETZ: Baue den Onlinedienst KB-Net auf, Stadt für Stadt. Aber im Vorstand hat das Netz nicht nur Freunde.' },
  { no: 6, title: 'Im Vorstand', stage: 5, jumpYear: 1999,
    intro: 'Herbst 1999. Du sitzt im Vorstand und verantwortest die Finanzen. An der Börse ist alles möglich, jede Firma mit „.de“ im Namen ist Millionen wert. Neu ist das Programm FIN. Aber Kessler sagt: Was so schnell steigt, fällt auch so schnell.' },
  { no: 7, title: 'Die Übernahme', stage: 6, jumpYear: 2008,
    intro: 'Januar 2008. Du führst KB seit sechs Jahren als Vorstandsvorsitzender, Kessler sitzt dem Aufsichtsrat vor. Die Zeiten scheinen ruhig. Aber in Frankfurt plant jemand seine Rückkehr.' },
];

// ---------------------------------------------------------------- Team (ab Kapitel 3)
export const TEAM_MAX_BY_STAGE = [0, 0, 5, 8, 10, 12, 15]; // Kernteam mit Namen
export const TEAM_MAX = 5;
export const TEAM_BUDGET = 14000;          // Personalbudget der Gruppe in DM pro Monat
export const DEPT_TEAM_BUDGET = 30000;     // Personalbudget der Abteilung ab Kapitel 4
export const TEAM_RATE_PER_SKILL = 1.6;    // Leistung/s je Fähigkeitspunkt bei Moral 50
export const DINNER_COST = 45;             // DM pro Person, privat bezahlt
export const BUDGET_PROFIT_SHARE = 0.35;   // ab Kapitel 4: Personalbudget wächst mit 35 % des Rohertrags (Ø 3 Monate)
export const TRAINING_COST = 2500;         // DM je Fähigkeitsstufe, Weiterbildung im Kernteam
export const CRUNCH_MULT = 1.4;            // Sonderschichten: +40 % Projektleistung

// Manager: automatisieren Aufgaben, haben keine Moral, kosten aber mehr als normale Leute.
// salary = DM pro Monat (Stand 1987, steigt wie alle Gehälter 2,5 % im Jahr), zählt zu den Personalkosten.
export const MANAGERS = {
  forschung:   { name: 'Forschungsleitung', person: 'Dr. Ingrid Lenz', salary: 9000, minStage: 3,
    desc: 'Wählt sofort die nächste Technologie, sobald eine fertig ist. Den Schwerpunkt legst du fest.' },
  produkt:     { name: 'Produktmanagement', person: 'Ralf Becker', salary: 10000, minStage: 3,
    desc: 'Entwickelt einen Nachfolger, sobald ein neues Modell mehr Gewinn bringen würde als das alte, und bringt fertige Modelle zum besten Preis in den Handel.' },
  projekt:     { name: 'Projektleitung', person: 'Jens Albrecht', salary: 8000, minStage: 3,
    desc: 'Startet sofort das nächste Projekt, sobald eins fertig ist. Welche Projekte zuerst drankommen, legst du fest.' },
  personal:    { name: 'Personalleitung', person: 'Sabine Roth', salary: 7000, minStage: 3,
    desc: 'Lobt jeden Monat das ganze Kernteam und kümmert sich auf Wunsch um Gehälter, Weiterbildung und freie Stellen.' },
  finanz:      { name: 'Vermögensverwaltung', person: 'Dr. Helena Wolf', salary: 25000, minStage: 5,
    desc: 'Verwaltet ein eigenes Kapital: legt es in Anleihen, Immobilien und Fonds an, kauft Unternehmenserweiterungen, nimmt Kredite bis zu deinem Limit auf, solange die Rendite die Zinsen übersteigt, und tilgt teure Kredite.' },
  beteiligung: { name: 'Beteiligungsmanagement', person: 'Dr. Felix Hahn', salary: 30000, minStage: 5,
    desc: 'Bekommt jeden Monat ein festes Budget aus der Konzernkasse. Was nicht ausgegeben wird, bleibt im Topf, so kann er auf teure Firmen sparen.' },
};
export const MGR_BUDGETS = [5e6, 10e6, 25e6, 50e6, 100e6]; // Monatsbudget Beteiligungen in der Anzeigewährung
export const MGR_BETTER = 0.15;
// Anlagestrategien der Vermögensverwaltung: Zielanteile und erwartete Rendite im Jahr (ohne Vermächtnis-Bonus)
export const FIN_STRATEGIES = {
  sicher:     { name: 'Sicher', w: { anleihen: 0.7, immo: 0.3, fonds: 0 } },
  ausgewogen: { name: 'Ausgewogen', w: { anleihen: 0.4, immo: 0.3, fonds: 0.3 } },
  offensiv:   { name: 'Offensiv', w: { anleihen: 0.1, immo: 0.2, fonds: 0.7 } },
  auto:       { name: 'Nach Börsenlage', w: null },
  nur_anleihen: { name: 'Nur Anleihen', w: { anleihen: 1, immo: 0, fonds: 0 } },
  nur_immo:   { name: 'Nur Immobilien', w: { anleihen: 0, immo: 1, fonds: 0 } },
  nur_fonds:  { name: 'Nur Aktienfonds', w: { anleihen: 0, immo: 0, fonds: 1 } },
};
export const FIN_EXPECTED = { anleihen: 0.04, immo: 0.07, fonds: 0.07 };   // Nachfolger erst, wenn er mindestens 15 % mehr Gewinn nach Werbung verspricht

// Belegschaft ab Kapitel 4: viele Leute in Bereichen, eingestellt in Schritten.
// salary = DM pro Kopf und Monat (Stand 1987, steigt 2,5 % im Jahr). Wirkung mit abnehmendem Zusatznutzen.
export const STAFF = {
  entw:     { name: 'Entwicklung', salary: 3800, desc: 'Arbeitet am laufenden Projekt mit, auch an neuen Modellen.', unit: 'PKT/MONAT' },
  vertrieb: { name: 'Vertrieb', salary: 3400, desc: 'Mehr Marktanteil für alle Produkte.' },
  labor:    { name: 'Labor', salary: 4200, desc: 'Zusätzliche Forschungspunkte.' },
  service:  { name: 'Service & Fertigung', salary: 3000, desc: 'Höhere Marge auf alle Produkte.' },
};
export const STAFF_STEPS = [5, 25, 100];
export const STAFF_PP = 45;            // Projektpunkte je Entwickler und Monat
export const STAFF_FP = 18;            // Forschungspunkte je Laborkraft und Monat
export const STAFF_SALES_MAX = 0.35;   // höchstens +35 % Anziehungskraft durch den Vertrieb
export const STAFF_SALES_K = 120;      // Kopfzahl, bei der rund 63 % davon erreicht sind
export const STAFF_MARGIN_MAX = 0.05;  // höchstens +5 Prozentpunkte Marge durch Service & Fertigung
export const STAFF_MARGIN_K = 200;
export const SEVERANCE_MONTHS = 3;     // Abfindung je Kopf bei Abbau

export const TRAITS = {
  fleissig:    { label: 'fleißig', desc: '+20 % Leistung', mult: 1.2 },
  kreativ:     { label: 'kreativ', desc: '+30 % im Produkt', prodMult: 1.3 },
  gesellig:    { label: 'gesellig', desc: 'Teamessen wirkt doppelt', dinner: 2 },
  eigensinnig: { label: 'eigensinnig', desc: 'Moral sinkt schneller', drift: 45 },
  loyal:       { label: 'loyal', desc: 'kündigt nie', loyal: true },
};

export const FIRST_NAMES = ['Jürgen', 'Monika', 'Bernd', 'Sabine', 'Klaus', 'Ayşe', 'Rainer', 'Gabriele', 'Thomas',
  'Ute', 'Dieter', 'Karin', 'Mehmet', 'Birgit', 'Stefan', 'Renate', 'Frank', 'Angelika', 'Holger', 'Elke'];
export const LAST_NAMES = ['Falk', 'Weber', 'Kowalski', 'Hartmann', 'Demir', 'Schulte', 'Brandl', 'Neumann', 'Vogt',
  'Sommer', 'Yılmaz', 'Krüger', 'Lorenz', 'Hofmann', 'Pohl', 'Albers', 'Engel', 'Wolff'];

// ---------------------------------------------------------------- Produkt HC-1
export const PRODUCT_SPEC = {
  mem: { label: 'Arbeitsspeicher', options: [
    { id: '16', label: '16 KB', need: 0, q: 0, note: 'reicht für Spiele und Briefe' },
    { id: '64', label: '64 KB', need: 1500, q: 2, note: 'Platz für richtige Programme' },
  ] },
  drive: { label: 'Datenträger', options: [
    { id: 'kassette', label: 'Kassettenrekorder', need: 0, q: 0, note: 'billig, aber langsam' },
    { id: 'diskette', label: '5¼-Zoll-Diskette', need: 2000, q: 2, note: 'schnell und teuer' },
  ] },
  gfx: { label: 'Grafik', options: [
    { id: 'mono', label: 'Grün-Monitor', need: 0, q: 0, note: 'wie im Büro' },
    { id: 'farbe', label: 'Farbe am Fernseher', need: 1200, q: 2, note: 'Familien lieben Farbe' },
  ] },
};
export const PRODUCT_BASE_NEED = 4500;
export const PRODUCT_BASE_Q = 3;           // Qualität 3–10
export const PRODUCT_PRICES = [1495, 1995, 2495];
export const PRODUCT_MARKET = 9000;        // Heimcomputer-Käufer pro Monat in Deutschland (Spielwert)
export const PRODUCT_HYPE = [1.5, 1.3, 1.15, 1.0, 0.9, 0.8, 0.7, 0.65, 0.6];
// Lebenszyklus eines Modells nach Monaten im Handel
export const LIFE_PHASES = [
  { until: 2, name: 'EINFÜHRUNG', hint: 'Die Nachfrage ist am höchsten.' },
  { until: 4, name: 'WACHSTUM', hint: 'Die Nachfrage sinkt langsam.' },
  { until: 6, name: 'REIFE', hint: 'Jetzt den Nachfolger entwickeln.' },
  { until: Infinity, name: 'RÜCKGANG', hint: 'Ein Nachfolger bringt die Nachfrage zurück.' },
];
// Ausführungen für neue Modelle der Produktlinien
export const MODEL_VARIANTS = {
  spar:    { name: 'Sparmodell', need: 0.7, q: -2, margin: 0.03, desc: 'Schneller fertig, billiger herzustellen' },
  std:     { name: 'Standard', need: 1, q: 0, margin: 0, desc: 'Ausgewogen' },
  premium: { name: 'Premium', need: 1.5, q: 2, margin: -0.02, desc: 'Beste Qualität, teurere Teile' },
};
export const PRODUCT_COMMISSION = 0.0004;  // Erfolgsbeteiligung am Umsatz
export const ORION_HOME = { name: 'Orion OR-Home', price: 1795, q: 6 };

// Arbeitsanteil, der in ein Projekt fließen kann
export const PROJECT_SHARES = [0, 0.25, 0.5, 0.75];

// Vorlagen für prozedurale Projekte (Endlos-Inhalt ab Kapitel 2)
export const PROJECT_TEMPLATES = [
  { name: 'Druckerstraße Werk {w} umstellen', desc: 'Die Schnelldrucker in Werk {w} sollen ihre Aufträge direkt vom Großrechner bekommen.' },
  { name: 'Datensicherung für {k}', desc: '{k} will jede Nacht eine Kopie ihrer Bestände auf Band. Bisher macht das niemand zuverlässig.' },
  { name: 'Schulungsmappe Jobsteuerung', desc: 'Neue Kollegen brauchen eine verständliche Anleitung für die Jobsteuerkarten.' },
  { name: 'Rechenzeit-Abrechnung automatisieren', desc: 'Die Kundenabrechnung der Rechenzeit wird noch von Hand addiert. Das geht besser.' },
  { name: 'Lochkartenlager in Werk {w} auflösen', desc: '30.000 Lochkarten sollen auf Magnetband übertragen werden.' },
  { name: 'Fehlerstatistik für {k}', desc: '{k} beschwert sich über Abbrüche im Nachtlauf. Finde heraus, woran es liegt.' },
];

// Büro-Upgrades. passive = Leistung/s, taskMult = Bonus pro Auftrag, rep = Ruf.
export const UPGRADES = [
  { id: 'plant', name: 'Gummibaum im Topf', price: 60, rep: 1, kind: 'Deko',
    desc: '+1 Ruf. Ein bisschen Grün im Großraum.' },
  { id: 'picture', name: 'Kunstdruck „Bauhaus“', price: 120, rep: 1, kind: 'Deko',
    desc: '+1 Ruf. Hängt an der Stellwand.' },
  { id: 'lamp', name: 'Schreibtischlampe', price: 150, passive: 1, kind: 'Komfort',
    desc: '+1 Leistung/s. Warmes Licht am Platz.' },
  { id: 'calc', name: 'Taschenrechner TR-30', price: 180, passive: 2, kind: 'Hardware',
    desc: '+2 Leistung/s. Nie wieder Kopfrechnen.' },
  { id: 'radio', name: 'Kofferradio', price: 290, passive: 2, kind: 'Komfort',
    desc: '+2 Leistung/s. Leise Musik hält wach.' },
  { id: 'coffee', name: 'Kaffeemaschine', price: 420, passive: 3, taskMult: 0.1, kind: 'Komfort',
    desc: '+3 Leistung/s und +10 % pro Auftrag.' },
  { id: 'monitor2', name: 'Zweites Terminal-Display', price: 1400, taskMult: 0.3, kind: 'Hardware',
    desc: 'Zwei Programme gleichzeitig und +30 % pro Auftrag.' },
  { id: 'urkunde', name: 'Beförderungsurkunde', price: 0, rep: 2, kind: 'Status', shop: false,
    desc: 'Hängt an der Stellwand. Jeder soll sie sehen.' },
  // ab Sachbearbeiter
  { id: 'kaktus', name: 'Kaktus fürs Fensterbrett', price: 45, rep: 1, kind: 'Deko', minStage: 1,
    desc: '+1 Ruf. Pflegeleicht, wie du.' },
  { id: 'rolodex', name: 'Rollkartei', price: 380, passive: 2, kind: 'Komfort', minStage: 1,
    desc: '+2 Leistung/s. Jede Telefonnummer in drei Sekunden.' },
  { id: 'tastentelefon', name: 'Tastentelefon', price: 520, taskMult: 0.15, kind: 'Hardware', minStage: 1,
    desc: '+15 % pro Auftrag. Schluss mit der Wählscheibe.' },
  { id: 'schreibmaschine', name: 'Elektrische Schreibmaschine', price: 950, passive: 4, kind: 'Hardware', minStage: 1,
    desc: '+4 Leistung/s. Mit Korrekturband.' },
  { id: 'pokal', name: 'Pokal „Ideenwettbewerb 1980“', price: 0, rep: 3, kind: 'Status', shop: false,
    desc: 'Vom Vorstand überreicht.' },
  { id: 'lochkarte', name: 'Goldene Lochkarte', price: 0, rep: 1, kind: 'Status', shop: false,
    desc: 'Belohnung für 15 fehlerfreie Aufträge in Folge.' },
  { id: 'hc1modell', name: 'Modell des HC-1', price: 0, rep: 1, kind: 'Status', shop: false,
    desc: 'Ein Geschenk der Gruppe Heimcomputer.' },
  { id: 'globus', name: 'Globus', price: 0, rep: 1, kind: 'Status', shop: false,
    desc: 'Für den ersten Schritt ins Ausland.' },
];

export const TASKS = [
  { p: 'LK', t: 'Lochkartenstapel {n} auf Lochfehler prüfen' },
  { p: 'RL', t: 'Rechenlauf Lohnbuchhaltung Werk {w} starten' },
  { p: 'MB', t: 'Magnetband {n} ins Bandarchiv einlagern' },
  { p: 'FP', t: 'Fehlerprotokoll von Job {n} auswerten' },
  { p: 'DR', t: 'Druckauftrag {n} für den Vertrieb freigeben' },
  { p: 'SA', t: 'Speicherauszug für {k} sichern' },
  { p: 'JS', t: 'Jobsteuerkarten für Nachtlauf {n} setzen' },
  { p: 'KO', t: 'Kostenstellenbericht {n} abstimmen' },
  { p: 'RZ', t: 'Rechenzeit für {k} abrechnen' },
];
export const WERKE = ['Süd', 'Nord', 'Bremen', 'Kassel', 'Augsburg', 'Hagen'];
export const KUNDEN = ['Hansa Versicherung', 'Stadtwerke Lindau', 'Bankhaus Merz', 'Brauerei Kogel',
  'Spedition Rehm', 'Kreissparkasse Ulm'];

export const GRADE_COMMENTS = {
  A: 'Hervorragend. Weiter so.',
  B: 'Ordentliche Arbeit.',
  C: 'Da ist mehr drin.',
  D: 'So nicht. Siehe Abmahnung.',
};

// ---------- Formatierung ----------
const dm = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
// Währung: ab 2002 Euro. Intern rechnet das Spiel weiter in DM, angezeigt wird umgerechnet.
export const EURO_RATE = 1.95583;
export const CURRENCY = { euro: false };
export const cur = () => (CURRENCY.euro ? '€' : 'DM');
export const toCur = (v) => (CURRENCY.euro ? v / EURO_RATE : v);
export const fromCur = (v) => (CURRENCY.euro ? v * EURO_RATE : v); // Betrag in der Anzeigewährung → intern DM
// Gut lesbare Beträge: 950 DM · 35.000 DM · 1,25 Mio. DM · 2,4 Mrd. DM (ohne Abkürzungen wie TDM)
const dec = (v, d) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: d }).format(v);
export const fmtMoney = (v) => {
  const x = toCur(v), a = Math.abs(x), u = cur();
  if (a < 0.005) return `0 ${u}`;
  if (a >= 1e9) return `${dec(x / 1e9, 2)} Mrd. ${u}`;
  if (a >= 1e6) return `${dec(x / 1e6, a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2)} Mio. ${u}`;
  if (a >= 1000) return `${dec(Math.round(x), 0)} ${u}`;
  return `${dec(x, 2)} ${u}`;
};
// Beträge ab 1.000 ohne Pfennig/Cent, ab 1 Mio. als „1,25 Mio. DM“
export const fmtDM = (v) => {
  const a = Math.abs(toCur(v));
  if (a >= 1e6) return fmtMoney(v);
  if (a >= 1000) return `${int.format(Math.round(toCur(v)))} ${cur()}`;
  return `${dm.format(toCur(v))} ${cur()}`;
};
// Beträge in Tabellen ohne Währungszeichen (die Währung steht im Kopf): 950 · 35.000 · 1,25 Mio. · 2,4 Mrd.
export const fmtShort = (v) => fmtMoney(v).replace(/ (DM|€)$/, '');
// Große Zahlen ohne Währung (Stück, Kunden): 12.400 · 1,3 Mio.
export const fmtCount = (v) => (Math.abs(v) >= 1e6 ? `${dec(v / 1e6, 2)} Mio.` : dec(Math.round(v), 0));
// Betrag in der Währung eines bestimmten Jahres (für alte Abrechnungen)
export const fmtAt = (v, year) => (year >= 2002 ? `${dm.format(v / EURO_RATE)} €` : `${dm.format(v)} DM`);
export const numAt = (v, year) => dm.format(year >= 2002 ? v / EURO_RATE : v);
export const fmtNum = (v) => dm.format(v);
export const fmtInt = (v) => int.format(Math.floor(v));
export const fmtPct = (v, digits = 0) =>
  `${new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v * 100)} %`;

// ---------------------------------------------------------------- Kapitel 4: Forschung, Produktlinien, Abteilung
export const RD_BUDGETS = [0, 25000, 50000, 100000];  // DM pro Monat
export const RD_BUDGETS_CEO = [0, 100000, 250000, 500000, 1000000]; // als CEO deutlich mehr
export const RD_FP_PER_DM = 1 / 250;                  // Forschungspunkte je DM

export const TECHS = [
  { id: 'cpu16', name: '16-Bit-Prozessor', cost: 300, req: [], unlock: 'pc', desc: 'Schaltet die Produktlinie Bürocomputer frei.' },
  { id: 'disk35', name: '3½-Zoll-Laufwerk', cost: 220, req: [], q: { home: 1, pc: 1 }, desc: '+1 Qualität für Heim- und Bürocomputer.' },
  { id: 'ega', name: 'Farbgrafik EGA', cost: 260, req: [], q: { home: 1, pc: 1 }, desc: '+1 Qualität für Heim- und Bürocomputer.' },
  { id: 'hdd', name: 'Festplatte 20 MB', cost: 450, req: ['cpu16'], q: { pc: 2 }, desc: '+2 Qualität für Bürocomputer.' },
  { id: 'portable', name: 'Tragbares Gehäuse', cost: 520, req: ['cpu16', 'disk35'], unlock: 'portable', desc: 'Schaltet die Produktlinie Tragbare frei.' },
  { id: 'gui', name: 'Maus und Fenster', cost: 480, req: ['ega'], q: { home: 1, pc: 1, portable: 1 }, desc: '+1 Qualität für alle Linien.' },
  { id: 'cpu32', name: '32-Bit-Prozessor', cost: 800, req: ['hdd'], q: { pc: 2, portable: 1 }, desc: '+2 Qualität Büro, +1 Tragbare.' },
  { id: 'lan', name: 'Netzwerkkarte', cost: 650, req: ['cpu16'], q: { pc: 1 }, desc: '+1 Qualität Büro. Die Zukunft heißt Vernetzung.' },
  { id: 'laser', name: 'Laserdrucker-Anschluss', cost: 400, req: ['gui'], q: { pc: 1, portable: 1 }, desc: '+1 Qualität Büro und Tragbare.' },
];

export const MARKETING = [
  { cost: 0, mult: 1, label: 'KEINS' },
  { cost: 20000, mult: 1.2, label: 'ANZEIGEN' },
  { cost: 50000, mult: 1.45, label: 'TV + ANZEIGEN' },
];

// Preise der Endlos-Linien sind in Euro gedacht und werden intern in DM gespeichert.
const eur = (list) => list.map((x) => x * EURO_RATE);
// Produktlinien der PC-Sparte. size = Käufer pro Monat, margin = Rohertrag am Umsatz.
export const LINES = {
  home: { name: 'Heimcomputer', model: 'HC', size: 9000, prices: [995, 1495, 1995], baseQ: 4, margin: 0.08, devNeed: 7000, orion: 'OR-Home', orionQ: 6 },
  pc: { name: 'Bürocomputer', model: 'KB PC', size: 6000, sizeCompat: 11000, prices: [3995, 5995, 7995], baseQ: 4, margin: 0.22, marginCompat: 0.14, devNeed: 9000, orion: 'OR-PC', orionQ: 5, needs: 'cpu16' },
  portable: { name: 'Tragbare', model: 'KB Portable', size: 2500, prices: [5995, 7995, 9995], baseQ: 4, margin: 0.2, devNeed: 10000, orion: 'OR-Mobil', orionQ: 5, needs: 'portable', growFrom: 1995 },
  // ab 2008 (CEO): neue Märkte, freigeschaltet durch neue Technologien
  smartphone: { name: 'Smartphones', model: 'KB Phone', size: 40000, prices: eur([599, 999, 1599]), baseQ: 5, margin: 0.18, devNeed: 14000, orion: 'OR-Phone', orionQ: 6, needs: 'touch', minStage: 6 },
  cloud: { name: 'Cloud-Dienste', model: 'KB Cloud', size: 22000, prices: eur([199, 399, 799]), baseQ: 5, margin: 0.35, devNeed: 16000, orion: 'OrionCloud', orionQ: 6, needs: 'cloud', minStage: 6 },
  ki: { name: 'KI-Assistenten', model: 'KB Mind', size: 30000, prices: eur([399, 799, 1599]), baseQ: 5, margin: 0.4, devNeed: 20000, orion: 'Orion AI', orionQ: 6, needs: 'llm', minStage: 6 },
};
// Heimcomputer verlieren ab den 90ern Käufer, Tragbare gewinnen
export const lineTrend = (id, year) => {
  if (id === 'home') return Math.max(0.15, 1 - Math.max(0, year - 1992) * 0.06);
  if (id === 'portable') return 1 + Math.max(0, Math.min(25, year - 1995)) * 0.12;
  return 1;
};

// Neue Technologien ab 2005 (nur als CEO). Danach folgt die endlose Zukunftsforschung.
export const ENDLESS_TECHS = [
  { id: 'multicore', name: 'Mehrkern-Prozessor', cost: 1200, year: 2005, req: [], q: { pc: 1, portable: 1 }, desc: '+1 Qualität für Büro und Tragbare.' },
  { id: 'ssd', name: 'SSD-Speicher', cost: 1300, year: 2007, req: [], q: { pc: 1, portable: 1 }, desc: 'Schneller und leiser als die Festplatte.' },
  { id: 'touch', name: 'Touchscreen', cost: 1500, year: 2007, req: [], unlock: 'smartphone', desc: 'Schaltet die Produktlinie Smartphones frei.' },
  { id: 'cloud', name: 'Cloud-Rechenzentrum', cost: 1800, year: 2008, req: ['multicore'], unlock: 'cloud', desc: 'Schaltet die Produktlinie Cloud-Dienste frei.' },
  { id: 'virt', name: 'Virtualisierung', cost: 1600, year: 2009, req: ['cloud'], q: { cloud: 1 }, desc: '+1 Qualität für Cloud-Dienste.' },
  { id: 'lte', name: 'Mobilfunk 4G', cost: 2000, year: 2010, req: ['touch'], q: { smartphone: 2 }, desc: '+2 Qualität für Smartphones.' },
  { id: 'gpu', name: 'Grafikbeschleuniger für Rechenzentren', cost: 2400, year: 2012, req: ['multicore'], q: { pc: 1, cloud: 1 }, desc: '+1 Qualität für Büro und Cloud.' },
  { id: 'ml', name: 'Maschinelles Lernen', cost: 2800, year: 2014, req: ['gpu'], q: { cloud: 1, smartphone: 1 }, desc: '+1 Qualität für Cloud und Smartphones.' },
  { id: 'voice', name: 'Sprachassistent', cost: 3000, year: 2016, req: ['ml'], q: { smartphone: 1, home: 1 }, desc: 'Geräte verstehen gesprochene Befehle.' },
  { id: 'aichip', name: 'KI-Chips', cost: 3600, year: 2018, req: ['ml'], q: { pc: 1, portable: 1, smartphone: 1, cloud: 1 }, desc: '+1 Qualität für vier Linien.' },
  { id: 'g5', name: 'Mobilfunk 5G', cost: 3400, year: 2019, req: ['lte'], q: { smartphone: 2 }, desc: '+2 Qualität für Smartphones.' },
  { id: 'llm', name: 'Große Sprachmodelle', cost: 4500, year: 2021, req: ['aichip'], unlock: 'ki', desc: 'Schaltet die Produktlinie KI-Assistenten frei.' },
  { id: 'agents', name: 'KI-Agenten', cost: 5200, year: 2024, req: ['llm'], q: { ki: 2, cloud: 1 }, desc: 'KI erledigt ganze Aufgaben selbstständig.' },
  { id: 'quantum', name: 'Quantenprozessor', cost: 6500, year: 2028, req: ['gpu'], q: { cloud: 2, ki: 1 }, desc: '+2 Qualität für Cloud, +1 für KI.' },
  { id: 'neuro', name: 'Neuromorphe Chips', cost: 7000, year: 2031, req: ['agents'], q: { ki: 2, smartphone: 1 }, desc: 'Rechnen wie ein Gehirn.' },
  { id: 'holo', name: 'Holografische Displays', cost: 7500, year: 2034, req: ['g5'], q: { smartphone: 2, pc: 1 }, desc: 'Bilder, die im Raum schweben.' },
];
export const DEPT_COMMISSION = 0.0008; // Erfolgsbeteiligung am positiven Abteilungsergebnis

// ---------------------------------------------------------------- Kapitel 5: KB-Net
export const NET_CITIES = [
  { id: 'kassel', name: 'Kassel', pop: 200000 },
  { id: 'frankfurt', name: 'Frankfurt', pop: 650000 },
  { id: 'hannover', name: 'Hannover', pop: 520000 },
  { id: 'koeln', name: 'Köln', pop: 960000 },
  { id: 'duesseldorf', name: 'Düsseldorf', pop: 570000 },
  { id: 'stuttgart', name: 'Stuttgart', pop: 590000 },
  { id: 'bremen', name: 'Bremen', pop: 550000 },
  { id: 'leipzig', name: 'Leipzig', pop: 490000 },
  { id: 'dresden', name: 'Dresden', pop: 480000 },
  { id: 'muenchen', name: 'München', pop: 1250000 },
  { id: 'hamburg', name: 'Hamburg', pop: 1700000 },
  { id: 'berlin', name: 'Berlin', pop: 3400000 },
];
export const NET_NODE_COST = (pop) => Math.round((300000 + pop * 0.4) / 10000) * 10000;
export const NET_NODE_UPKEEP = 25000;     // DM pro Knoten und Monat
// Anteil der Bevölkerung mit Internetzugang (Spielwerte, schneller als in der Wirklichkeit)
export const NET_ADOPTION = { 1993: 0.004, 1994: 0.01, 1995: 0.022, 1996: 0.04, 1997: 0.07, 1998: 0.11, 1999: 0.17, 2000: 0.25, 2001: 0.33, 2002: 0.4 };
export const NET_TARIFFS = [9.9, 19.9, 29.9];
export const NET_UPGRADES = [
  { name: 'Modems mit 9.600 Baud', cost: 800000 },
  { name: 'Modems mit 14.400 Baud', cost: 1500000 },
  { name: 'Modems mit 28.800 Baud', cost: 2500000 },
  { name: 'ISDN-Zugänge', cost: 4000000 },
];
export const NET_COMPETITORS = [
  { id: 'postnet', name: 'PostNet', q: 5, tariff: 24.9, brand: 1.3, from: 1993 },
  { id: 'orionline', name: 'OrionLine', q: 4, tariff: 14.9, brand: 1.0, from: 1994 },
];

// ---------------------------------------------------------------- Kapitel 6: Konzernfinanzen
export const CORP_START_CASH = 500e6;
export const CORP_SHARES = 4800000;
export const CORP_LEGACY_RESULT = 9e6;     // Großrechner und Services, DM pro Monat
export const CORP_LOAN_STEP = 100e6;
export const CORP_LOAN_RATE = 0.065;
export const DIVIDEND_POLICIES = [
  { id: 'niedrig', label: 'NIEDRIG', payout: 0.2, perf: -0.05, yieldCap: 0.02 },
  { id: 'mittel', label: 'MITTEL', payout: 0.4, perf: 0, yieldCap: 0.035 },
  { id: 'hoch', label: 'HOCH', payout: 0.6, perf: 0.05, yieldCap: 0.05 },
];
// Börsenstimmung (Monatsindex ab Januar 1999) – Neuer-Markt-Hype und Crash
export const HYPE_POINTS = [[0, 1.2], [14, 3.0], [20, 2.0], [26, 0.9], [32, 0.7], [41, 0.85], [53, 1.0], [108, 1.1], [116, 0.95], [118, 0.6], [123, 0.55], [134, 0.85], [150, 1.0]];
// Wirtschaftslage für Absatz (1 = normal)
// Konjunktur (1 = normal). x = Monate seit Januar 1999, negative Werte davor.
// 1981/82 und 1992/93 Rezession, 2001-03 Dotcom-Krise, 2008/09 Finanzkrise, danach Zyklen von etwa acht Jahren.
export const ECONOMY_POINTS = [[-240, 1], [-225, 0.97], [-212, 0.9], [-198, 0.93], [-186, 1], [-150, 1.04], [-114, 1.08], [-96, 1.06], [-84, 0.96], [-76, 0.9], [-64, 0.95], [-48, 1], [0, 1], [20, 1], [26, 0.72], [36, 0.75], [48, 0.95], [56, 1], [116, 1], [119, 0.78], [128, 0.8], [140, 1]];
const interpPts = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
    if (x <= x2) return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
  }
  return pts.at(-1)[1];
};
export function economyAt(x) {
  if (x <= 150) return interpPts(ECONOMY_POINTS, x);
  let v = 1 + 0.07 * Math.sin((2 * Math.PI * (x - 150)) / 96);
  if (x >= 254 && x < 266) v *= 0.86 + 0.14 * ((x - 254) / 12); // 2020: kurzer Einbruch
  return v;
}
export const STARTUPS = [
  { id: 'klickfix', name: 'Klickfix AG', desc: 'Online-Kaufhaus, das nie Gewinn gemacht hat', base: 80e6, burn: 2.5e6 },
  { id: 'webwelt', name: 'WebWelt AG', desc: 'Internetportal mit Chat, Horoskop und Wetter', base: 120e6, burn: 3.5e6 },
  { id: 'b2bplus', name: 'B2B-Plus AG', desc: 'Marktplatz für den Firmeneinkauf', base: 160e6, burn: 4e6 },
  { id: 'mobilnet', name: 'MobilNet AG', desc: 'Software für Handys. Klein, aber die Entwickler sind gut', base: 60e6, burn: 0.8e6, future: true },
];

// ---------------------------------------------------------------- Konzern: Tochterfirmen und Investitionen
// price in DM (Stand im Jahr `year`), yield = Gewinn pro Jahr bezogen auf den Kaufpreis,
// vol = monatliche Schwankung, cyc = Abhängigkeit von der Konjunktur, bonus = Vorteil für KB, solange die Firma dazugehört.
// bonus-Arten: margin (Marge aller Produkte), size (Käufer), brand (wie mehr Marketing), q (Qualität einer Linie),
// net (Qualität KB-Net), fp (Forschungspunkte), team (Teamleistung), perf (Aktienkurs)
export const SUBSIDIARIES = [
  { id: 'druck', name: 'Hessen-Druck GmbH', sector: 'Druckerei', year: 1999, price: 60e6, yield: 0.10, vol: 0.03, cyc: 0.6, desc: 'Druckt Handbücher und Verpackungen.', bonus: [{ kind: 'margin', v: 0.01 }], bonusText: '+1 % Marge auf alle Produkte' },
  { id: 'kabel', name: 'Nordkabel AG', sector: 'Kabel und Stecker', year: 1999, price: 140e6, yield: 0.11, vol: 0.04, cyc: 0.9, desc: 'Solider Zulieferer aus Bremen.', bonus: [{ kind: 'margin', v: 0.01 }], bonusText: '+1 % Marge auf alle Produkte' },
  { id: 'softhaus', name: 'Softhaus Mainz', sector: 'Buchhaltungssoftware', year: 1999, price: 110e6, yield: 0.13, vol: 0.05, cyc: 0.5, desc: 'Jeder zweite Steuerberater nutzt ihr Programm.', bonus: [{ kind: 'q', line: 'pc', v: 1 }], bonusText: '+1 Qualität Bürocomputer' },
  { id: 'service', name: 'Datenservice Rhein-Main', sector: 'IT-Wartung', year: 2000, price: 180e6, yield: 0.12, vol: 0.03, cyc: 0.4, desc: 'Wartungsverträge mit Banken und Versicherungen.', bonus: [], bonusText: '' },
  { id: 'callcenter', name: 'Callcenter Ost GmbH', sector: 'Kundenservice', year: 2001, price: 45e6, yield: 0.14, vol: 0.08, cyc: 0.7, desc: 'Billig, schnell, manchmal unfreundlich.', bonus: [{ kind: 'net', v: 1 }], bonusText: '+1 Qualität KB-Net' },
  { id: 'chip', name: 'Dresdner Halbleiter AG', sector: 'Chipfertigung', year: 2003, price: 520e6, yield: 0.09, vol: 0.07, cyc: 1.3, desc: 'Eigene Chips machen KB unabhängiger von Zulieferern.', bonus: [{ kind: 'margin', v: 0.03 }], bonusText: '+3 % Marge auf alle Produkte' },
  { id: 'logistik', name: 'TransLog AG', sector: 'Versandlogistik', year: 2004, price: 240e6, yield: 0.11, vol: 0.04, cyc: 0.9, desc: 'Liefert in 24 Stunden in ganz Europa.', bonus: [{ kind: 'size', v: 0.05 }], bonusText: '+5 % Käufer für alle Produkte' },
  { id: 'pixel', name: 'Pixelwerk Studios', sector: 'Computerspiele', year: 2005, price: 160e6, yield: 0.17, vol: 0.12, cyc: 0.6, desc: 'Ein Hit, dann zwei Flops, dann wieder ein Hit.', bonus: [{ kind: 'q', line: 'home', v: 1 }], bonusText: '+1 Qualität Heimcomputer' },
  { id: 'funk', name: 'Funknetz Süd AG', sector: 'Mobilfunk', year: 2007, price: 800e6, yield: 0.10, vol: 0.05, cyc: 0.7, desc: 'Drei Millionen Kunden in Bayern und Baden-Württemberg.', bonus: [{ kind: 'q', line: 'smartphone', v: 1 }], bonusText: '+1 Qualität Smartphones' },
  { id: 'securon', name: 'Securon GmbH', sector: 'IT-Sicherheit', year: 2009, price: 320e6, yield: 0.15, vol: 0.06, cyc: 0.4, desc: 'Schützt Banken vor Hackern.', bonus: [{ kind: 'q', line: 'cloud', v: 1 }], bonusText: '+1 Qualität Cloud-Dienste' },
  { id: 'appfabrik', name: 'Appfabrik Berlin', sector: 'Apps', year: 2011, price: 130e6, yield: 0.19, vol: 0.14, cyc: 0.7, desc: 'Junge Leute, Tischkicker, gute Apps.', bonus: [{ kind: 'q', line: 'smartphone', v: 1 }], bonusText: '+1 Qualität Smartphones' },
  { id: 'nordlicht', name: 'Nordlicht Rechenzentren', sector: 'Rechenzentren', year: 2013, price: 950e6, yield: 0.11, vol: 0.04, cyc: 0.5, desc: 'Gekühlt mit Ostseewasser.', bonus: [{ kind: 'q', line: 'cloud', v: 1 }, { kind: 'q', line: 'ki', v: 1 }], bonusText: '+1 Qualität Cloud und KI' },
  { id: 'sonne', name: 'Sonnenstrom AG', sector: 'Solarparks', year: 2014, price: 600e6, yield: 0.08, vol: 0.02, cyc: 0.2, desc: 'Sicher, aber langweilig.', bonus: [], bonusText: '' },
  { id: 'deepkassel', name: 'DeepKassel', sector: 'KI-Labor', year: 2019, price: 700e6, yield: 0.13, vol: 0.12, cyc: 0.5, desc: 'Zwanzig Doktoranden und sehr viele Grafikkarten.', bonus: [{ kind: 'fp', v: 0.25 }], bonusText: '+25 % Forschungspunkte' },
  { id: 'robotik', name: 'Robotik Bayern AG', sector: 'Industrieroboter', year: 2021, price: 900e6, yield: 0.12, vol: 0.06, cyc: 1.1, desc: 'Roboterarme für Autowerke und Fabriken.', bonus: [{ kind: 'margin', v: 0.02 }], bonusText: '+2 % Marge auf alle Produkte' },
  { id: 'qlabs', name: 'Q-Labs', sector: 'Quantensoftware', year: 2027, price: 1.6e9, yield: 0.14, vol: 0.15, cyc: 0.5, desc: 'Software für Rechner, die es kaum gibt.', bonus: [{ kind: 'q', line: 'ki', v: 1 }, { kind: 'fp', v: 0.2 }], bonusText: '+1 Qualität KI, +20 % Forschungspunkte' },
];
export const SUB_MAX_LEVEL = 3;       // Ausbaustufen je Tochter, jede +25 % Gewinn
export const SUB_SELL = 0.92;         // Verkauf zu 92 % des Werts

// Konzernprojekte: einmalig gebaut, wirken dauerhaft
export const CORP_PROJECTS = [
  { id: 'fertigung', name: 'Automatisierte Fertigung', cost: 250e6, year: 1999, desc: 'Neue Fertigungsstraßen in Kassel.', bonus: [{ kind: 'margin', v: 0.03 }], bonusText: '+3 % Marge auf alle Produkte' },
  { id: 'fzentrum', name: 'Forschungszentrum Kassel', cost: 200e6, year: 1999, desc: 'Ein eigenes Gebäude für die Labore.', bonus: [{ kind: 'fp', v: 0.4 }], bonusText: '+40 % Forschungspunkte' },
  { id: 'marke', name: 'Weltweite Markenkampagne', cost: 180e6, year: 2000, desc: 'Ein Logo, ein Slogan, überall.', bonus: [{ kind: 'brand', v: 0.15 }], bonusText: 'Alle Produkte verkaufen sich wie mit 15 % mehr Werbung' },
  { id: 'campus', name: 'KB-Campus mit Kita und Kantine', cost: 120e6, year: 2000, desc: 'Gute Leute bleiben, wenn es ihnen gut geht.', bonus: [{ kind: 'team', v: 0.1 }], bonusText: '+10 % Teamleistung, Ruf +5', rep: 5 },
  { id: 'laeden', name: 'Eigene KB-Läden', cost: 300e6, year: 2001, desc: 'Vierzig Läden in den Innenstädten.', bonus: [{ kind: 'size', v: 0.1 }], bonusText: '+10 % Käufer für alle Produkte' },
  { id: 'zentrale', name: 'Neue Konzernzentrale', cost: 450e6, year: 2003, desc: 'Glas, Stahl und ein Hubschrauberlandeplatz.', bonus: [{ kind: 'perf', v: 0.05 }], bonusText: 'Aktienkurs dauerhaft +5 %, Ruf +10', rep: 10 },
  { id: 'rz', name: 'Eigenes Rechenzentrum', cost: 400e6, year: 2008, desc: 'Server statt Mietfläche.', bonus: [{ kind: 'q', line: 'cloud', v: 1 }, { kind: 'q', line: 'ki', v: 1 }, { kind: 'net', v: 1 }], bonusText: '+1 Qualität Cloud, KI und KB-Net' },
  { id: 'roboter', name: 'Roboterfertigung', cost: 600e6, year: 2015, req: 'fertigung', desc: 'Die Fabrik läuft auch nachts.', bonus: [{ kind: 'margin', v: 0.03 }], bonusText: '+3 % Marge zusätzlich' },
  { id: 'kicampus', name: 'KI-Forschungscampus', cost: 800e6, year: 2020, req: 'fzentrum', desc: 'Die besten Köpfe aus aller Welt.', bonus: [{ kind: 'fp', v: 0.5 }], bonusText: '+50 % Forschungspunkte zusätzlich' },
];

// Finanzanlagen der Konzernkasse
export const FIN_ASSETS = [
  { id: 'anleihen', name: 'Bundesanleihen', rate: 0.04, fee: 0, desc: 'Sicher. 4 % Zinsen im Jahr.' },
  { id: 'immo', name: 'Büroimmobilien', rate: 0.05, grow: 0.02, fee: 0.05, desc: '5 % Miete im Jahr, der Wert steigt um etwa 2 % im Jahr. 5 % Gebühr beim Verkauf.' },
  { id: 'fonds', name: 'Aktienfonds', fee: 0.01, desc: 'Schwankt mit der Börse, im Schnitt etwa 7 % im Jahr. 1 % Gebühr beim Verkauf.' },
];
export const FIN_STEPS = [50e6, 250e6, 1e9]; // in der Anzeigewährung (DM, ab 2002 Euro)
export const REPO_PCT = 0.01;         // Aktienrückkauf außerhalb der Übernahme: 1 % der Aktien pro Monat

// ---------------------------------------------------------------- Kapitel 7: Übernahmeschlacht
export const TAKEOVER = {
  orionStart: 15,          // Prozent, die Orion heimlich gesammelt hat
  premium: 1.35,           // Angebot über dem Kurs bei Bekanntgabe
  months: 7,               // bis zur Hauptversammlung
  orionPrice: 2.4e9,       // DM, Preis für ein Gegenangebot auf Orion
  campaignCost: 60e6,
  buybackPct: 3,
  maxBuybacks: 3,
};

// ---------------------------------------------------------------- Erfolge
export const ACHIEVEMENTS = [
  { id: 'lohn', name: 'Erster Lohn', desc: 'Die erste Entgeltabrechnung erhalten' },
  { id: 'note_a', name: 'Klassenbester', desc: 'Einen Monat mit Note A abschließen' },
  { id: 'serie', name: 'Fehlerfrei', desc: '15 Aufträge in Folge ohne Tippfehler' },
  { id: 'aktie', name: 'Aktionär', desc: 'Die erste KB-Aktie kaufen' },
  { id: 'auftraege', name: 'Fleißarbeit', desc: '250 Aufträge bearbeiten' },
  { id: 'ausstattung', name: 'Bestens ausgestattet', desc: 'Alle Büro-Upgrades besitzen' },
  { id: 'saubere_akte', name: 'Saubere Akte', desc: 'Abteilungsleiter werden, ohne je abgemahnt zu werden' },
  { id: 'pokal', name: 'Ideengeber', desc: 'Den Ideenwettbewerb gewinnen' },
  { id: 'team', name: 'Volles Haus', desc: 'Eine Abteilung mit 8 Leuten führen' },
  { id: 'verkauf', name: 'Kassenschlager', desc: '100.000 Geräte verkaufen' },
  { id: 'forscher', name: 'Forscher', desc: 'Alle Technologien erforschen' },
  { id: 'online', name: 'Online-Pionier', desc: '100.000 Kunden bei KB-Net' },
  { id: 'blase', name: 'Rechtzeitig raus', desc: 'Eine Beteiligung mit Gewinn verkaufen' },
  { id: 'krise', name: 'Krisenmanager', desc: 'KB durch den Dotcom-Crash bringen' },
  { id: 'millionaer', name: 'Millionär', desc: 'Privat eine Million DM besitzen (Konto und Aktien)' },
  { id: 'ceo', name: 'Ganz oben', desc: 'Vorstandsvorsitzender werden' },
  { id: 'unabhaengig', name: 'Unabhängig', desc: 'Die Übernahme durch Orion abwehren' },
  { id: 'pacman', name: 'Den Spieß umgedreht', desc: 'Orion selbst übernehmen' },
  { id: 'mischkonzern', name: 'Mischkonzern', desc: 'Fünf Tochterfirmen gleichzeitig besitzen' },
  { id: 'bauherr', name: 'Bauherr', desc: 'Fünf Konzernprojekte bauen' },
  { id: 'anleger', name: 'Großanleger', desc: 'Finanzanlagen über 1 Mrd. DM (511 Mio. €) halten' },
];

// ---------------------------------------------------------------- Endlosmodus: Zukunftsforschung
export const FUTURE_PREFIX = ['Quanten', 'Neuro', 'Photonen', 'Graphen', 'Orbital', 'Bio', 'Holo', 'Nano', 'Fusions', 'Schwarm'];
export const FUTURE_CAT = ['Rechenkern', 'Speicher', 'Netz', 'Display', 'Akku', 'Sensorik', 'Assistent', 'Betriebssystem'];
export const futureName = (n) => `${FUTURE_PREFIX[n % FUTURE_PREFIX.length]}-${FUTURE_CAT[(n * 3) % FUTURE_CAT.length]} · Gen. ${Math.floor(n / FUTURE_PREFIX.length) + 1}`;
export const futureCost = (n) => Math.round((900 * Math.pow(1.3, n)) / 10) * 10;

// ---------------------------------------------------------------- Endlosmodus: Weltmarkt
// factor = zusätzliche Marktgröße für alle Produktlinien. x/y/w/h = Lage auf der Pixelkarte (64×32).
export const WORLD_REGIONS = [
  { id: 'benelux', name: 'Benelux', cost: 150e6, factor: 0.15, months: 2, x: 30, y: 8, w: 2, h: 2 },
  { id: 'frankreich', name: 'Frankreich', cost: 300e6, factor: 0.25, months: 3, x: 28, y: 10, w: 3, h: 3 },
  { id: 'uk', name: 'Großbritannien', cost: 300e6, factor: 0.25, months: 3, x: 27, y: 6, w: 2, h: 3 },
  { id: 'skandinavien', name: 'Skandinavien', cost: 200e6, factor: 0.12, months: 2, x: 32, y: 3, w: 4, h: 4 },
  { id: 'osteuropa', name: 'Osteuropa', cost: 250e6, factor: 0.2, months: 3, x: 35, y: 7, w: 5, h: 4 },
  { id: 'nordamerika', name: 'Nordamerika', cost: 1.2e9, factor: 0.9, months: 6, x: 6, y: 5, w: 14, h: 9 },
  { id: 'suedamerika', name: 'Südamerika', cost: 400e6, factor: 0.3, months: 4, x: 14, y: 17, w: 7, h: 11 },
  { id: 'japan', name: 'Japan', cost: 600e6, factor: 0.35, months: 4, x: 56, y: 9, w: 2, h: 4 },
  { id: 'china', name: 'China', cost: 800e6, factor: 0.6, months: 5, x: 46, y: 8, w: 8, h: 7 },
  { id: 'indien', name: 'Indien', cost: 500e6, factor: 0.4, months: 4, x: 43, y: 14, w: 4, h: 5 },
];

// ---------------------------------------------------------------- Nachfolge: dauerhafte Boni
export const LEGACY_KEY = 'konzern.legacy.v1';
// Vermächtnis-Baum: vier Äste, Knoten mit Stufen. cost = Punkte für Stufe 1, jede weitere Stufe kostet ein Vielfaches.
// req = Knoten, der mindestens Stufe 1 haben muss.
export const SKILL_TREE = [
  { id: 'herkunft', name: 'Herkunft', desc: 'Besserer Start in die Karriere', nodes: [
    { id: 'kapital', name: 'Familienvermögen', desc: '+3.000 DM Startkapital je Stufe', max: 5, cost: 10 },
    { id: 'aktien', name: 'Erbe', desc: '+10 KB-Aktien zum Start je Stufe', max: 5, cost: 15, req: 'kapital' },
    { id: 'ruf', name: 'Guter Name', desc: '+3 Ruf zum Start je Stufe', max: 3, cost: 15 },
    { id: 'ausstattung', name: 'Eigene Ausstattung', desc: 'Je Stufe ein Teil aus dem Bürobedarf schon zum Start am Platz', max: 3, cost: 20, req: 'ruf' },
  ] },
  { id: 'arbeit', name: 'Arbeit', desc: 'Mehr Leistung im Alltag', nodes: [
    { id: 'fleiss', name: 'Arbeitsmoral', desc: '+10 % Grundleistung je Stufe', max: 5, cost: 15 },
    { id: 'tippen', name: 'Zehnfingersystem', desc: '+10 % Punkte je Auftrag pro Stufe', max: 3, cost: 20, req: 'fleiss' },
    { id: 'projekte', name: 'Projekterfahrung', desc: '+15 % Projektleistung je Stufe', max: 3, cost: 25, req: 'tippen' },
    { id: 'fuehrung', name: 'Führungsstil', desc: '+2 Plätze im Kernteam je Stufe', max: 2, cost: 30, req: 'projekte' },
  ] },
  { id: 'finanzen', name: 'Finanzen', desc: 'Kredite, Zinsen und Reserven', nodes: [
    { id: 'kredit', name: 'Bankbeziehungen', desc: 'Kreditrahmen +50 % je Stufe', max: 3, cost: 20 },
    { id: 'zins', name: 'Beste Bonität', desc: '−1 Prozentpunkt Kreditzins je Stufe', max: 3, cost: 25, req: 'kredit' },
    { id: 'reserve', name: 'Stille Reserven', desc: '+100 Mio. DM in der Konzernkasse beim Einzug in den Vorstand, je Stufe', max: 3, cost: 25, req: 'kredit' },
    { id: 'rendite', name: 'Anlagegeschick', desc: 'Je Stufe +1 Prozentpunkt auf Anleihen und Immobilien und +10 % Gewinn der Töchter', max: 2, cost: 30, req: 'zins' },
  ] },
  { id: 'strategie', name: 'Strategie', desc: 'Berater, Krisen und Übernahmeschutz', nodes: [
    { id: 'berater', name: 'Unternehmensberater', desc: 'Schaltet das Programm BERATER frei: Empfehlungen für Wert, Krisen und Übernahmeschutz, umsetzbar per Knopfdruck', max: 1, cost: 20 },
    { id: 'fruehwarn', name: 'Frühwarnsystem', desc: 'Der Berater sieht Krisen 12 statt 6 Monate voraus. Je Stufe treffen Konjunktureinbrüche 25 % schwächer.', max: 2, cost: 25, req: 'berater' },
    { id: 'aktionaere', name: 'Treue Aktionäre', desc: '+4 % Stimmen je Stufe, die immer zu KB halten', max: 3, cost: 25, req: 'berater' },
    { id: 'boerse', name: 'Börsenliebling', desc: 'Aktienkurs dauerhaft +3 % je Stufe', max: 2, cost: 30, req: 'fruehwarn' },
  ] },
];
export const TREE_NODES = SKILL_TREE.flatMap((b) => b.nodes.map((n) => ({ ...n, branch: b.id })));
export const PERKS = TREE_NODES; // ältere Stellen im Code
export const nodeCost = (node, level) => node.cost * (level + 1);
// Bonitätsgrenze: bis dahin gibt es keinen Risikoaufschlag. Darüber steigt der Zins immer weiter, eine Obergrenze gibt es nicht.
export const CREDIT_BASE = 500e6;
// Kreditarten. spread = Aufschlag auf den Marktzins, term = Laufzeit in Monaten (0 = unbefristet),
// amort = wird in Monatsraten getilgt, fee = Gebühr bei vorzeitiger Tilgung, fixed = Zins beim Abschluss festgeschrieben
export const LOAN_TYPES = [
  { id: 'dispo', name: 'Kontokorrent', spread: 0.035, term: 0, fee: 0, fixed: false, min: 1e6,
    desc: 'Sofort da und jederzeit ohne Gebühr zurückzahlbar. Variabler Zins, der teuerste Kredit.' },
  { id: 'variabel', name: 'Variables Darlehen', spread: 0.015, term: 0, fee: 0, fixed: false, min: 10e6,
    desc: 'Zins folgt jeden Monat dem Marktzins und deiner Verschuldung. Jederzeit ohne Gebühr tilgbar.' },
  { id: 'raten', name: 'Ratenkredit 5 Jahre', spread: 0.008, term: 60, amort: true, fee: 0.01, fixed: true, min: 10e6,
    desc: 'Fester Zins für die ganze Laufzeit. Wird in 60 Monatsraten automatisch getilgt. 1 % Gebühr bei vorzeitiger Tilgung.' },
  { id: 'fest', name: 'Festzinsdarlehen 10 Jahre', spread: 0.004, term: 120, fee: 0.03, fixed: true, min: 50e6,
    desc: 'Niedriger fester Zins für zehn Jahre, Rückzahlung am Ende. 3 % Vorfälligkeitsgebühr bei früherer Tilgung.' },
  { id: 'anleihe', name: 'Unternehmensanleihe', spread: -0.003, term: 84, fee: 0.02, fixed: true, min: 500e6, minStage: 6,
    desc: 'Nur als CEO: große Summen direkt vom Kapitalmarkt, unter dem Bankzins. Fester Zins, Rückzahlung nach sieben Jahren.' },
];
// Marktzins nach Jahr (Leitzins plus übliche Bankmarge)
export const MARKET_RATES = [[1978, 0.075], [1981, 0.1], [1984, 0.07], [1988, 0.065], [1991, 0.09], [1994, 0.07], [1999, 0.05], [2001, 0.055], [2003, 0.04], [2008, 0.05], [2009, 0.025], [2013, 0.015], [2016, 0.01], [2022, 0.035], [2024, 0.04], [2026, 0.035]];
export const marketRateAt = (year) => MARKET_RATES.reduce((a, [y, r]) => (year >= y ? r : a), MARKET_RATES[0][1]);   // Kreditrahmen in DM, dazu 25 % des Börsenwerts
export const perkCost = (level, node) => (node ? nodeCost(node, level) : 15 * (level + 1));
