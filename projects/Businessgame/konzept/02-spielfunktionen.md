# Teil 2 – Spielfunktionen

> Ergebnis der Beschreibung und der Umfrage zum Spielinhalt (Stand: 15.12.2026).
> Technische Grundlagen stehen in [`01-technik.md`](01-technik.md).
> **Zahlen in diesem Dokument sind Startwerte für das Balancing.** Sie gehören in `src/game/data/` und werden
> beim Testen angepasst.

## 1. Spielidee

Du führst ein **Telekommunikationsunternehmen**, das **Mobilfunk** und **Heiminternet** anbietet.
Du startest klein in **Niedersachsen**, baust Funkmasten, verlegst Leitungen, betreibst Rechenzentren und
verkaufst selbst gestaltete Tarife. Schritt für Schritt geht es nach **Deutschland**, dann nach **Europa** und
schließlich in die **ganze Welt**.

**Endziel:** Die ganze Welt ist mit Internet versorgt, und jeder Fleck der Erde ist abgedeckt.

## 2. Spielablauf

### 2.1 Zeit

- **Echtzeit mit Tempo**: Die Zeit läuft in **Tagen**. Man kann **pausieren** und das Tempo auf **1× / 2× / 4× / 8×** stellen.
- **Bauprojekte** dauern eine bestimmte Anzahl Tage.
- **Abrechnung monatlich**: Einnahmen aus Tarifen, laufende Kosten, Kreditzinsen und Raten für Länder im Auto-Ausbau.
  Am Monatsende erscheint ein **Monatsbericht auf Papier**.
- Ein **Quartals- bzw. Jahresbericht** fasst die Entwicklung zusammen (Papier-Akte mit Diagrammen).

### 2.2 Spielphasen (Regionen)

| Phase | Region            | Freischaltung                    | Besonderheit                            |
| ----- | ----------------- | -------------------------------- | --------------------------------------- |
| 1     | **Niedersachsen** | Start                            | Manueller Bau, Tutorial                 |
| 2     | **Deutschland**   | Niedersachsen zu ≥ 90 % versorgt | Alle Bundesländer                       |
| 3     | **Europa**        | Deutschland zu ≥ 90 % versorgt   | Länderübergreifend                      |
| 4     | **Welt**          | Europa zu ≥ 90 % versorgt        | **Automatischer Ausbau** freigeschaltet |

- „**Versorgt**“ heißt, dass ≥ 90 % der **Einwohner** der Region **Mobilfunk und Heiminternet** erreichen können.
  Der Prozentwert ist ein Balancing-Wert.
- Die restlichen Prozent kann man jederzeit später auffüllen. Man bleibt also **nicht an einem einzelnen Dorf hängen**.
- Bereits freigeschaltete Regionen bleiben bespielbar, z. B. für Upgrades oder bessere Tarife.
- Außerhalb der freigeschalteten Region ist der Globus **ausgegraut**, aber man kann ihn drehen und ansehen.

### 2.3 Städte und Einwohner

- Spielbare Orte sind **Städte ab ca. 10.000 Einwohnern**. Das sind etwa 100 in Niedersachsen und rund 1.500 in Deutschland.
- Jede Stadt hat:
  - **Einwohner** und **Haushalte** (≈ Einwohner ÷ 2, Startwert)
  - eine **Fläche/Radius** auf der Karte, aus der Einwohnerzahl abgeleitet
  - eine **Kaufkraft** pro Land, damit Tarife in verschiedenen Ländern unterschiedlich viel einbringen
- Zwischen den Städten gibt es **ländliche Bevölkerung**, die als Bevölkerungsdichte je Bundesland/Region
  verteilt ist. Sie zählt mit zur Versorgung und ist mit Masten oder Satelliten erreichbar.

## 3. Mobilfunk

### 3.1 Funkmasten

- Masten werden **frei auf der Karte platziert** (Klick auf den Globus).
- Jeder Mast hat einen **Funkkreis**. Alle Einwohner im Kreis gelten als **erreichbar**.
  Überlappende Kreise zählen dieselben Einwohner **nicht doppelt**.
- Ein Mast hat eine **Kapazität** (max. Kunden). Ist er überlastet, wird das Netz langsamer und die
  Zufriedenheit sinkt.
- Masten lassen sich **aufrüsten**:

| Generation | Reichweite | Kapazität | Max. Speed        | Kosten    | Hinweis          |
| ---------- | ---------- | --------- | ----------------- | --------- | ---------------- |
| **2G**     | sehr groß  | gering    | nur Telefonie/SMS | günstig   | Start            |
| **3G**     | groß       | mittel    | langsam           | mittel    |                  |
| **4G**     | mittel     | hoch      | schnell           | hoch      |                  |
| **5G**     | klein      | sehr hoch | sehr schnell      | sehr hoch | Für Städte ideal |

- 3G, 4G und 5G werden im **Forschungsbaum** freigeschaltet (siehe 7.).

### 3.2 Umleitknoten und Kabel

- Jeder Mast muss **per Kabel an einen Umleitknoten** angeschlossen sein, sonst sendet er nicht.
- Jeder Umleitknoten muss **per Kabel an ein Rechenzentrum** angeschlossen sein.
- Kabel **zieht der Spieler selbst**: Er klickt erst den Mast an, dann den Knoten. Die Kosten hängen von der **Länge** ab.
- Ein Umleitknoten hat eine **maximale Anzahl angeschlossener Masten** und lässt sich aufrüsten.
- Auf dem Globus sind Kabel als Linien sichtbar, Knoten als kleine Gebäude.

```
Funkmast ──Kabel──▶ Umleitknoten ──Kabel──▶ Rechenzentrum
```

### 3.2a Flächenbau

- Für große Gebiete gibt es in der Netzausbau-App den **Flächenbau**: ein Kreis um den Mauszeiger (10–200 km).
  Ein Klick baut alles im Kreis auf einmal.
- **Mobilfunk:** je Stadt ohne Mast ein Mast der gewählten Generation in der Stadtmitte.
- **Knoten:** Masten und Ortsnetze kommen mit **je 6 Anschlüssen** an Umleitknoten. Vorhandene Knoten mit freien
  Plätzen in der Nähe werden mitgenutzt.
- **Rechenzentren:** Jeder Knoten hängt am Rechenzentrum mit der **geringsten Auslastung** in Reichweite, damit
  sich die Last gleichmäßig verteilt. Ist keins frei, wird ein neues mitgebaut.
- **Heiminternet** mit Voreinstellung: Technik (16 bis 1000 Mbit/s) und Ausbaugrad (50/75/100 %), zum Beispiel
  „100 %, 1000 Mbit/s“.
- **Aufrüsten** (Schalter „Vorhandene Anlagen im Kreis“, Standard an): Vorhandene Masten im Kreis werden auf die
  gewählte Generation aufgerüstet (z. B. 2G → 5G, Preis wie beim Einzel-Upgrade). Ortsnetze bekommen die gewählte
  Technik bzw. den höheren Ausbaugrad. Abgestuft wird nie: Ein besseres Netz bleibt, wie es ist.
- Vorher zeigt die Hinweisleiste Städte, neue und aufgerüstete Masten, Knoten, Rechenzentren und den Gesamtpreis. Gebaut wird nur, wenn
  das Geld für alles reicht.

### 3.3 Mobilfunktarife

Der Spieler kann **beliebig viele eigene Tarife erstellen, bearbeiten und einstellen**. Das passiert in der Tarif-App auf dem Tablet.

| Eigenschaft          | Beispiel                                   |
| -------------------- | ------------------------------------------ |
| Name                 | „Smart M“                                  |
| Art                  | **Vertrag** oder **Prepaid** (Guthaben)    |
| Monatspreis          | 19,99 €                                    |
| Datenvolumen         | 20 GB (oder unbegrenzt)                    |
| Minuten / SMS        | 300 Min. / Allnet-Flat                     |
| Max. Geschwindigkeit | z. B. „bis 4G“ oder „inkl. 5G“, Drosselung |
| Vertragslaufzeit     | 1 / 12 / 24 Monate                         |

- **Prepaid**: Kunden laden Guthaben auf. Das bringt weniger feste Einnahmen, erreicht aber eine größere Zielgruppe.
- Ein Tarif mit 5G bringt nur dort Vorteile, wo es auch 5G-Masten gibt.
- Kunden wählen den Tarif, der am besten zu Preis, Leistung und Netz in ihrer Gegend passt.

## 4. Heiminternet

### 4.1 Technologien

| Technologie   | Max. Speed (Startwert) | Ausbaukosten | Hinweis                 |
| ------------- | ---------------------- | ------------ | ----------------------- |
| **DSL**       | 16 Mbit/s              | günstig      | Altes Kupfernetz, Start |
| **VDSL**      | 100 Mbit/s             | mittel       |                         |
| **Kabel**     | 500 Mbit/s             | hoch         |                         |
| **Glasfaser** | 1.000+ Mbit/s          | sehr hoch    | Beste Zufriedenheit     |

- Eine Stadt kann jederzeit auf eine bessere Technologie **aufgerüstet** werden.

### 4.2 Ausbau einer Stadt

- Ausbau erfolgt pro **Stadt als Ganzes**: Stadt wählen, dann **Technologie** und **Ausbaugrad** festlegen
  (z. B. 50 % / 75 % / 100 % der Haushalte).
- **Kosten** und **Bauzeit** hängen von Stadtgröße, Technologie und Ausbaugrad ab.
- Die Stadt muss **per Kabel an ein Rechenzentrum** angebunden sein. Das Kabel zieht der Spieler wie beim Mobilfunk.

### 4.3 Rechenzentrum

- Rechenzentren werden auf der Karte gebaut und sind der zentrale Punkt für Mobilfunk **und** Heiminternet.
- Jedes Rechenzentrum hat eine **Kapazität** in **Ports bzw. Patchpanels** (= Kundenanschlüsse).
- Ist es voll, **baut man es aus** (**Stufe 1–5**) oder baut ein weiteres.
- Ein überlastetes Rechenzentrum macht das Netz langsamer, und die Zufriedenheit sinkt.
- **Laufende Kosten**: Strom und Wartung, monatlich.
- Bewusst **einfach gehalten**: Es gibt keine Innenansicht, nur Stufe, Auslastung und Kosten.

### 4.4 Heiminternet-Tarife

Wie beim Mobilfunk können **beliebig viele Tarife** erstellt werden.

| Eigenschaft        | Beispiel                                       |
| ------------------ | ---------------------------------------------- |
| Name               | „Giga 250“                                     |
| Monatspreis        | 39,99 €                                        |
| Geschwindigkeit    | 250 Mbit/s, nur buchbar, wo die Leitung reicht |
| Festnetz-Telefon   | ja/nein (Flat)                                 |
| TV-Paket           | ja/nein                                        |
| Laufzeit           | 1 / 12 / 24 Monate                             |
| Einrichtungsgebühr | 49,99 €                                        |
| Router-Miete       | 4,99 € / Monat                                 |
| **Kombi-Rabatt**   | z. B. −10 € bei gleichzeitigem Mobilfunktarif  |

## 5. Kunden und Zufriedenheit

### 5.1 Kundengewinnung

- **Potenzielle Kunden** sind die Einwohner bzw. Haushalte, die das Netz erreicht.
- Jeden Monat gewinnt man **Neukunden** und verliert Kunden durch **Kündigungen**.
- Die Raten hängen von der **Zufriedenheit** und dem **Image** der Firma ab.

### 5.2 Zufriedenheit

Die Zufriedenheit wird **pro Stadt bzw. Gebiet** berechnet und setzt sich so zusammen:

| Faktor                     | Wirkung                                                                      |
| -------------------------- | ---------------------------------------------------------------------------- |
| **Preis vs. Marktpreis**   | Teurer als der Marktpreis → weniger Neukunden, mehr Kündigungen              |
| **Geschwindigkeit / Netz** | Langsame Technik, überlastete Masten oder Rechenzentren → Kunden unzufrieden |
| **Werbung / Image**        | Marketing-Kampagnen erhöhen das Image → mehr Neukunden                       |

- Ausfälle und Störungen sind **nicht** Teil des Spiels.
- Anzeige: **Zufriedenheit in %** pro Stadt, als Farbe auf dem Globus einblendbar (grün/gelb/rot), dazu Gründe,
  z. B. „Zu teuer“ oder „Internet zu langsam“.

### 5.3 Passive Konkurrenz

- Es gibt **keine aktiv bauenden Konkurrenten**.
- Stattdessen gibt es pro Land einen **Marktpreis** für typische Leistungen (z. B. „20 GB Mobilfunk“ oder „100 Mbit/s“).
  Damit vergleichen die Kunden deine Tarife.
- In Städten gibt es **vorhandene Anbieter**, die einen Teil der Kunden halten. Gute Preise und gutes Netz holen
  sie zu dir.
- Marktereignisse können den Marktpreis verändern (siehe 9.).

### 5.4 Marketing

- In einer Marketing-App auf dem Tablet startet man **Kampagnen** (z. B. Plakate, TV, Online) für eine
  Region und einen Zeitraum.
- Das kostet Geld und erhöht dafür **Image** und **Neukunden**.

## 6. Finanzen

- **Startkapital**, z. B. 1 Mio. € (Startwert).
- **Bankkredite** mit Zinsen und monatlicher Tilgung. Die Kreditgrenze hängt von Umsatz und Firmenwert ab.
- **Fördermittel**: Für unterversorgte, ländliche Gebiete gibt es **Breitband- bzw. Mobilfunkförderung**,
  die Ausbaukosten anteilig übernimmt. Förderprogramme kommen auch über Politik-Ereignisse.
- **Investoren / Börse**: Ab einer bestimmten Firmengröße ist ein **Börsengang** möglich, oder Investoren
  geben Kapital gegen Firmenanteile. Das ist für große Expansionen gedacht.
- Die **Finanz-App** auf dem Tablet zeigt Kontostand, Einnahmen, Ausgaben, Kredite und Diagramme.
- **Bankrott**: Wird der Kontostand längere Zeit stark negativ, folgen Warnungen und am Ende Game Over.
  Die genauen Regeln werden beim Balancing festgelegt.

## 7. Forschung (Technologiebaum)

- Man investiert Geld in eine **Forschungsabteilung**. Forschung läuft über Zeit.
- Der Technologiebaum ist in der Forschungs-App auf dem Tablet dargestellt.
- Beispielhafte Zweige:
  - **Mobilfunk:** 2G → 3G → 4G → 5G, Kapazitäts-Upgrades für Masten, Richtfunk (optional)
  - **Festnetz:** DSL → VDSL → Kabel → Glasfaser, größere Rechenzentrum-Stufen
  - **Satellit:** Raketenstart → Satelliten → bessere Satelliten (mehr Kapazität)
  - **Effizienz:** günstigere Kabel, schnellere Bauzeit, weniger Stromkosten
  - **Automatik:** automatischer Ausbau im Ausland (siehe 8.3) und automatische Netz-Upgrades
- Manche Forschungen setzen eine **Region** voraus, z. B. Satelliten erst ab Europa.

## 8. Hilfen für den Spieler

### 8.1 Satelliten-Internet

- Man startet Satelliten per **Rakete** in den Orbit. Satelliten und Umlaufbahnen sind **auf dem 3D-Globus sichtbar**.
- Jeder Satellit deckt einen **großen Bereich** ab, hat aber **wenig Kapazität** und kostet **viel**.
- Ideal für **Ozeane, Wüsten, Gebirge und abgelegene Gebiete**, die man mit Masten und Kabeln nicht wirtschaftlich erreicht.
- Satelliten sind der Schlüssel zum Endziel „**jeder Fleck abgedeckt**“.

### 8.2 Partnerfirmen (dauerhafte Verträge)

- Partnerfirmen werden **fest unter Vertrag** genommen und kosten eine **monatliche Gebühr**.
- Dafür geben sie **dauerhafte Boni**, z. B.:
  - „TiefbauPro“: −20 % Kabelkosten
  - „DataCenter AG“: −25 % Baukosten für Rechenzentren, schnellere Bauzeit
  - „FunkTech“: Masten werden 30 % schneller gebaut
- Firmennamen sind **fiktiv**.
- Die Anzahl gleichzeitiger Verträge ist begrenzt und wird später erweitert. Man muss also auswählen.

### 8.3 Automatischer Ausbau (ab Europa)

- Wird **freigeschaltet, sobald Europa freigeschaltet ist** (Deutschland zu 90 % versorgt). Gilt für alle Länder der
  freigeschalteten Regionen außer Deutschland. Danach läuft der Ausbau im Ausland **vollautomatisch**.
- Ablauf:
  1. Man wählt **Länder** aus einer Liste aus, sortierbar nach **Einwohnerzahl** sowie Kosten und Ertrag.
  2. Man beauftragt den **vollautomatischen Ausbau** für das Land.
  3. Das Land kostet **jeden Monat einen festen Betrag**, der vom Konto abgezogen wird.
  4. Während des Ausbaus steigt die Abdeckung des Landes nach und nach. Auf dem Globus sieht man den Fortschritt.
  5. Ist der Ausbau **fertig**, gilt das Land als **abgedeckt** und **verdient Geld**.
- Später gibt es eine **Upgrade-Automatik** für bereits **aufgebaute Netze**, etwa in Europa:
  Das Netz wird automatisch modernisiert (z. B. 4G → 5G, VDSL → Glasfaser), ebenfalls gegen monatliche Kosten.
- Mehrere Länder können parallel ausgebaut werden, sofern das Geld reicht.

## 9. Ereignisse

Zufällige Ereignisse erscheinen als **Nachricht auf dem Tablet** oder als **Schreiben auf Papier**.

| Kategorie                      | Beispiele                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **Neue Baugebiete / Wachstum** | Stadt wächst um 5 %, neues Neubaugebiet in Hannover, Landflucht in ländlichen Regionen                            |
| **Marktereignisse**            | Konkurrenz senkt Preise (Marktpreis sinkt), Strompreise steigen, Streaming-Boom (Datenbedarf ↑), Wirtschaftskrise |
| **Politik / Regulierung**      | Neues Förderprogramm, **Frequenzauktion** für 5G (Pflicht, um 5G zu bauen), neue Auflagen                         |

- Manche Ereignisse bieten eine **Entscheidung** an, z. B. „An der Frequenzauktion teilnehmen?“ mit Bieten.
- Alle Ereignisse laufen über den seedbaren Zufallsgenerator (siehe Technik-Konzept).

## 10. Spielende

- Sobald die **ganze Welt versorgt** ist, also 100 % der Bevölkerung und jede Fläche inkl. Ozeane per Satellit,
  gibt es einen **Siegesbildschirm** mit Statistik: Spielzeit, Gesamtumsatz, Kunden, gebaute Masten, verlegte
  Kabel-km, gestartete Satelliten.
- Danach geht es als **Endlosspiel** weiter: upgraden, Tarife optimieren, Umsatz steigern.

## 11. Benutzeroberfläche (Überblick)

**Tablet-Apps** (Tagesgeschäft):

| App             | Inhalt                                                  |
| --------------- | ------------------------------------------------------- |
| **Netzausbau**  | Masten, Knoten, Kabel, Rechenzentren, Städte ausbauen   |
| **Tarife**      | Mobilfunk- und Heiminternet-Tarife erstellen/bearbeiten |
| **Finanzen**    | Konto, Einnahmen/Ausgaben, Kredite, Förderung, Börse    |
| **Kunden**      | Kundenzahlen, Zufriedenheit, Gründe für Kündigungen     |
| **Marketing**   | Kampagnen starten                                       |
| **Forschung**   | Technologiebaum                                         |
| **Partner**     | Partnerverträge                                         |
| **Ausland**     | Automatischer Ausbau von Ländern (ab Europa)            |
| **Nachrichten** | Ereignisse und Meldungen                                |

**Papier-Elemente** (offizielle Dinge): Monats- und Jahresberichte, Partnerverträge, Kreditverträge,
Förderbescheide, Frequenzauktion, Siegesurkunde.

**Globus-Ansichten** (umschaltbar): Abdeckung Mobilfunk, Abdeckung Internet, Zufriedenheit,
Auslastung, Bevölkerungsdichte.

## 12. Vorschlag für die Bau-Reihenfolge (Meilensteine)

1. **Grundgerüst:** Vite + React + TS + Tailwind, GitHub Pages über `/docs`
2. **Globus:** stilisierte Erde mit Ländern, Niedersachsen mit Städten, Drehen und Zoomen, Klicks
3. **Spielschleife:** Zeit, Pause/Tempo, Monatsabrechnung, Kontostand
4. **Mobilfunk-Kern:** Mast bauen, Funkkreis, Knoten, Kabel, Rechenzentrum, ein fester Tarif → erstes Geld
5. **Tarif-Editor** für Mobilfunk
6. **Kunden & Zufriedenheit** inkl. Marktpreis
7. **Heiminternet:** Stadtausbau, Technologien, Tarife, Rechenzentrum-Kapazität
8. **Speichern/Laden** (mehrere Plätze, Export/Import)
9. **Forschungsbaum**
10. **Finanzen:** Kredite, Förderung
11. **Regionen:** Deutschland → Europa → Welt freischalten
12. **Satelliten, Partner, Marketing, Ereignisse**
13. **Automatischer Ausbau** im Ausland + Upgrade-Automatik
14. **Börse/Investoren, Siegesbildschirm**, Feinschliff und Balancing

## 13. Offene Punkte

- Konkrete Zahlen für Preise, Kosten, Reichweiten und Zufriedenheitsformel (Balancing)
- Wie lange soll ein komplettes Spiel ungefähr dauern?
- Tutorial: geführter Einstieg in Niedersachsen?
- Logo vom Spieler wählbar? (Firmenname ist seit Meilenstein 8 frei wählbar.)
- Schwierigkeitsgrade?
- Spielname
