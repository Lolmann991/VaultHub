# Teil 1 – Technisches Konzept

> Ergebnis der Umfrage zu den technischen Aspekten (Stand: 15.12.2026).
> Dieses Dokument ist die verbindliche Grundlage, wenn das Spiel mit KI gebaut wird.
> Die Spielfunktionen stehen in [`02-spielfunktionen.md`](02-spielfunktionen.md).

## 1. Überblick

Ein Browser-Wirtschaftsspiel über ein **Telekommunikationsunternehmen**, spielbar über **GitHub Pages**.
Zentrales Element ist ein **stilisierter 3D-Planet** (Erde) als Spielkarte. Darüber liegt eine
**UI im Mix-Stil aus Tablet und Papier**.

| Bereich      | Entscheidung                                                          |
| ------------ | --------------------------------------------------------------------- |
| Sprache      | **TypeScript** (strict)                                               |
| UI-Framework | **React**                                                             |
| Build-Tool   | **Vite**                                                              |
| 3D           | **React Three Fiber** (Three.js) + `@react-three/drei`                |
| Styling      | **Tailwind CSS**                                                      |
| State        | **Zustand** + Spiellogik als reines TypeScript                        |
| Geodaten     | **Natural Earth** (gemeinfrei), mitgeliefert als TopoJSON/GeoJSON     |
| Speichern    | Lokal im Browser, mehrere Speicherplätze, Export/Import als Datei     |
| Zielgeräte   | **Desktop zuerst** (Maus + Tastatur)                                  |
| Spielsprache | **Deutsch**, über i18n übersetzbar                                    |
| Codequalität | **ESLint + Prettier**, **Vitest** für Unit-Tests                      |
| Assets       | **Icon-Bibliothek** (Lucide) + **per Code erzeugte** Grafiken/Modelle |
| Sound        | vorerst **keiner**                                                    |
| Deployment   | GitHub Pages: **Deploy from a branch → `main` / Ordner `/docs`**      |

## 2. Darstellung

### 2.1 Der Planet (3D-Karte)

- Umsetzung mit **React Three Fiber**: Kugel mit Kamera-Steuerung (Drehen, Zoomen) über `OrbitControls` aus drei.
- **Stilisierter Look**: klare Flächenfarben, keine fotorealistischen Satellitentexturen.
- Eingezeichnet werden:
  - **Kontinente** und **Ländergrenzen**
  - **Bundesländer / Provinzen** (Admin-1-Ebene)
  - **Städte** (mit Einwohnerzahl als Grundlage für Kundenpotenzial)
- **Detailstufen je nach Zoom (LOD)**: Weit weg sind nur Kontinente und Länder zu sehen. Beim Heranzoomen
  kommen Bundesländer, kleinere Städte und Beschriftungen dazu.
- Länder, Regionen und Städte sind **anklickbar** (Raycasting). Ein Klick öffnet die passende Info in der UI.
- Spielobjekte wie Funkmasten, Glasfaserleitungen, Rechenzentren oder Satelliten werden als **einfache, per Code
  erzeugte 3D-Modelle** (Three.js-Geometrien) bzw. Linien/Bögen auf der Kugel dargestellt.

### 2.2 UI-Stil: Mischung aus Tablet und Papier

- **Tablet / Firmen-Gerät** für das Tagesgeschäft, z. B. Netzausbau, Finanzen, Nachrichten/Mails, Statistiken.
  Aufgebaut wie Apps auf einem Tablet.
- **Papier** für „offizielle“ Dinge, z. B. Verträge, Lizenzen, Quartals- und Jahresberichte, Ereignisse.
  Dargestellt als Akten, Notizzettel oder Klemmbretter mit Stempeln.
- Alles wird mit **Tailwind CSS** umgesetzt, Papier- und Tablet-Optik per CSS/SVG (Texturen, Schatten,
  Rahmen, ggf. Handschrift-Font). Es gibt **keine** Bilddateien mit unklarer Lizenz.
- Die UI liegt als HTML-Overlay **über** dem 3D-Canvas, nicht im Canvas selbst.

## 3. Architektur

### 3.1 Trennung von Logik und Darstellung

```
┌──────────────────────────┐
│  React UI (Tablet/Papier)│  ← liest State, löst Aktionen aus
├──────────────────────────┤
│  R3F-Szene (Planet)      │  ← liest State, löst Aktionen aus
├──────────────────────────┤
│  Zustand-Store           │  ← hält den Spielzustand, ruft die Logik auf
├──────────────────────────┤
│  Spiellogik (reines TS)  │  ← ohne React und ohne DOM, voll testbar
└──────────────────────────┘
```

- **Spiellogik** (`src/game/`) besteht aus **reinen Funktionen**, z. B. `tick(state, dt) → state`.
  Sie hat keinen Zugriff auf React, DOM, `Math.random()` direkt oder `Date.now()`.
- **Zufall** läuft über einen **seedbaren Zufallsgenerator**, damit Spielverläufe reproduzierbar und testbar sind.
- **Spieldaten / Balancing** (Preise, Kosten, Technologien, Ereignisse) liegen in eigenen Datendateien
  (`src/game/data/`) und **nicht** verstreut im Code.
- Der **Zustand-Store** (`src/store/`) verbindet Logik und UI. Komponenten lesen über Selektoren,
  damit nicht unnötig neu gerendert wird.

### 3.2 Vorgeschlagene Ordnerstruktur

```
bussinessgame/
├── konzept/            # Konzeptdokumente (diese Datei, Spielfunktionen …)
├── docs/               # ⚠ GEBAUTES SPIEL für GitHub Pages – nicht von Hand bearbeiten
├── public/             # statische Dateien (Geodaten, Fonts, .nojekyll)
│   └── geo/            # aufbereitete Natural-Earth-Daten (TopoJSON)
├── scripts/            # Hilfsskripte, z. B. Geodaten herunterladen und vereinfachen
├── src/
│   ├── game/           # reine Spiellogik (TS, ohne React)
│   │   ├── data/       # Balancing- und Inhaltsdaten
│   │   └── __tests__/  # Vitest-Tests
│   ├── store/          # Zustand-Stores
│   ├── globe/          # R3F-Komponenten für den Planeten
│   ├── ui/
│   │   ├── tablet/     # Tablet-Oberfläche und „Apps“
│   │   ├── paper/      # Papier-Elemente (Verträge, Berichte)
│   │   └── common/     # gemeinsame Komponenten
│   ├── i18n/           # Übersetzungen (de.json, später en.json …)
│   ├── save/           # Speichern, Laden, Export/Import
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── vite.config.ts
├── tailwind / eslint / prettier / tsconfig-Konfiguration
└── package.json
```

## 4. Geodaten (Natural Earth)

- Quelle: [Natural Earth](https://www.naturalearthdata.com/), **gemeinfrei (Public Domain)**.
- Benötigte Datensätze:
  - `admin_0_countries`: Länder (und daraus abgeleitet die Kontinente)
  - `admin_1_states_provinces`: Bundesländer und Provinzen
  - `populated_places`: große Städte (nur als grobe Weltübersicht)
- **Ergänzung GeoNames für Städte:** Das Spiel nutzt **alle Städte ab ca. 10.000 Einwohnern**
  (siehe Spielfunktionen). Natural Earth enthält davon nur einen Teil. Deshalb kommen die Städte aus
  [GeoNames](https://www.geonames.org/) (`cities15000` bzw. `cities5000`, gefiltert auf ≥ 10.000 EW).
  Lizenz: **CC BY 4.0**, die Quelle muss im Spiel genannt werden (z. B. unter „Credits“).
  Die Städte werden **pro Region** in eigene Dateien aufgeteilt und erst bei Freischaltung geladen.
- Das Skript `scripts/build-geo.mjs` (`npm run geo`) lädt die Daten herunter, **vereinfacht** sie mit `mapshaper`
  und speichert sie in `public/geo/`:
  - `world.json`: Länder (TopoJSON, Natural Earth 1:50m), ca. 250 KB
  - `de-states.json`: Bundesländer (TopoJSON, Natural Earth 1:10m), ca. 20 KB
  - `cities-de.json`: Städte in Deutschland ab 10.000 EW (GeoNames), ca. 140 KB
  - `cities-eu.json`: Städte im restlichen Europa ab 10.000 EW, ca. 400 KB (geladen ab Phase Europa)
  - `cities-world.json`: Städte im Rest der Welt ab 10.000 EW, ca. 1 MB (geladen ab Phase Welt)
  - `src/game/data/countries.generated.ts`: je Land die Zone (`eu`/`world`, aus dem Natural-Earth-Kontinent) und
    die Kaufkraft `priceIndex` = √(BIP je Kopf / Deutschland), begrenzt auf 0,25–1,3 (nicht von Hand bearbeiten)
  - Natural Earth wird über das offizielle GitHub-Repo `nvkelso/natural-earth-vector` geladen, GeoNames über
    das npm-Paket `all-the-cities`. Die Rohdaten liegen zwischengespeichert in `scripts/.cache/` (nicht im Repo).
- **Dateigröße im Blick behalten.** Admin-1-Daten in voller Auflösung sind sehr groß. Ziel: Geodaten
  insgesamt möglichst **unter ca. 5 MB**. Länder können grob bleiben, Bundesländer werden stark vereinfacht und
  **erst beim Heranzoomen nachgeladen** (Lazy Loading).
- Umrechnung Längen-/Breitengrad → 3D-Kugelkoordinaten erfolgt zentral in `src/globe/coords.ts`.

### 4.1 Umsetzung des Globus (Stand Meilenstein 2)

- **Welt-Textur** (4096×2048) wird zur Laufzeit per Canvas und `d3-geo` aus den Länderdaten gezeichnet,
  Länder sind nach Kontinent eingefärbt.
- **Detail-Textur für Deutschland** (2048 px breit) liegt als Kugel-Ausschnitt knapp über dem Planeten.
  So sind die Bundesländer auch nah herangezoomt scharf. Weitere Regionen bekommen später eigene Ausschnitte.
- **Grenzen** (Küsten, Länder, Bundesländer) sind echte 3D-Linien und deshalb in jeder Zoomstufe scharf.
- **Städte** sind Instanzen einer Kugel (ein Draw-Call). Ihre Größe passt sich der Zoomstufe an, und sie sind anklickbar.
- **Beschriftungen** sind DOM-Elemente über dem Canvas (`GlobeLabels`). Sie werden in jedem Frame projiziert und
  ausgeblendet, wenn sie hinter dem Horizont liegen, sich überlappen oder nicht zur Zoomstufe passen.
- **Detailstufen** stehen in `src/globe/globeView.ts` (`LOD`).
- Der Globus wird als eigener Chunk nachgeladen (`React.lazy`), weil Three.js groß ist.

### 4.2 Netz-Simulation (Stand Meilenstein 4, ergänzt in 7)

- Logik in `src/game/network/` (rein, getestet), Werte in `src/game/data/network.ts`.
- **Statische Weltdaten** (Städte) kommen als `GameWorld`-Parameter in die Logik und werden **nicht** gespeichert.
- **Einwohner einer Stadt** sind gleichmäßig auf eine Kreisfläche verteilt (Radius ≈ 0,011 · √Einwohner km).
  Die Abdeckung wird mit 61 festen Stichprobenpunkten je Stadt berechnet. Überlappende Funkkreise werden dabei nicht doppelt gezählt.
- **Online** ist ein Mast nur mit vollständiger Kette Mast → Kabel → Umleitknoten → Kabel → Rechenzentrum.
  `linkStatus()` nennt das erste fehlende Glied, damit das Info-Panel den Grund anzeigen kann.
- **Kunden je Stadt** wachsen täglich in Richtung Ziel = erreichbare Einwohner × Nachfrage. Begrenzt wird das Ziel
  durch die Mast-Kapazität, die anteilig auf die abgedeckten Städte verteilt wird, und die Kapazität der Rechenzentren.
- **Abgeleitete Werte** (`network.derived`) werden nur nach Netzänderungen neu berechnet (`recomputeNetwork`).
- **Ab Meilenstein 7:** Ein Ortsnetz (`network.homes`, Art `home`) hängt per Kabel an einem Umleitknoten oder direkt
  am Rechenzentrum. Ein Umleitknoten nimmt höchstens 6 Anschlüsse auf (Masten und Ortsnetze zusammen).
  Rechenzentren haben Ausbaustufen 1–5 (Ports 25.000 bis 500.000, dazu steigende Wartung). Während eines Ausbaus
  läuft die alte Stufe weiter.
- Ländliche Bevölkerung zwischen den Städten ist noch nicht modelliert (folgt später, z. B. für Satelliten).

### 4.3 Mobilfunktarife und Nachfrage (Stand Meilenstein 5)

- Logik in `src/game/mobile/` (rein, getestet): `pricing.ts` (Marktwert, Attraktivität, Nachfrage), `demand.ts`
  (Kundenentwicklung), `satisfaction.ts` (Zufriedenheit). Werte in `src/game/data/tariffs.ts`. Spielstand: `GameState.mobile`
  (Tarife sowie Kunden je Stadt und Tarif).
- **Marktwert** eines Tarifs: Grundwert plus logarithmischer Wert für Minuten, SMS und Daten. Daten zählen nur so viel,
  wie die nutzbare Netzgeneration hergibt: das Minimum aus Tarif-Grenze und Netz der Stadt (2G nur 10 %).
- **Attraktivität** = exp(−3 · (Preis/Marktwert − 1)) × Prepaid-Bonus × Laufzeit-Abschlag. Die Konkurrenz hat
  Attraktivität 1.
- **Nachfrage** (Logit): eigene Attraktivität = bester Tarif + 25 % der übrigen. Der Marktanteil ist
  0,6 · eigen / (eigen + 1). Die Kunden verteilen sich im Verhältnis der Attraktivität auf die Tarife.
- **Kunden je Stadt und Tarif** bewegen sich täglich zum Ziel (Details in 4.4). Eingestellte Tarife werben keine
  Neukunden mehr; ihre Kunden wechseln zu eigenen Tarifen mit Bedarf.
- **Einnahmen** = Kundentage × Preis / Tage im Monat; Prepaid bringt 75 % des Preises.

### 4.4 Kunden und Zufriedenheit (Stand Meilenstein 6)

- **Marktpreis:** `GameState.market.priceIndex` je Land (Deutschland = 1) skaliert den Marktwert aller Tarife.
  Ereignisse können ihn später ändern. Werte: `src/game/data/market.ts`.
- **Ziel je Stadt** = Einwohner × Abdeckung × Nachfrage × Image-Faktor, begrenzt auf 105 % der Kapazität von Masten
  (Stadtanteil) und Rechenzentren. Kunden nähern sich dem Ziel mit 4 % der Lücke pro Tag.
- **Zufriedenheit je Stadt und Tarif** (0–1) = 45 % Preisnote + 40 % Netznote + 15 % Image:
  - Preisnote aus Preis / Marktpreis (1 bis 70 %, darunter linear).
  - Netznote = Technik × Auslastung. Technik: Datenhunger des Tarifs gegen die Netzgeneration. Auslastung: ab 95 %
    sinkt die Note, bei 125 % ist sie 0.
  - Die Stadtnote ist nach Kunden gewichtet und wird täglich in `mobile.cities` gespeichert (mit Auslastung).
- **Kündigungen** pro Tag = Kunden × (0,03 % + 1,2 % × (1 − Zufriedenheit)²) × Laufzeit-Faktor, dazu Abwanderung,
  wenn ein Tarif mehr Kunden hat als sein Ziel. Wer einen eigenen Tarif verlässt, wechselt zuerst in eigene Tarife
  mit Bedarf. Diese Wechsel zählen nicht als Kündigung.
- **Monatsstatistik** (`mobile.month`): Neukunden, Kündigungen je Grund (nach Fehlbetrag der Teilnoten verteilt),
  Wechsel. Sie geht in den Monatsbericht (`report.customers`) und wird danach zurückgesetzt.
- **Image** (`GameState.image`, Start 0,5) nähert sich monatlich um 20 % der Zufriedenheit an. Es beeinflusst Neukunden
  (Faktor 0,75–1,25) und die Zufriedenheit. Marketing (Meilenstein 12) hebt es an.
- **Warnungen zum Monatsende:** überlastete Städte (Auslastung > 100 %) und Zufriedenheit unter 50 %.
- **Kunden werden als Kommazahl geführt** (gleichmäßige Raten); die Anzeige rundet. Unter 0,5 Kunden fällt ein
  schrumpfender Tarif in einer Stadt weg.

### 4.5 Heiminternet (Stand Meilenstein 7)

- Logik in `src/game/home/` (Tarife, Preise, Nachfrage) und `src/game/network/homeBuild.ts` (Ausbau). Werte stehen in
  `src/game/data/home.ts`, der Spielstand in `GameState.home`. Die gemeinsame Kundenlogik beider Sparten liegt in
  `src/game/customers/`: `satisfaction.ts` (Noten, Kündigungsrate), `flow.ts` (Kündigen, Wechseln, Wachsen je
  Stadt), `capacity.ts` (Rechenzentrum-Anteil) und `types.ts`.
- **Ausbau je ganzer Stadt:** Spieler wählen Technik und Ausbaugrad (50/75/100 % der Haushalte; Haushalte =
  Einwohner / 2).
  - Kosten = Haushalte × Grad × Kosten je Haushalt: DSL 3 €, VDSL 25 €, Kabel 100 €, Glasfaser 300 €.
  - Bauzeit = Grundzeit + Haushalte / Tagesleistung.
  - Ein Upgrade auf eine bessere Technik baut alle angeschlossenen Haushalte neu. Bei gleicher Technik zahlt man
    nur den zusätzlichen Grad. Bis zum Abschluss läuft der alte Stand weiter.
  - Ohne Forschung ist nur DSL verfügbar. VDSL, Kabel und Glasfaser schaltet die Forschung frei (Abschnitt 4.6).
- **Online** ist ein Ortsnetz mit Kabel zum Rechenzentrum, direkt oder über einen Umleitknoten mit Anbindung.
- **Tarife** (`home.tariffs`) haben folgende Felder: Grundgebühr, Geschwindigkeit, Telefon-Flat, TV, Laufzeit,
  Einrichtungsgebühr, Routermiete und Kombi-Rabatt. Ein Tarif ist nur buchbar, wenn die Leitung der Stadt die
  Geschwindigkeit schafft.
  - Marktpreis = 20 € + 6 € × log2(1 + Mbit/16) + Telefon 3 € + TV 8 €, mal Preisindex.
  - Effektivpreis = Grundgebühr + Router − Kombi-Rabatt × Kombi-Anteil + Einrichtung / 24.
  - Kombi-Anteil = 1 − (1 − Mobilfunkkunden / Einwohner)².
- **Nachfrage:** Ziel je Stadt = angeschlossene Haushalte × Abschlussquote × Image-Faktor. Die Abschlussquote ist
  0,5 · eigen / (eigen + 1), mit Attraktivität wie im Mobilfunk. Die Zufriedenheit folgt derselben Formel (Technik-Note:
  DSL 0,7 … Glasfaser 1). Ohne Anbindung kündigen die Kunden doppelt so schnell.
- **Rechenzentrum-Kapazität** teilen sich beide Sparten. `tick.ts` berechnet einmal am Tag `dataCenterShare()` aus
  Kunden und Zielen beider Sparten:
  - Last = Kunden / Ports.
  - Skalierung = Ziele werden auf 105 % der Ports gekürzt.
  - Mobilfunk und Heiminternet verwenden dieselbe Last für die Auslastungs-Note.
- **Buchungen:**
  - Kategorie `homeTariffs`: Grundgebühr, Router und Einrichtungsgebühren der Neukunden.
  - Kategorie `lineRental` (Leitungsmiete): je Kunde und Monat DSL 12 €, VDSL 14 €, Kabel 3 €, Glasfaser 1 €. Alte
    Technik ist billig im Bau, aber teuer im Betrieb.
  - Wartung je angeschlossenem Haushalt: DSL 0,05 € bis Glasfaser 0,20 €.
- **Anzeige:**
  - Tarife- und Kunden-App mit Umschalter Mobilfunk/Heiminternet (`uiStore.segment`).
  - Globus-Ansicht „Internet“ (Farbe nach Technik). Zufriedenheit und Auslastung zeigen je Stadt den schlechteren
    Wert beider Sparten.
  - Im Monatsbericht steht `report.homeCustomers`.

### 4.6 Forschung (Stand Meilenstein 9)

- Logik in `src/game/research.ts`, Werte (Baum, Kosten, Budgetstufen, Grundtechnik) in `src/game/data/research.ts`,
  der Spielstand in `GameState.research` = `{budget, queue, progress, done, spent}`.
- **Budget und Warteschlange:** Spieler wählen ein Monatsbudget (Aus, 25 000 € … 400 000 €) und reihen bis zu sechs
  Projekte ein. Ein Projekt darf in die Schlange, wenn seine Voraussetzungen erforscht oder vor ihm eingereiht sind.
  - Pro Tag fließt `budget / Tage im Monat` in das erste Projekt; ein Rest geht an das nächste.
  - Geld fließt nur, solange die Schlange nicht leer ist. Gebucht wird es am Monatsende als Posten `research`
    (`monthlyItems()` in `tick.ts`); `research.spent` wird in `closeMonth` zurückgesetzt.
  - Entfernen eines Projekts entfernt auch eingereihte Projekte, die darauf aufbauen. Investiertes Geld bleibt in
    `progress` erhalten.
- **Wirkung über `network.tech`:** Was erforscht ist, steht als abgeleiteter Wert `NetworkTech` im Netz
  (`techOf(done, extras)` in `src/game/network/tech.ts`): erlaubte Mastgenerationen, Ortsnetz-Techniken, höchste
  Rechenzentrum-Stufe sowie Faktoren für Mastkapazität, Kabelkosten, Bauzeit und Wartung. Die Netzfunktionen lesen nur
  `net.tech`; ist eine Technik nicht dabei, melden sie `needsResearch`. Nach jedem Abschluss wird `tech` neu gesetzt und
  `recomputeNetwork()` aufgerufen.
- **Mast-Aufrüstung:** `upgradeMast()` kostet 70 % des Preises der neuen Generation und dauert deren Bauzeit
  (× Bauzeit-Faktor). Bis zum Abschluss funkt der Mast mit der alten Generation (`mast.upgrade`).
- Satellit und Automatik stehen im Baum, beide mit `minPhase` (Status `region`): Satelliten ab Europa,
  Upgrade-Automatik und Auslandsausbau ab Europa. Freigeschaltete Automatik steht in `net.tech.features`.
- **Anzeige:** Forschungs-App (breiteres Fenster) mit Budget, aktuellem Projekt, Warteschlange und Baum je Zweig;
  Generationswahl im Netzausbau; Aufrüsten im Infofeld eines Masts.
- Spielstand-Version 3; die Migration von v2 setzt `research.done` passend zu schon gebauten
  Rechenzentrum-Stufen 4 und 5.

### 4.7 Kredite und Förderung (Stand Meilenstein 10)

- Logik in `src/game/banking/` (`loans.ts`, `subsidies.ts`, `types.ts`), Werte in `src/game/data/finance.ts`, der
  Spielstand in `GameState.finance` = `{nextId, loans, grants, subsidyYear, subsidyUsed}`.
- **Buchhaltung:** neue Kategorie `loans` (Auszahlung +, Tilgung −). Sie zählt als Finanzierung, nicht als Einnahme
  oder Ausgabe: `ledgerTotals()` liefert `income`/`expenses`/`operating` ohne `loans` und `net` als
  Kontoveränderung. Der Monatsbericht zeigt das Betriebsergebnis getrennt, die TopBar das Betriebsergebnis.
  Zinsen und Sondertilgungsgebühren laufen über `interest`, Förderung über `subsidies`.
- **Kreditrahmen** = 500 000 € + 50 % Firmenwert (`networkValue()`: Baukosten aller Anlagen) + 12 × Ø
  Tarifeinnahmen der letzten 3 Monate − Restschuld. Höchstens 5 Kredite.
- **Zins** = Grundzins je Laufzeit (1/3/5/10 Jahre: 4/5/6/7 %) + bis 3 % je nach Auslastung des Rahmens nach dem
  Kredit + 2 %, wenn das Konto im Minus war. Fest über die Laufzeit.
- **Raten:** Annuität (`annuity()`), am Monatsende in `monthlyItems()` (Zinsen und Tilgung aus `loanMonth()`),
  `closeMonth()` übernimmt die neuen Restschulden. Im ersten Monat Zinsen nur ab Auszahlungstag. Sondertilgung
  jederzeit gegen 1 % Gebühr; die Laufzeit bleibt, die Rate sinkt. `MonthlyReport.debt` hält die Restschuld fest.
- **Förderung:** Breitband (neues Ortsnetz oder Umstieg von DSL) und Mobilfunk (Stadt unter 50 % Abdeckung), nur
  für Städte bis 50 000 Einwohner in freigeschalteten Regionen (`isCityUnlocked()`).
  - Antrag in der Kartenauskunft → nach 14 Tagen Bescheid (`advanceSubsidies()` täglich nach dem Datumswechsel).
    Abgelehnt wird, wenn die Stadt nicht mehr förderfähig ist (z. B. vor dem Bescheid gebaut) oder der Jahrestopf leer
    ist. Höchstens 3 offene Anträge je Programm.
  - Bewilligt gilt 180 Tage. Gebaut wird normal; danach ruft der Store `claimMastSubsidy()` bzw.
    `claimHomeSubsidy()` auf (Anteil 50 %, Höchstbetrag je Stadt, Rest des Jahrestopfs). `buildHome()` gibt dafür
    `cost` zurück.
  - Jahrestöpfe werden im Monatsabschluss zum Jahreswechsel aufgefüllt (`refreshSubsidyYear()`).
- **Anzeige:** Finanz-App mit Reitern Übersicht / Kredite / Förderung. Kreditvertrag (`loanOffer` zum
  Unterschreiben, `loan` danach) und Förderbescheid (`grant`, erscheint automatisch) liegen als Papier auf dem Tisch.
- Spielstand-Version 4; die Migration von v3 legt einen leeren `finance`-Stand an und ergänzt `debt: 0` in alten
  Berichten.

### 4.8 Regionen (Stand Meilenstein 11)

- Phasen Niedersachsen → Deutschland → Europa → Welt. Werte in `src/game/data/regions.ts`
  (`REGION_SETTINGS.unlockShare` = 0,9, Kameraziele je Phase), Logik in `src/game/regions.ts`, Spielstand in
  `GameState.regions` = `{phase, unlockedDay}`.
- **Zugehörigkeit:** `phaseOfArea()` ordnet ein Gebiet zu (DE-NI → Niedersachsen, übrige DE-* → Deutschland, Länder
  mit Zone `eu` → Europa, sonst Welt). `isCityUnlocked(city, phase)` ist die einzige Prüfung für Bauen, Förderung,
  Anzeige und Versorgung. Freigeschaltete Regionen bleiben bespielbar; die Prozente zählen kumulativ über alle
  freigeschalteten Gebiete.
- **Versorgung:** je Stadt Einwohner × min(Mobilfunk-Abdeckung, Heiminternet-Ausbaugrad bei fertigem, verbundenem
  Ortsnetz). `regionSupply()` summiert über die Städte der aktuellen Phase. **Landbevölkerung zwischen den Städten
  ist noch nicht berücksichtigt** – gezählt werden nur Städte ab 10 000 Einwohnern.
- **Freischaltung:** `advanceRegions()` prüft täglich nach den Förderbescheiden. Ab 90 % geht es eine Phase weiter
  (Nachricht `regionUnlocked`, Lizenzurkunde als Papier, Spiel pausiert). Damit nicht mit unvollständigen Daten
  gerechnet wird, prüft `worldCovers()`, ob die Städte der Phase geladen sind; bis dahin hält der Store den Tick an.
- **Laden:** Der Geo-Store lädt beim Phasenwechsel `cities-eu.json` bzw. `cities-world.json` nach und übergibt sie
  als `GameWorld.cities` (`loadedPhase` merkt den Stand).
- **Performance:** Bei bis zu 30 000 Städten sucht `recomputeNetwork()` Masten über ein 1°-Raster (`mastGrid()`)
  statt alle Paare zu prüfen. Auf dem Globus haben fremde Städte erst ab 100 000 Einwohnern ein Namensschild.
- **Kaufkraft:** `priceIndexFor()` nimmt den Marktwert aus `GameState.market`, sonst `COUNTRY_DATA[iso].priceIndex`.
- Spielstand-Version 5; die Migration von v4 startet in Phase Niedersachsen.

### 4.9 Satelliten, Partner, Marketing, Ereignisse (Stand Meilenstein 12)

- **Technik-Stand:** Alles, was Kosten, Bauzeiten oder erlaubte Technik ändert, wirkt über `network.tech`.
  - `techOf(done, {partners, licenses, modifiers})` rechnet Forschung, Partnerverträge, Lizenzen und Ereignis-Faktoren
    zusammen. `techForState(state)` holt die Teile aus dem Spielstand.
  - `refreshTech(state, world)` in `src/game/techState.ts` setzt `tech` neu und ruft `recomputeNetwork()` auf. Es
    muss nach jeder Änderung an Forschung, Verträgen, Lizenzen oder Ereignis-Faktoren laufen.
  - Bauarten (`BUILD_KINDS`: mast, node, dataCenter, home, cable, satellite) haben eigene Kosten- und Zeitfaktoren
    (`tech.costs`, `tech.times`). Gerechnet wird nur mit `scaledCost()` und `scaledDays()`.
- **Satelliten** (`src/game/network/satellites.ts`, Werte in `src/game/data/satellites.ts`):
  - Forschung „Raketenstart“ (S1) und „Satellit 2“ (S2), beide erst ab Europa.
  - Start überall auf der Erde, auch über dem Meer. Es gibt keine Regionsprüfung, weil der Satellit gerade für
    entlegene Flächen gedacht ist. Bauzeit 60 bzw. 75 Tage, danach im Orbit.
  - Ein Satellit ist online, wenn es eine **Bodenstation** gibt (irgendein fertiges Rechenzentrum); es braucht kein
    Kabel.
  - **Abdeckung:** In `recomputeNetwork()` nach den Masten. Satelliten versorgen nur die Einwohner, die Masten nicht
    erreichen, mit Kapazität × 3 Personen; reicht sie nicht, wird anteilig verteilt (`satelliteShares()`). Sie zählen
    zur Mobilfunk-Abdeckung (Generation des Modells), nicht zum Heiminternet.
  - `derived.satelliteSurface` schätzt den ausgeleuchteten Anteil der Erdoberfläche über eine Fibonacci-Kugel.
  - Auf dem Globus (`src/globe/SatelliteLayer.tsx`) zeigt jeder Satellit einen Abdeckungsring und eine geneigte
    Umlaufbahn. Das Modell selbst ist nur aus der Ferne sichtbar.
- **Partner** (`src/game/partners.ts`, Werte in `src/game/data/partners.ts`; alle Firmen sind erfunden):
  - Feste Monatsgebühr in `monthlyItems()` (Kategorie `partners`; im ersten Monat anteilig ab Vertragstag).
  - Plätze je Region: 2/3/4/5. Manche Partner gibt es erst ab Deutschland oder Europa, OrbitalLaunch nur mit
    erforschten Satelliten.
  - Kündigen ist jederzeit möglich. Vor Ende der Mindestlaufzeit (6 Monate) kostet es die restlichen Monatsgebühren
    als Strafe. Der Vertrag liegt als Papier auf dem Tisch (`partner`).
- **Marketing** (`src/game/marketing.ts`, Werte in `src/game/data/marketing.ts`):
  - Kampagne = Werbeform × Gebiet (freigeschaltetes Bundesland oder Land) × Laufzeit 2–12 Wochen.
  - Kosten je Woche: Einwohner in Millionen × Preis, mindestens ein Sockelbetrag; sofort gebucht unter `marketing`.
    WerbeWerk senkt den Preis.
  - Wirkung:
    - Die Nachfrage im Gebiet steigt über `ctx.boost` in Mobilfunk- und Heiminternet-Nachfrage. Bundesland und Land
      werden zusammengezählt, höchstens +35 %.
    - Das Image steigt täglich, gewichtet mit dem Kundenanteil im Gebiet.
  - Höchstens 3 Kampagnen gleichzeitig.
- **Ereignisse** (`src/game/events.ts`, Werte in `src/game/data/events.ts`):
  - Ab Tag 60 täglich mit 1/30 Wahrscheinlichkeit, mindestens 25 Tage Abstand. Gewürfelt wird nur mit `state.rng`.
  - Arten:
    - Wachstum: Neubaugebiet, Landflucht.
    - Markt: Preiskampf, Preisanstieg, Strompreise, Streaming-Boom, Wirtschaftskrise.
    - Politik: Förderprogramm, Genehmigungsstau.
  - Zeitlich begrenzte Wirkungen stehen in `events.modifiers` (Wartung, Nachfrage, Bauzeit) und laufen über
    `refreshTech` bzw. `eventDemandFactor()`.
  - Wachstum ändert die Einwohnerzahl über `events.growth` (Faktor je Stadt, 0,8–1,5):
    - `worldWithGrowth(baseWorld, growth)` erzeugt die wirksame Welt (zwischengespeichert).
    - Der Store hält `baseWorld` (wie geladen) und `world` (gewachsen, für Oberfläche und Aktionen).
    - `advanceDay()` bekommt immer die **Basiswelt** und wendet das Wachstum selbst an.
  - Politische Schreiben und Auktionsergebnisse kommen als Papier (`event`), Marktereignisse als Nachricht.
- **Frequenzauktion:** 5G-Masten brauchen eine Lizenz.
  - Fehlt sie, entfernt `techOf()` 5G aus den Mastgenerationen und listet es in `tech.missingLicenses`; Bauen meldet
    `needsLicense`.
  - Nach 4G wird eine Auktion angekündigt; das Spiel hält an, und der Bieterbogen liegt als Papier (`auction`) auf
    dem Tisch. Es gibt drei Gebotsstufen mit steigender Chance.
  - Nach 30 Tagen wird gewürfelt. Gezahlt wird nur bei Zuschlag (Kategorie `licenses`). Ohne Zuschlag gibt es nach
    180 Tagen eine neue Runde.
- Spielstand-Version 6. Die Migration von v5:
  - legt leere Partner-, Marketing- und Ereignis-Stände an;
  - vergibt die 5G-Lizenz, wenn 5G schon erforscht war;
  - ergänzt `network.satellites` und `finance.subsidyBonus` und rechnet `tech` neu.

### 4.10 Auslandsausbau und Upgrade-Automatik (Stand Meilenstein 13)

- **Auslandsausbau** (`src/game/abroad.ts`, Abdeckung in `src/game/network/managed.ts`, Werte in
  `src/game/data/automation.ts`):
  - Freigeschaltet mit der Forschung „Automatischer Auslandsausbau“ (ab Phase Europa, `ABROAD.unlockPhase`).
    Möglich für jedes Land der freigeschalteten Regionen außer Deutschland, höchstens 10 gleichzeitig im Bau.
  - **Angebot** (`abroadQuote()`): gerechnet wie der eigene Bau, mit der besten erforschten Mastgeneration und gewählter
    Heiminternet-Technik:
    - Masten für 30 % der Einwohner (erwartete Kunden), Ortsnetze für 90 % der Haushalte, Rechenzentren je Kunde;
    - Partner-Rabatte wirken (`scaledCost()`), +20 % Aufschlag für den Generalunternehmer;
    - Lohnkosten folgen der Kaufkraft (Faktor 0,4 + 0,6 × Preisindex);
    - schon selbst versorgte Anteile werden abgezogen.
    - Bauzeit 4 Monate + 2,5 Monate je 10 Mio. Einwohner, höchstens 36 Monate. Die Monatsrate ist Gesamtpreis /
      Monate; die Betriebskosten betragen 0,4 % des Preises pro Monat.
    - Die geschätzten Einnahmen rechnen mit den heutigen Tarifen, dem Preisindex des Landes und dem Image.
  - **Ablauf:** Der Vertrag liegt als Papier auf dem Tisch (`abroad`). `advanceAbroad()` rückt täglich den
    Fortschritt vor und rechnet die Rate (im Bau) und den Betrieb (anteilig nach Fortschritt) in
    `automation.abroadDue` an. Gebucht wird am Monatsende unter `abroad`. Angehalten ruht die Rate, der Betrieb
    läuft weiter. `recomputeNetwork()` läuft nur alle 2 % Fortschritt.
  - **Abdeckung:** Der Fortschritt ist der Anteil der Einwohner des Landes; die größten Städte kommen zuerst
    (`managedCities()`). Versorgte Städte bekommen 95 % Mobilfunk (Generation laut Vertrag) und 90 % Heiminternet
    (Technik laut Vertrag) mit eigener Kapazität. Die Kapazität kommt auch zu `dataCenterCapacity` dazu.
    - `derived.managedHomes` sind gedachte Ortsnetze: `onlineHomeAreas()` liefert sie mit ID −Stadt-ID.
      `supplyOf()`/`citySupply()` zählen sie mit.
    - Kunden, Zufriedenheit und Einnahmen laufen damit wie im eigenen Netz.
    - Die Technik bleibt auf dem Stand des Vertrags.
  - **Anzeige:** Ausland-App mit Länderliste (Suche; sortierbar nach Einwohnern, Kosten, Ertrag, Amortisation) und
    laufenden Aufträgen. Auf dem Globus sind Länder im Bau gelb und bekommen türkise Streifen, die mit dem
    Fortschritt breiter werden (in 10-%-Schritten neu gezeichnet); fertige Länder sind türkis.
- **Upgrade-Automatik** (`src/game/automation.ts`): ab Europa erforschbar, eingestellt im Netzausbau.
  - Einstellungen: Monatsbudget (Aus … 2,5 Mio. €), Zielgeneration der Masten und Zieltechnik der Ortsnetze.
    5G hat einen kleineren Funkradius, deshalb ist das Ziel wählbar.
  - `advanceAutoUpgrade()` beauftragt täglich höchstens 8 Upgrades, die älteste Technik zuerst, Masten und
    Ortsnetze abwechselnd. Bezahlt wird über die normalen Baufunktionen (Kategorie `construction`). Monatsbudget
    und Rücklage (100 000 €) werden eingehalten.
  - Automatische Upgrades tragen `upgrade.auto` und erzeugen keine Einzelmeldung. Zum Monatsende gibt es eine
    Zusammenfassung (`autoUpgradeMonth`). Die Gebühr von 15 000 € pro Monat wird unter `automation` gebucht.
- Spielstand-Version 7. Die Migration von v6 ergänzt `network.abroad`, `tech.features`, `derived.managedHomes` und
  `automation`.

### 4.11 Börse, Sieg und Feinschliff (Stand Meilenstein 14)

- **Investoren und Börse** (`src/game/equity.ts`, Werte in `src/game/data/equity.ts`):
  - **Firmenwert** (`companyValue()`): Anlagen (Baukosten inkl. Satelliten und Auslandsausbau) × 0,7 +
    Ø Betriebsergebnis der letzten 3 Monate × 36 (nur bei Gewinn) + Kontostand − Restschuld.
  - Die Firma startet mit 10 Mio. Aktien, alle beim Spieler. Neue Aktien verwässern alle Anteile. Der Spieler muss
    mindestens 51 % behalten.
  - **Investoren** (fiktiv, `INVESTORS`): je ein Angebot ab einem Mindest-Firmenwert, mit Anteil und Abschlag. Der
    Beteiligungsvertrag liegt als Papier auf dem Tisch (`investor`). Nach jeder Kapitalmaßnahme gilt eine Sperrfrist
    von 180 Tagen.
  - **Börsengang** (`goPublic()`): ab Region Deutschland und 100 Mio. € Firmenwert. Anteil neuer Aktien wählbar
    (10/25/40 %), Ausgabepreis 10 % unter dem fairen Preis, 5 % Bankgebühr. Papier `ipo`.
  - **Kurs:** fairer Preis (Firmenwert / Aktien) × Börsenstimmung. Die Stimmung macht am Monatsende einen
    Zufallsschritt (`state.rng`), läuft zurück zu 1 und folgt dem Trend des Betriebsergebnisses (0,6 … 1,6).
    Der Kursverlauf (60 Monate) steht in `equity.priceHistory`.
  - **Kapitalerhöhung** (5/10 %, 5 % unter Kurs, 3 % Gebühr) und **Rückkauf** (2/5 % aus dem Streubesitz, 5 % über
    Kurs) erst nach dem Börsengang.
  - **Dividende:** `closeEquityMonth()` (im Monatsabschluss nach den Monatsposten) zahlt 30 % des positiven
    Betriebsergebnisses × fremden Anteil.
  - Buchungen unter `equity` (Anteilsverkauf/Rückkauf) und `dividends`. Beide zählen wie `loans` als Finanzierung,
    nicht als Einnahme oder Ausgabe.
  - Anzeige: Finanz-App, Reiter „Börse“ (Firmenwert, Eigentümer-Balken, Angebote, Kursverlauf als SVG).
- **Sieg** (`src/game/victory.ts`, Werte in `src/game/data/victory.ts`):
  - `advanceVictory()` prüft täglich in der Phase Welt mit vollständigen Weltdaten. Gewonnen ist bei 90 % versorgten
    Einwohnern weltweit (Mobilfunk und Heiminternet, wie bei den Regionen) und 95 % ausgeleuchteter Erdoberfläche
    (Satelliten).
  - Einmalig: `state.victory` speichert Tag und Statistik (`gameStats()`). Der Store legt die Siegesurkunde
    (`victory`) auf den Tisch und pausiert. „Weiterspielen“ setzt das Spiel als Endlosspiel fort. Die Urkunde ist
    über die Regionsanzeige wieder abrufbar.
  - Die echte Spielzeit kommt aus `saveStore` (`currentPlaySeconds()`), nicht aus dem Spielstand.
- **Preise nach Kaufkraft** (`market.regionalPricing`, Standard an, Schalter in der Tarife-App):
  - Im Ausland kostet ein Tarif Preis × `localPriceFactor()` (Kaufkraft des Landes / Deutschland, statisch aus
    `COUNTRY_DATA`).
  - Die Nachfrage rechnet mit `demandPriceIndex()` (Marktindex / eigener Faktor). Ohne Ereignis ist das Angebot
    deshalb überall so attraktiv wie in Deutschland, Preisereignisse wirken weiter.
  - Mobilfunk-Kundentage werden mit dem Faktor gewichtet. `mobile.monthlyRate` (Monatseinnahmen je Tarif beim
    heutigen Stand) dient der Anzeige. Heiminternet-Einnahmen und Einrichtungsgebühren werden ebenso skaliert. Der
    Ertrag im Auslandsausbau-Angebot rechnet damit.
- **Tempo 8×** (Taste 4).
- Spielstand-Version 8. Die Migration von v7 ergänzt `equity`, `victory: null`, `market.regionalPricing: true` und
  `mobile.monthlyRate`.

### 4.12 Flächenbau

- Logik in `src/game/network/areaBuild.ts`, Werte in `src/game/data/areaBuild.ts`.
  - `planArea()` plant ohne zu bauen. `buildArea()` rechnet den Plan frisch und baut ihn nur, wenn das Geld für
    alles reicht. Dabei nutzt es `buildDataCenter`/`buildMast`/`buildHome`/`buildNode`/`buildCable`.
  - Städte: im Kreis, `isCityUnlocked()`, ohne Länder mit Auslandsauftrag, die größten zuerst
    (`AREA_BUILD.maxCities`).
  - Mast in der Stadtmitte, wenn kein Mast näher als Stadtradius bzw. halber Funkradius steht. Vorhandene Masten
    und Ortsnetze ohne Kabel werden mit angeschlossen.
  - Aufrüsten (`settings.upgrade`): alle eigenen Masten im Kreis mit älterer Generation über `quoteMastUpgrade()`/
    `upgradeMast()` (übersprungen: im Bau, laufendes Upgrade, fehlende Forschung/Lizenz). Ortsnetze über
    `quoteHome()`, mit der besseren Technik und dem höheren Ausbaugrad aus Voreinstellung und Bestand.
  - Knoten: zuerst freie Plätze vorhandener Knoten (bis `reuseNodeKm`). Dann neue Gruppen zu `NODE.maxLinks`: vom
    Rand her der äußerste Anschluss mit seinen nächsten Nachbarn. Der Knoten steht beim Anschluss nahe der
    Gruppenmitte.
  - Rechenzentren: Die Last ist geschätzt (Mast = Kundenkapazität, Ortsnetz = Haushalte × Ausbaugrad ×
    `homeLoadShare`). Die Kapazität gilt für die höchste erforschte Stufe. Gewählt wird die niedrigste Auslastung
    danach plus `distanceWeight` × Entfernung, bis `maxDataCenterKm`. Sonst kommt ein neues Rechenzentrum dazu.
- Store: `buildArea()` löst wie der Einzelbau die Förderung ein (`claimMastSubsidy`/`claimHomeSubsidy`).
- UI:
  - Werkzeug `{ kind: 'area', settings }`, Bereich `AreaTools` in der Netzausbau-App.
  - Kreis-Vorschau in `BuildPreview`.
  - Plan und Preis in `ToolHint`, neu gerechnet bei etwa 5 km Mausbewegung.

### 4.13 Balancing-Durchlauf und Performance

- **Bot-Simulation** (`src/sim/balance.sim.ts`, Start mit `npm run sim`, eigene Konfiguration `vitest.sim.config.ts`,
  läuft nicht in `npm run test`):
  - Ein einfacher Bot spielt mit den echten Städtedaten bis zum Sieg (oder `SIM_YEARS`, Standard 60). Er plant
    monatlich: Forschung, Tarife knapp unter Marktwert, Investoren/Börse/Kredite, Auktionen, Upgrade-Automatik,
    Rechenzentren, Ausbau (erst Abdeckung jeder Stadt, dann Kapazität), Auslandsausbau, Satelliten.
  - Ausgabe je Spieljahr: Kontostand, Schulden, Ein-/Ausgaben, Kunden, Masten, Versorgung, Fläche, Firmenwert,
    Aktionen, Forschung und ms pro Spieltag, dazu die Buchungen nach Kategorie.
  - Umgebungsvariablen: `SIM_YEARS`, `SIM_SEED`, `SIM_OUT` (Verlauf als JSON), `SIM_SNAPSHOTS` (Ordner, Spielstand
    bei jedem Phasenwechsel als `<phase>.json`).
- **Ergebnisse und Anpassungen:** Werte stehen in den Datendateien, die Messwerte in `konzept/03-balancing.md`.
  - Neue Monatskosten `customerService` (Kundenservice): 2 € je Mobilfunkkunde und Monat, nach Kaufkraft gewichtet
    (`mobileServiceCost()`, `BALANCING.mobileServicePerCustomer`).
  - Die Leitungsmiete im Heiminternet folgt der Kaufkraft wie die Tarifpreise.
  - Auslandsausbau: fertige Länder zählen mit Ausbaugrad 0,95, also sicher über der Siegschwelle. Bis zu 10 Länder
    gleichzeitig.
- **Performance** (später Spielverlauf mit zehntausenden Städten):
  - `cachedCoverCity()` merkt sich die Abdeckung je Stadt mit einem Fingerabdruck der Masten in Reichweite.
    `recomputeNetwork()` rechnet so nur geänderte Städte neu. Masten am gleichen Ort werden zusammen geprüft, das
    Mast-Raster hat Felder von 0,25°. `coverCity()` (ohne Speicher) bleibt für Vorschauen.
  - `updateCustomers()` rechnet die Ziele je Stadt einmal und gibt sie an beide Sparten weiter (`ctx.targets`).
    Die Zufriedenheit je Tarif wird ohne Stau je Generation und Preisindex nur einmal berechnet.
  - **Rollierende Kundenrechnung:** Ab `BALANCING.customerCitiesPerDay` (3000) Städten je Sparte kommt jede Stadt
    nur alle k Tage dran (`rotationEvery()`, `isRotationDay()`). `flowCity()` rechnet dann k Tage auf einmal. An
    den anderen Tagen laufen Kundentage, Einnahmen und Leitungsmiete mit dem alten Stand weiter. Neue Städte ohne
    Kunden rechnen sofort. Ohne `ctx.day` (Tests) rechnet jede Stadt täglich. In Deutschland ändert sich nichts.

## 5. Speichern & Laden

- **Automatisches Speichern** im Browser. Spielstände kommen in **IndexedDB** (über `idb-keyval`),
  Einstellungen in `localStorage`.
- **Mehrere Speicherplätze** mit Name, Datum, Spielzeit und Firmenname.
- **Export/Import** eines Spielstands als `.json`-Datei, z. B. für den Wechsel auf ein anderes Gerät.
- Jeder Spielstand hat eine **Versionsnummer** (`saveVersion`). Bei Änderungen am Datenformat gibt es
  **Migrationsfunktionen**, damit alte Spielstände nicht kaputtgehen.
- Es gibt keinen Server, keine Accounts und keine Online-Speicherung.

### 5.1 Umsetzung (Stand Meilenstein 8)

- **Code:** `src/save/` (ohne React, getestet in `src/save/__tests__/`). Die Oberfläche steuert `src/store/saveStore.ts`;
  `src/store/useAutosave.ts` löst das automatische Speichern aus.
  - `format.ts`: Datei = `{ format: 'bussinessgame-save', meta, state }`. `readSave()` prüft die Datei, migriert sie
    und berechnet die Kurzinfo neu. Fehler: `invalidJson`, `notASave`, `tooNew` (neuere Spielversion), `corrupt`.
  - `migrations.ts`: `SAVE_VERSION` steht in `src/game/state.ts` (aktuell 8). `MIGRATIONS[n]` macht aus Version n
    die Version n+1, z. B. 1 → 2: Firmenname ergänzt. Danach prüft `isGameState()` die Struktur grob.
  - `storage.ts`: Schnittstelle `SaveBackend`. Im Browser IndexedDB mit zwei Ablagen (Kurzinfos und Spielstände
    getrennt, damit die Liste schnell lädt). In Tests oder ohne IndexedDB (privates Fenster): Arbeitsspeicher, mit
    Hinweis in der Oberfläche.
  - `manager.ts`: Speichern, Überschreiben, Laden, Import, Autosave.
- **Speicherplätze:** bis zu 20 eigene Plätze. Dazu ein automatischer Platz je Spiel (`auto-<gameId>`); die letzten
  10 Spiele bleiben erhalten (`MAX_AUTOSAVES`). Die Spielkennung `gameId` bleibt über alle Spielstände eines Spiels gleich.
- **Automatisch gespeichert** wird jede Minute (nur wenn sich der Spielstand geändert hat), nach jedem
  Monatsabschluss und beim Verstecken oder Verlassen des Tabs. Das ist in den Spielständen abschaltbar. Schlägt das
  Speichern fehl (z. B. Speicher voll), kommt höchstens alle 5 Minuten eine Meldung.
- **Dauerhafter Speicher:** Ohne Zusage darf der Browser IndexedDB bei Speichermangel löschen (Safari auch nach 7
  Tagen ohne Besuch). Beim Start, bei einem neuen Spiel und nach dem Laden bittet `requestPersistence()`
  (`navigator.storage.persist()`) darum. Die Spielstände-App zeigt, ob der Speicher geschützt ist, mit Knopf zum
  erneuten Anfragen und dem Rat, Spielstände zu exportieren. **Strg+S** speichert sofort. Nicht gespeichert wird vor dem ersten Spieltag und
  nach der Insolvenz.
- **Spielzeit:** Echtzeit, in der der Tab sichtbar ist und ein Spiel läuft. Sie steht in der Kurzinfo, nicht im
  `GameState`, weil die Spiellogik keine Systemuhr kennt.
- **Begrüßung:** Mit Spielstand gibt es „Weiterspielen“ (neuester Spielstand) oder ein neues Spiel. Für ein neues
  Spiel wählt man einen Firmennamen; er ist fiktiv, Vorschläge kommen aus `src/game/data/company.ts`.
- **Regeln für den Spielstand:**
  - `GameState` bleibt reines JSON: keine `Infinity`/`NaN` (JSON macht daraus `null`), keine Klassen, keine `Map`.
  - Ein Test prüft, dass Export und Import den Spielstand nicht verändern und dass das Spiel danach genauso
    weiterläuft.
  - Abgeleitete Netzwerte werden nach dem Laden mit `recomputeNetwork()` neu berechnet.

## 6. Plattform & Sprache

- **Desktop zuerst**: Bedienung mit Maus und Tastatur. Die Mindestauflösung wird noch festgelegt, Vorschlag ab ca. 1280×720.
  Auf Tablets soll das Spiel grob funktionieren, Handys werden nicht unterstützt.
- **Deutsch** als Spielsprache, alle Texte über **i18n** (z. B. `react-i18next`) mit Schlüsseln statt fester
  Texte im Code. So lässt sich später leicht Englisch ergänzen.
- Zahlen, Währungen und Datumsangaben werden über `Intl.NumberFormat` / `Intl.DateTimeFormat` formatiert.

## 7. Codequalität

- **TypeScript im Strict-Modus**, `any` wird vermieden.
- **ESLint** (inkl. React- und Hooks-Regeln) + **Prettier** für einheitliches Format.
- **Vitest** für Unit-Tests der Spiellogik (`src/game/`). Jede neue Spielmechanik bekommt Tests.
- npm-Skripte:
  - `npm run dev`: Entwicklungsserver
  - `npm run build`: Typprüfung + Build nach `docs/`
  - `npm run lint`, `npm run format`, `npm run test`

## 8. Assets

- **Icons:** [Lucide](https://lucide.dev/) (`lucide-react`, ISC-Lizenz).
- **Grafiken:** Papier-Texturen, Tablet-Rahmen, Stempel usw. werden per **CSS/SVG** gebaut.
- **3D-Modelle:** Funkmasten, Satelliten, Rechenzentren usw. werden per **Three.js-Geometrie** im Code gebaut.
- **Schriften:** nur frei lizenzierte Fonts (z. B. von Google Fonts), lokal in `public/` abgelegt.
- **Sound:** vorerst keiner. Die Architektur soll es aber erlauben, ihn später zu ergänzen.

## 9. Deployment (GitHub Pages)

- In den GitHub-Einstellungen: **Settings → Pages → Build and deployment → „Deploy from a branch“ →
  Branch `main`, Ordner `/docs`**.
- `npm run build` baut das Spiel nach **`docs/`**. Dieser Ordner **wird mit committet**.
- In `vite.config.ts`:
  - `base: './'` (relative Pfade), damit der Build unter `/bussinessgame/` **und** `/bussinessgame/docs/` läuft
  - Falls Pages versehentlich auf `/ (root)` steht, leitet ein kleines Skript in der Quell-`index.html` zu `docs/` weiter
  - `build.outDir: 'docs'`
- In `public/` liegt eine leere **`.nojekyll`**-Datei, damit GitHub Pages Dateien mit `_` nicht ignoriert.
- **Arbeitsablauf:** Code ändern → `npm run build` → Quellcode **und** `docs/` committen → pushen.
  Danach ist die neue Version nach kurzer Zeit online.
- ⚠ `docs/` wird bei jedem Build komplett überschrieben. **Konzeptdokumente liegen deshalb in
  `konzept/` und nicht in `docs/`.**

## 10. Hinweise für die Arbeit mit KI

- Vor jeder größeren Aufgabe dieses Dokument und `konzept/02-spielfunktionen.md` lesen.
- In **kleinen, testbaren Schritten** bauen, z. B. erst den Globus, dann Klicks, dann die erste Spielmechanik.
- Vor jedem Commit `npm run lint`, `npm run test` und `npm run build` ausführen.
- Spiellogik **immer** in `src/game/` mit Tests. React-Komponenten enthalten **keine** Spielregeln.
- Neue Texte **immer** in die i18n-Dateien, nie fest in Komponenten.
- Keine externen APIs, keine API-Keys und keine Tracking-Dienste, denn das Spiel läuft rein statisch.

## 11. Offene technische Punkte

- Diagramm-Bibliothek für Statistiken im Tablet (Vorschlag: **Recharts**)
- Mindestauflösung und Performance-Ziel (Vorschlag: 60 FPS auf durchschnittlichem Laptop)
- Genaue Detailstufen (ab welchem Zoom Bundesländer und welche Städte erscheinen)
- Lizenz für das Spiel selbst (z. B. MIT)
