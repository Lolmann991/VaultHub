# Neon Tower für Satisfactory

Ein Neon-Turm aus **4 Blueprints**. Er ist über die ganze Höhe 14 × 14 Fundamente groß (112 × 112 m). Das Fabrik-Teil ist **stapelbar**: Jedes weitere Exemplar bringt 6 Etagen, 192 m Höhe und 33.792 m² Baufläche.

| Teil | Datei | Inhalt | Höhe |
|---|---|---|---|
| 1 | `NeonTower_Teil1_Sockel` | Bodenplatte, E0 Eingang + Lager | 24 m |
| 2 | `NeonTower_Teil2_Fabrik` | F1 bis F6, sechs Fabriketagen, **beliebig oft** | 192 m |
| 3 | `NeonTower_Teil3_Mitte` | E1 Fertigung, E2 Energie | 96 m |
| 4 | `NeonTower_Teil4_Kommando` | E3 Kommando mit Werkstatt, Dach, Spitze | 216 m |

| Fabrik-Teile | Fabriketagen | Fabrikfläche | Dach | Spitze |
|---|---|---|---|---|
| 1 | 6 | 33.792 m² | 376 m | 528 m |
| **2 (empfohlen)** | **12** | **67.584 m²** | **568 m** | **720 m** |
| 3 | 18 | 101.376 m² | 760 m | 912 m |

Den Plan mit Ansicht, Schnitt und allen Grundrissen findest du in [`uebersicht/index.html`](uebersicht/index.html). Lade die Datei herunter und öffne sie im Browser.

## Installation

1. Lösche ältere `NeonTower_…`-Dateien aus deinem Blueprint-Ordner, die Teile früherer Versionen passen nicht dazu.
2. Kopiere aus `blueprints/` jeweils die `.sbp` **und** die `.sbpcfg` nach
   `%LOCALAPPDATA%\FactoryGame\Saved\SaveGames\blueprints\<Name deiner Session>\`
3. Lade den Spielstand neu.

Du brauchst Spielversion 1.2.4 oder neuer. Dort wurde laut Patchnotes ein Absturz beim Bauen von Fahrstühlen in Blueprints behoben. Alle verbauten Teile müssen freigeschaltet sein.

## Aufbau

1. **Teil 1 setzen** und außen an der Nordwand „STROM REIN“ anschließen.
2. **Teil 2 daraufsetzen,** so oft du willst. Auf das markierte Feld in der Mitte der Decke zielen, immer gleiche Drehung.
3. **Teil 3, dann Teil 4 daraufsetzen,** genauso. Nach Teil 3 ragt der Fahrstuhl oben heraus, das ist richtig so.
4. **An jeder Fuge ein Kabel ziehen:** Im Kabelschacht hinter der Treppe hängen dort zwei Knoten übereinander (2,2 m Abstand, Schild „KABEL VERBINDEN“).
5. **HUB, Blueprint Designer und Space Elevator** selbst auf ihre markierten Flächen bauen. Das Spiel erlaubt sie nicht in Blueprints.

## Was drin ist

- **Fabriketagen:** je drei Hallen (88 × 40 m, 40 × 40 m, 32 × 16 m) mit 31 m freier Höhe. E1 und E2 haben dieselben Hallen mit 47 m freier Höhe.
- **Förderschacht** (8 × 16 m) von E0 bis E2 durch alle Decken, für Förderlifte und Rohre.
- **Fahrstühle:** Einer schafft höchstens rund 196 m, deshalb lösen sich zwei Schächte ab. Auf den Etagen mit „UMSTEIGEN“ wechselst du. Alle Fahrstühle hängen vor den Schaltern am Strom.
- **Gerüsttreppe** auf jeder Etage an derselben Stelle, vom Boden bis zum Dach.
- **Kabel** laufen nur an den Wänden, gehalten von Wandsteckdosen Mk2. Eine zweite Leitung darüber versorgt nur das Licht.
- **Priority Power Switches:** je Etage 4 für die Bauflächen und 1 für das Licht, dazu 1 auf dem Dach. Alle sind umbenennbar. Bei mehreren Fabrik-Teilen heißen die Schalter gleich (F1 bis F6), benenne sie dort am besten um.
- **Fassade:** massive Wände aus flach gestapelten Betonfundamenten (Carbon Steel), Ecktürme, Pilaster, Neonstreifen, Fenster und Billboards.
- **E3:** Fensterfront 56 × 60 m mit Terrasse, Platz für den Blueprint Designer Mk3, dazu M.A.M., 2 Craft Benches, 2 Equipment Workshops und AWESOME Shop.
- **Dach:** freie Fläche für den Space Elevator (54 × 54 m).

Die Materiallisten liegen als `.stueckliste.json` neben den Blueprints. Die Kosten der Fahrstühle darin sind geschätzt.

## Noch nicht im Spiel getestet

`npm run pruefen` prüft den Turm rechnerisch mit 2 Fabrik-Teilen: Maße, Überschneidungen, Kabelwege, Stromnetz, Fahrstühle, Treppen und Freiräume. Achte beim ersten Aufbau auf diese Punkte:

- Teil 2 hat fast 8.000 Bauteile, beim Setzen kann das Spiel hängen. Vorher speichern.
- Einrasten der Teile auf dem Raster darunter (bei Bedarf mit H fixieren und mit den Pfeiltasten schieben)
- Richtung der Bodenmarkierungen, Vorderseite von Werkstattgeräten und Schaltern, Ausrichtung der Strahler

## Selbst erzeugen

```bash
npm install
npm run alles
```

`tools/raster.js` enthält Etagen, Zonen und Namen (`FAB_N` = Zahl der Fabrik-Teile in Prüfung und Übersicht), `tools/turm.js` baut die vier Teile.
