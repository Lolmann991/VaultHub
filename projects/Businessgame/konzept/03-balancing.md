# Balancing-Durchlauf

Messwerte aus der Bot-Simulation (`npm run sim`, Startwert 7). Der Bot spielt mit allen Städtedaten. Er baut
schneller und mehr als ein Mensch: Die Zeiten sind eine **untere Grenze** für ein echtes Spiel.

## 1. Ablauf

| Abschnitt                  | Vorher (ohne Kundenservice) | Mit 4 € Kundenservice | 2 € Kundenservice | Endstand (Ausland ab Europa) |
| -------------------------- | --------------------------: | --------------------: | ----------------: | ---------------------------: |
| Deutschland freigeschaltet |                   0,6 Jahre |             0,6 Jahre |         0,6 Jahre |                    0,6 Jahre |
| Europa freigeschaltet      |                   5,2 Jahre |             7,9 Jahre |         5,9 Jahre |                    5,9 Jahre |
| Welt freigeschaltet        |                  11,2 Jahre |            14,9 Jahre |        12,1 Jahre |                   11,3 Jahre |
| Sieg                       |                 abgebrochen |           abgebrochen |        16,8 Jahre |                   15,4 Jahre |

- „Vorher“: Stand Meilenstein 14. Beide frühen Läufe wurden in der Welt abgebrochen. Sie kamen dort kaum voran:
  Fertige Auslandsländer zählten genau mit 0,9, also nicht sicher über der Siegschwelle. Die Satelliten kamen nur
  auf 84 % Fläche (Bot-Fehler, siehe unten).
- Ab dem 3. Spieljahr bremst beim Bot nicht mehr das Geld, sondern die Zahl der Bauaktionen.

## 2. Wirtschaft

- Umsatz je Kunde und Monat: Mobilfunk etwa 20–24 €, Heiminternet etwa 48 €.
- Die laufenden Kosten waren sehr klein (Wartung und Leitungsmiete zusammen unter 5 % vom Umsatz). Im späten Spiel
  lag die Marge über 90 %, das Geld stapelte sich (über 1 Mrd. € im 6. Jahr).
- **Neu:** Kundenservice 2 € je Mobilfunkkunde und Monat (Kategorie `customerService`). Das sind etwa 8–10 % vom
  Mobilfunkumsatz. 4 € bremsten den Anfang zu stark (Europa erst nach 7,9 statt 5,2 Jahren).
- **Neu:** Die Leitungsmiete im Ausland folgt der Kaufkraft wie die Tarifpreise. Vorher kostete ein Anschluss in
  Indien so viel Miete wie in Deutschland, brachte aber nur einen Bruchteil der Einnahmen.
- Bleibt offen: Im späten Spiel ist Geld weiterhin reichlich da (Marge über 80 % ohne Bau). Das ist für ein
  Aufbauspiel vertretbar, weil dann Bauzeit und Aktionen begrenzen. Stellschraube, falls das stört: Wartungskosten
  je Mast und Ortsnetz (`src/game/data/network.ts`, `src/game/data/home.ts`).

## 3. Phasen

- **Deutschland** (1490 Städte, 59 Mio. Einwohner): etwa 5 Jahre. Gut spielbar.
- **Europa** (8458 Städte, 428 Mio. Einwohner): Mit Bau von Hand brauchte der Bot rund 69 000 Bauaktionen in
  6,2 Jahren. Das war für einen Menschen zu viel Klickarbeit. Seit der Auslandsausbau ab Europa freigeschaltet ist,
  sind es 5,4 Jahre mit rund 24 000 Aktionen. Dazu kommt der Flächenbau (`konzept/01-technik.md`, Abschnitt 4.12):
  ein Klick baut einen ganzen Kreis.
- Achtung beim Auslandsausbau: Zehn gleichzeitige Aufträge können mehr kosten, als die Firma einnimmt. Der Bot ging
  daran einmal pleite. Er begrenzt jetzt alle Raten zusammen auf die Hälfte der Monatseinnahmen. Ein Spieler sieht
  die Monatssumme in der Ausland-App und kann Aufträge pausieren.
- **Welt** (20 726 Städte, 2,3 Mrd. Einwohner): Auslandsausbau, höchstens 10 Länder gleichzeitig (vorher 6).
  Rechnung über alle 170 Länder: bei 6 parallel etwa 16 Jahre, bei 10 etwa 9 Jahre. Im Lauf kam der Sieg schon
  4,1 Jahre nach der Freischaltung (vorher 4,7): Der Bot baute daneben selbst.
- **Sieg mit 2 € Kundenservice:** Tag 6139 (16,8 Jahre), 100 Auslandsaufträge.
- **Sieg im Endstand (Ausland ab Europa):** Tag 5615 (15,4 Jahre).
  - 1,07 Mrd. Mobilfunk- und 423 Mio. Heiminternetkunden.
  - 57 404 Masten, 1736 Rechenzentren, 0,98 Mio. km Kabel, 128 Satelliten.
  - 138 Auslandsaufträge, 805 Mrd. € Gesamtumsatz.
- **Satelliten:** 64 Satelliten des zweiten Modells (2200 km) auf einem gleichmäßigen Gitter leuchten 100 % der
  Erdoberfläche aus. Der Bot hatte zuerst nur das kleine Modell gebaut und dann aufgehört. Das Spiel selbst war in
  Ordnung.

## 4. Performance

Zeit pro Spieltag. Bei Tempo 8× bleiben 125 ms.

| Messung (nur Spiellogik)                         | Vorher | Nachher |
| ------------------------------------------------ | -----: | ------: |
| Europa: Netz neu berechnen (warm)                |  61 ms |   24 ms |
| Europa: Spieltag mit 64 Satelliten               | 185 ms |  152 ms |
| Welt (14 Jahre, 21 000 Masten): Netz neu rechnen | 387 ms |  276 ms |
| Welt (14 Jahre, 21 000 Masten): Spieltag         | 950 ms |  499 ms |

- Die Kundenrechnung ab 3000 Städten je Sparte ist jetzt rollierend (`konzept/01-technik.md`, Abschnitt 4.13).
- Bleibt offen: In der späten Weltphase reicht ein Spieltag nicht für Tempo 8×. Das Spiel läuft dann langsamer,
  bleibt aber bedienbar. Nächster Schritt wäre die Simulation in einem Web Worker.

## 5. Entscheidung Europa

Entschieden: Der Auslandsausbau ist ab Europa freigeschaltet (`ABROAD.unlockPhase`), für alle Länder außer
Deutschland. Dazu kam der Flächenbau für den eigenen Ausbau großer Gebiete.
