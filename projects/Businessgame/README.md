# Bussinessgame – Telekommunikations-Wirtschaftsspiel

Ein Browser-Wirtschaftsspiel über ein Telekommunikationsunternehmen. Gespielt wird auf einem stilisierten 3D-Planeten
mit einer UI im Tablet- und Papier-Look. Das Spiel läuft über GitHub Pages.

## Konzept

- [Teil 1 – Technisches Konzept](konzept/01-technik.md)
- [Teil 2 – Spielfunktionen](konzept/02-spielfunktionen.md)

## Spielen

Online: https://lolmann991.github.io/bussinessgame/

GitHub → Settings → Pages → „Deploy from a branch“ → Branch `main`, Ordner **`/docs`** (empfohlen).
Steht der Ordner auf `/ (root)`, leitet die Quell-`index.html` automatisch zum fertigen Spiel in `docs/` weiter
(Adresse dann `…/bussinessgame/docs/`).

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
```

```bash
npm run dev
```

| Befehl           | Zweck                                            |
| ---------------- | ------------------------------------------------ |
| `npm run dev`    | Entwicklungsserver mit Live-Reload               |
| `npm run build`  | Typprüfung + Build nach `docs/` (mit committen!) |
| `npm run lint`   | ESLint                                           |
| `npm run format` | Prettier                                         |
| `npm run test`   | Vitest (Spiellogik)                              |
| `npm run sim`    | Balancing-Simulation: Bot spielt bis zum Sieg    |

## Status

- [x] Meilenstein 1: Grundgerüst (Vite, React, TypeScript, Tailwind, Zustand, i18n, Vitest, ESLint/Prettier, GitHub Pages)
- [x] Meilenstein 2: 3D-Globus mit Ländern, Bundesländern und Städten, Niedersachsen als Startregion, Klick-Infos
- [x] Meilenstein 3: Spielschleife, Buchhaltung mit Kategorien, Monatsberichte, Finanz- und Nachrichten-App, Insolvenz
- [x] Meilenstein 4: Mobilfunk-Kern (Funkmast, Funkkreis, Umleitknoten, Kabel, Rechenzentrum, Kunden, erste Einnahmen)
- [x] Meilenstein 5: Tarif-Editor für Mobilfunk (eigene Tarife mit Preis, Daten, Minuten, SMS, Prepaid/Vertrag, Laufzeit, Netzgeneration; Marktanalyse)
- [x] Meilenstein 6: Kunden & Zufriedenheit (Zufriedenheit je Stadt mit Gründen, Überlastung, Image, Kündigungsgründe, Marktpreise, Kunden-App, Globus-Ansichten)
- [x] Meilenstein 7: Heiminternet (Ortsnetze je Stadt mit DSL bis Glasfaser und Ausbaugrad, Rechenzentrum-Stufen mit geteilter Kapazität, Internettarife mit Telefon, TV, Router, Einrichtung und Kombi-Rabatt, Leitungsmiete, Globus-Ansicht „Internet“)
- [x] Meilenstein 8: Speichern & Laden (IndexedDB, bis zu 20 Plätze plus Autosave, Export/Import als JSON, Versionsnummer mit Migrationen, Weiterspielen, Firmenname)
- [x] Meilenstein 9: Forschungsbaum (Forschungs-App mit Budget und Warteschlange, 3G/4G/5G-Masten und Mast-Aufrüstung, VDSL/Kabel/Glasfaser, Rechenzentrum-Stufen 4–5, Effizienz-Forschung)
- [x] Meilenstein 10: Finanzen (Bankkredite mit Kreditrahmen, Laufzeiten, Annuität und Sondertilgung, Kreditvertrag zum Unterschreiben; Breitband- und Mobilfunkförderung für ländliche Städte mit Förderbescheid)
- [x] Meilenstein 11: Regionen (Niedersachsen → Deutschland → Europa → Welt bei 90 % Versorgung, Fortschrittsanzeige, Lizenzurkunde, Städte Europas und der Welt nachgeladen, Kaufkraft je Land)
- [x] Meilenstein 12: Satelliten (ab Europa, mit Umlaufbahn auf dem Globus), Partnerverträge, Marketing-Kampagnen, Zufallsereignisse mit Frequenzauktion für 5G
- [x] Meilenstein 13: Automatischer Ausbau im Ausland (Ausland-App mit sortierbarer Länderliste, Ausbauvertrag, Fortschritt auf dem Globus) und Upgrade-Automatik für Masten und Ortsnetze
- [x] Meilenstein 14: Investoren und Börse (Firmenwert, Beteiligungsverträge, Börsengang, Aktienkurs, Kapitalerhöhung, Rückkauf, Dividenden), Siegesurkunde mit Statistik und Endlosspiel, Tarifpreise nach Kaufkraft je Land, Tempo 8×
