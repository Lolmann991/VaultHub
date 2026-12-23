// Gemeinsames Raster des ganzen Turms (alle Masse in cm, z = 0 ist die Oberkante des Bodens in E0).
// Baukoerper: 13 x 13 Fundamente (104 m), aussen herum 4 m Platz fuer die Fassaden-Deko.
// Zusammen sind das genau 14 x 14 Fundamente (112 x 112 m) ueber die ganze Hoehe.
const CELL = 800;
const N = 13;
const c = (i) => (i - 6) * CELL; // Mitte der Zelle i (0..12), gleich fuer X und Y
const BODY = 5200; // Aussenflaeche der massiven Wand
const INNER = 4400; // Innenflaeche der massiven Wand
const OUTER = 5600; // Aussenkante der Deko = 14 Fundamente
const T = (t) => -5400 + 400 * t; // Mitte der Deko-Kachel t (0..27)

// Stapel des Turms: Sockel, Fabrik (beliebig oft), Mitte, Kommando. Pruefung und Uebersicht rechnen mit FAB_N Stueck.
const FAB_N = 2, FAB_H = 3200, FAB_FLOORS = 6;
const E0 = { id: 'E0', name: 'EINGANG + LAGER', z: 0, h: 2400, belt: true, liftB: true };
const FAB0 = E0.h; // Unterkante der ersten Fabrik
const FAB = Array.from({ length: FAB_FLOORS }, (_, n) => ({ id: `F${n + 1}`, nr: n + 1, name: 'FABRIK', z: FAB0 + n * FAB_H, h: FAB_H, belt: n % 3 === 2, liftB: n >= 3 }));
const TOP0 = FAB0 + FAB_N * FAB_FLOORS * FAB_H;
const E1 = { id: 'E1', name: 'FERTIGUNG', z: TOP0, h: 4800, belt: false };
const E2 = { id: 'E2', name: 'ENERGIE', z: E1.z + E1.h, h: 4800, belt: true };
const E3 = { id: 'E3', name: 'KOMMANDO', z: E2.z + E2.h, h: 6400, belt: true };
const ROOF = E3.z + E3.h;
const FILES = { sockel: 'NeonTower_Teil1_Sockel', fabrik: 'NeonTower_Teil2_Fabrik', mitte: 'NeonTower_Teil3_Mitte', kommando: 'NeonTower_Teil4_Kommando' };
const STACK = [[FILES.sockel, -400], ...Array.from({ length: FAB_N }, (_, n) => [FILES.fabrik, FAB0 + n * FAB_FLOORS * FAB_H]), [FILES.mitte, E1.z], [FILES.kommando, E3.z]];
const FLOORS = [E0, ...Array.from({ length: FAB_N }, (_, n) => FAB.map((f) => ({ ...f, z: f.z + n * FAB_FLOORS * FAB_H, copy: n }))).flat(), E1, E2, E3];
const WIN = 15; // Reihen der Fensterfront in E3 (60 m)

// Kern im Nordwesten, auf jeder Etage an derselben Stelle.
// Ein Fahrstuhl schafft hoechstens 196 m, deshalb zwei Schaechte an der Westwand, Tueren nach Sueden:
//   A startet am Boden eines Teils, B endet an der Decke eines Teils. Umgestiegen wird auf einer gemeinsamen Etage.
const LIFT = { A: { i: 1, j: 11 }, B: { i: 1, j: 8 } };
const STAIR = [{ i: 2, j: 10 }, { i: 2, j: 11 }]; // Geruesttreppe, die hinteren 4 m sind der Kabelschacht
const LOG = [{ i: 5, j: 10 }, { i: 5, j: 11 }]; // Foerderschacht 8 x 16 m fuer Foerderlifte und Rohre
const RISER_X = c(2); // Steigleitung an der Nordwand des Schachts
const isIn = (l, i, j) => l.some((s) => s.i === i && s.j === j);

// Zonen je Etage (Zellen des 13er-Rasters, innen 1..11), Schalterplatz an der Wand.
// nur: true = zweiter Schalter fuer dieselbe Flaeche
const std = (w) => [
  { id: 'SW', name: `${w} SW`, x0: 1, x1: 5, y0: 1, y1: 5, sw: { side: 'W', u: -2400 }, prio: 4 },
  { id: 'SO', name: `${w} SO`, x0: 7, x1: 11, y0: 1, y1: 5, sw: { side: 'O', u: -2400 }, prio: 3 },
  { id: 'NO', name: `${w} NO`, x0: 7, x1: 11, y0: 7, y1: 11, sw: { side: 'O', u: 2400 }, prio: 2 },
  { id: 'NW', name: `${w} NW`, x0: 2, x1: 5, y0: 7, y1: 8, sw: { side: 'W', u: -800 }, prio: 5 },
];
const halle = () => [
  { id: 'SUED', name: 'SÜD-WEST', titel: 'Halle Süd', x0: 1, x1: 11, y0: 1, y1: 5, sw: { side: 'W', u: -2400 }, prio: 3 },
  { id: 'SO', nur: true, name: 'SÜD-OST', sw: { side: 'O', u: -2400 }, prio: 4 },
  { id: 'NO', name: 'NORD-OST', titel: 'Halle Nord-Ost', x0: 7, x1: 11, y0: 7, y1: 11, sw: { side: 'O', u: 2400 }, prio: 2 },
  { id: 'NW', name: 'NORD-WEST', titel: 'Halle Nord-West', x0: 2, x1: 5, y0: 7, y1: 8, sw: { side: 'W', u: -800 }, prio: 5 },
];
const ZONES = {
  E0: std('LAGER'),
  ...Object.fromEntries([...FAB.map((f) => f.id), 'E1', 'E2'].map((id) => [id, halle()])),
  E3: [
    { id: 'HUB', name: 'HUB', x0: 1, x1: 2, y0: 1, y1: 5, sw: { side: 'W', u: -2400 }, prio: 1 },
    { id: 'DESIGNER', name: 'BLUEPRINT DESIGNER', x0: 4, x1: 11, y0: 1, y1: 8, sw: { side: 'O', u: -2400 }, prio: 4 },
    { id: 'WERKSTATT', name: 'WERKSTATT', x0: 4, x1: 11, y0: 10, y1: 11, sw: { side: 'O', u: 2400 }, prio: 2 },
    { id: 'FREI', name: 'FREIE ZONE', x0: 1, x1: 2, y0: 6, y1: 8, sw: { side: 'W', u: 800 }, prio: 5 },
  ],
  DACH: [
    { id: 'SPACE ELEVATOR', name: 'SPACE ELEVATOR', x0: 5, x1: 11, y0: 1, y1: 7 },
    { id: 'DACH W', name: 'DACH FREI', x0: 1, x1: 3, y0: 1, y1: 7 },
    { id: 'DACH N', name: 'DACH FREI', x0: 4, x1: 6, y0: 9, y1: 11 },
  ],
};
const SPIRE = { x0: 8, x1: 10, y0: 9, y1: 11 };

const line = (rot) => ({ pattern: 'Zones/ZoneLine', patternRotation: rot });
const full = { pattern: 'Zones/ZoneFull', patternRotation: 0 };
const path = (rot) => ({ pattern: 'Pathways/PathStraight', patternRotation: rot }); // 0 = entlang X, 1 = entlang Y
const split = (rot) => ({ pattern: 'Pathways/PathSplit', patternRotation: rot }); // Abzweig 0:-Y 1:+X 2:+Y 3:-X
const inR = (r, i, j) => i >= r.x0 && i <= r.x1 && j >= r.y0 && j <= r.y1;
function zoneEdge(z, i, j) {
  if (j === z.y0) return line(0);
  if (j === z.y1) return line(2);
  if (i === z.x0) return line(3);
  if (i === z.x1) return line(1);
  return {};
}

// Bodenmuster der Zelle (i, j) auf Etage id
function pattern(id, i, j) {
  if (id === 'DACH') {
    if (inR(SPIRE, i, j)) return {};
    if (i === 1 && (j === 10 || j === 9)) return path(1);
    if (i === 4 && j <= 7) return path(1);
    if (j === 8) return i === 4 ? split(0) : i === 1 ? split(2) : path(0);
  } else if (id === 'E3') {
    if (i === 6 && j === 6) return full; // Zielfeld fuer Teil 3, liegt spaeter unter dem Blueprint Designer
    if (j === 9) return i === 3 ? split(0) : path(0);
    if (i === 3 && j < 9) return path(1);
    if (i === 1 && j === 10) return path(1);
    if (i === 3 && j >= 10) return full; // Technik
  } else {
    if (i === 6 && j === 6) return full; // Mitte: hier beim Aufsetzen des naechsten Teils hinzielen
    if (i === 6 && j > 6) return j === 9 ? split(3) : path(1);
    if (j === 6) return path(0);
    if (i === 1 && j >= 7) return path(1);
    if (j === 9 && i <= 5) return path(0);
    if (i >= 3 && i <= 4 && j >= 10) return full; // Technik
  }
  const z = ZONES[id].find((r) => !r.nur && inR(r, i, j));
  return z ? zoneEdge(z, i, j) : {};
}

module.exports = { CELL, N, c, BODY, INNER, OUTER, T, E0, E1, E2, E3, FAB, FAB_N, FAB_H, FAB_FLOORS, FLOORS, ROOF, STACK, FILES, WIN, LIFT, STAIR, LOG, isIn, RISER_X, ZONES, SPIRE, pattern, inR };
