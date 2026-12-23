// Liest die fertigen Blueprints neu ein, setzt sie zum ganzen Turm zusammen und prueft:
// Masse, Ueberschneidungen, Kabelwege, Befestigung an Waenden, Treppen, Fahrstuhl und Bauflaechen.
const fs = require('fs');
const path = require('path');
const { Parser } = require('@etothepii/satisfactory-file-parser');
const dir = path.join(__dirname, '..', 'blueprints');
const R = require('./raster');
const PARTS = R.STACK, E3 = R.E3.z, ROOF = R.ROOF;
const read = (f) => new Uint8Array(fs.readFileSync(path.join(dir, f))).buffer;
const cls = (o) => o.typePath.split('.').pop();
const errs = []; const err = (m) => { errs.push(m); };

const all = [];
PARTS.forEach(([name, base], p) => {
  const b = Parser.ParseBlueprintFiles(name, read(name + '.sbp'), read(name + '.sbpcfg'), { throwErrors: true });
  for (const o of b.objects) { o.part = p + 1; o.base = base; all.push(o); }
  console.log(name, b.objects.length, 'Objekte, Raster', JSON.stringify(b.header.designerDimension));
});
const ents = all.filter((o) => o.type === 'SaveEntity');
const W = (o, v) => ({ x: v.x, y: v.y, z: v.z + o.base });
const pos = (o) => W(o, o.transform.translation);
const rot = (q, v) => { // Vektor mit Quaternion drehen
  const { x, y, z, w } = q; const t = { x: 2 * (y * v.z - z * v.y), y: 2 * (z * v.x - x * v.z), z: 2 * (x * v.y - y * v.x) };
  return { x: v.x + w * t.x + y * t.z - z * t.y, y: v.y + w * t.y + z * t.x - x * t.z, z: v.z + w * t.z + x * t.y - y * t.x };
};
const add = (a, b, k = 1) => ({ x: a.x + k * b.x, y: a.y + k * b.y, z: a.z + k * b.z });

// ---- Fahrstuehle aus den Dateien
const lifts = ents.filter((o) => cls(o) === 'Build_Elevator_C').map((o) => { const p = pos(o); const infos = o.properties.mFloorStopInfos.values;
  const stops = infos.map((i) => pos(all.find((e) => e.part === o.part && e.instanceName === i.properties.FloorStop.value.pathName)).z);
  return { x: p.x, y: p.y, z0: p.z, z1: p.z + o.properties.mHeight.value, stops, names: infos.map((i) => i.properties.FloorName.value) }; }).sort((a, b) => a.z0 - b.z0);
for (const l of lifts) if (l.z1 - l.z0 > 19600) err('Fahrstuhl hoeher als 196 m');
for (let i = 0; i < lifts.length; i++) for (let j = i + 1; j < lifts.length; j++) { const a = lifts[i], b = lifts[j]; if (a.x === b.x && a.y === b.y && Math.min(a.z1, b.z1) > Math.max(a.z0, b.z0)) err('Fahrstuehle stecken ineinander'); }
for (let i = 1; i < lifts.length; i++) if (!lifts[i].stops.some((z) => lifts[i - 1].stops.includes(z))) err('kein Umstieg vor Fahrstuhl ' + (i + 1));
for (const z of [...R.FLOORS.map((f) => f.z), ROOF]) if (!lifts.some((l) => l.stops.includes(z))) err('kein Halt auf ' + z / 100 + ' m');
console.log(lifts.length, 'Fahrstuehle:', lifts.map((l) => `${l.y > 3000 ? 'A' : 'B'} ${l.z0 / 100}-${Math.max(...l.stops) / 100} m`).join(', '));

// ---- feste Koerper
const box = (o) => {
  const c = cls(o), p = pos(o);
  if (c === 'Build_Foundation_Concrete_8x4_C') return [p.x - 400, p.x + 400, p.y - 400, p.y + 400, p.z - 200, p.z + 200];
  if (c === 'Build_Foundation_Concrete_8x1_C') return [p.x - 400, p.x + 400, p.y - 400, p.y + 400, p.z - 50, p.z + 50];
  if (c === 'Build_PillarMiddle_Concrete_C') return [p.x - 200, p.x + 200, p.y - 200, p.y + 200, p.z - 200, p.z + 200];
  if (c === 'Build_Wall_Concrete_8x4_Window_03_C') {
    const f = rot(o.transform.rotation, { x: 0, y: 1, z: 0 }); const ex = Math.abs(f.x) * 400 + Math.abs(f.y) * 25, ey = Math.abs(f.y) * 400 + Math.abs(f.x) * 25;
    return [p.x - ex, p.x + ex, p.y - ey, p.y + ey, p.z, p.z + 400];
  }
  return null;
};
const solids = ents.map((o) => ({ o, b: box(o) })).filter((s) => s.b);
const grid = new Map(); const key = (x, y, z) => `${Math.floor(x / 800)},${Math.floor(y / 800)},${Math.floor(z / 800)}`;
for (const s of solids) for (let x = Math.floor(s.b[0] / 800); x <= Math.floor((s.b[1] - 1) / 800); x++) for (let y = Math.floor(s.b[2] / 800); y <= Math.floor((s.b[3] - 1) / 800); y++) for (let z = Math.floor(s.b[4] / 800); z <= Math.floor((s.b[5] - 1) / 800); z++) { const k = `${x},${y},${z}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
const hit = (p, m = 1) => (grid.get(key(p.x, p.y, p.z)) || []).find(({ b }) => p.x > b[0] + m && p.x < b[1] - m && p.y > b[2] + m && p.y < b[3] - m && p.z > b[4] + m && p.z < b[5] - m);
let ov = 0;
for (const list of grid.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
  const a = list[i].b, b = list[j].b;
  if (Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 1 && Math.min(a[5], b[5]) - Math.max(a[4], b[4]) > 1) ov++;
}
if (ov) err(`${ov} Ueberschneidungen fester Koerper`);
const lim = [0, 1, 2, 3, 4, 5].map((i) => (i % 2 ? Math.max : Math.min)(...solids.map((s) => s.b[i])));
console.log('Turm von', lim.map((v) => v / 100).join(' / '), 'm');
if (lim[0] < -5600 || lim[1] > 5600 || lim[2] < -5600 || lim[3] > 5600) err('groesser als 14 x 14 Fundamente');

// ---- Wandteile: vor der Wand frei, dahinter Beton
let nSign = 0, nOut = 0;
const seen = new Set();
for (const o of ents) {
  const c = cls(o), p = pos(o), q = o.transform.rotation;
  if (Math.max(Math.abs(p.x), Math.abs(p.y)) > 5601) err(`${c} ragt ueber 112 m hinaus`);
  if (/WidgetSign/.test(c)) {
    nSign++;
    const n = rot(q, { x: 0, y: 1, z: 0 });
    const w = /Huge/.test(c) ? [790, 390] : /Large/.test(c) ? [390, 190] : [190, 20];
    const p7 = { x: p.x + Math.abs(n.y) * 7, y: p.y + Math.abs(n.x) * 7, z: p.z + 7 }; // nicht genau auf einer Fuge messen
    if (!hit(add(p7, n, -40))) err(`Schild haengt in der Luft ${c} Teil ${o.part} ${JSON.stringify(p)}`);
    for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const e = add(p, rot(q, { x: a * w[0], y: 5, z: b * w[1] }));
      if (hit(e)) { err(`Schild steckt im Beton ${c} Teil ${o.part} ${JSON.stringify(p)}`); break; }
    }
    const k = [p.x, p.y, p.z].map(Math.round).join(); if (seen.has(k)) err('Schild doppelt ' + k); seen.add(k);
  }
  if (/PowerPoleWall|FloodlightWall/.test(c)) {
    nOut++;
    const n = rot(q, { x: 1, y: 0, z: 0 });
    const p7 = { x: p.x + Math.abs(n.y) * 7, y: p.y + Math.abs(n.x) * 7, z: p.z + 7 };
    if (!hit(add(p7, n, -10))) err(`${c} ohne Wand Teil ${o.part} ${JSON.stringify(p)}`);
    if (hit(add(p7, n, 60))) err(`${c} zeigt in den Beton Teil ${o.part} ${JSON.stringify(p)}`);
  }
}

// ---- Kabel
const byName = new Map(); all.forEach((o) => byName.set(o.part + o.instanceName, o));
const use = {}; let far = 0, inC = 0, len = 0, nW = 0; const graph = new Map(); const link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!graph.has(x)) graph.set(x, []); graph.get(x).push(y); } };
const zoneHits = { Fahrstuhl: 0, Treppe: 0, Designer: 0 };
for (const o of ents.filter((e) => cls(e) === 'Build_PowerLine_C')) {
  nW++;
  const L = o.properties.mWireInstances.values[0].properties.Locations; const a = W(o, L[0].value), b = W(o, L[1].value);
  const s = o.specialProperties.source.pathName, t = o.specialProperties.target.pathName;
  for (const n of [s, t]) { const k = o.part + n; if (!byName.has(k)) err('Kabel ohne Anschluss'); use[k] = (use[k] || 0) + 1; }
  link(o.part + s, o.part + t);
  const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); len += d;
  if (d > 10000) err('Kabel zu lang');
  const house = Math.max(Math.abs(a.y), Math.abs(b.y)) > 5200; // Hausanschluss geht durch die Wand
  for (let i = 1; i < 40; i++) {
    const p = add(a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, i / 40);
    if (house) continue;
    if (hit(p)) inC++;
    const wall = 4400 - Math.max(Math.abs(p.x), Math.abs(p.y)); far = Math.max(far, wall);
    if (lifts.some((l) => Math.abs(p.x - l.x) < 380 && Math.abs(p.y - l.y) < 380 && p.z > l.z0 && p.z < l.z1)) zoneHits.Fahrstuhl++;
    if (p.x > -3600 && p.x < -2800 && p.y > 2800 && p.y < 4000) zoneHits.Treppe++;
    if (p.x > -1700 && p.x < 4100 && p.y > -4100 && p.y < 1700 && p.z > E3 && p.z < E3 + 4900) zoneHits.Designer++;
  }
}
if (inC) err(`${inC} Kabelpunkte im Beton`);
if (far > 220) err(`Kabel ${far} cm von der Wand entfernt`);
for (const [k, v] of Object.entries(zoneHits)) if (v) err(`Kabel laeuft durch: ${k} (${v})`);
for (const [k, n] of Object.entries(use)) { const m = /WallOutlet|PowerPoleWall/.test(k) ? 7 : 1; if (n > m) err(`${n} Kabel an ${k}`); }
console.log(nW, 'Kabel,', Math.round(len / 100), 'm, groesster Abstand zur Wand', Math.round(far), 'cm,', nOut, 'Wandhalter/Strahler,', nSign, 'Schilder');
// Zusammenhang: innerhalb jedes Teils muss alles an einem Netz haengen (Schalter leiten durch)
for (let p = 1; p <= PARTS.length; p++) {
  for (const o of all.filter((x) => x.part === p && cls(x) === 'Build_PriorityPowerSwitch_C')) link(p + o.instanceName + '.PowerConnection1', p + o.instanceName + '.PowerConnection2');
  const nodes = [...graph.keys()].filter((k) => k.startsWith(String(p))); const vis = new Set([nodes[0]]); const st = [nodes[0]];
  while (st.length) for (const n of graph.get(st.pop())) if (!vis.has(n)) { vis.add(n); st.push(n); }
  if (vis.size !== nodes.length) err(`Teil ${p}: Stromnetz nicht zusammenhaengend ${vis.size}/${nodes.length}`);
  const dead = all.filter((o) => o.part === p && /FloodlightWall_C.*PowerConnection$|PowerPoleWall.*PowerConnection$|PrioritySwitch.*PowerConnection/.test(o.instanceName) && !use[p + o.instanceName]);
  if (dead.length) err(`Teil ${p}: ${dead.length} Anschluesse ohne Kabel`);
}

// ---- Treppe: von E0 bis Dach begehbar, 2,2 m Kopfhoehe frei
const st = ents.filter((o) => cls(o) === 'Build_CatwalkStairs_C').map((o) => ({ p: pos(o), up: rot(o.transform.rotation, { x: 1, y: 0, z: 0 }) })).sort((a, b) => a.p.z - b.p.z);
if (st.length * 400 !== ROOF) err('Treppe endet nicht am Dach');
st.forEach((s, i) => {
  if (s.p.z !== i * 400) err('Treppenhoehe falsch bei ' + s.p.z);
  for (const f of [-190, -100, 0, 100, 190]) for (const h of [60, 220]) for (const w of [-150, 150]) {
    const q = { x: s.p.x + s.up.x * f + s.up.y * w, y: s.p.y + s.up.y * f + s.up.x * w, z: s.p.z + 200 + f + h };
    if (hit(q)) err('Treppe blockiert bei ' + JSON.stringify(q));
  }
});
const land = ents.filter((o) => /Build_Catwalk(Corner|Cross)_C/.test(cls(o))).map(pos);
for (const p of land) for (const h of [20, 210]) if (hit({ ...p, z: p.z + h })) err('Podest blockiert ' + JSON.stringify(p));
console.log(st.length, 'Treppenlaeufe von', st[0].p.z / 100, 'bis', st[st.length - 1].p.z / 100 + 4, 'm; Grundrissplaetze', new Set(st.map((s) => s.p.x + ',' + s.p.y)).size);

// ---- freie Volumen: Fahrstuhl, Designer Mk3, HUB, Space Elevator, Tore
const free = (name, x0, x1, y0, y1, z0, z1) => {
  for (const { o, b } of solids) if (Math.min(b[1], x1) - Math.max(b[0], x0) > 1 && Math.min(b[3], y1) - Math.max(b[2], y0) > 1 && Math.min(b[5], z1) - Math.max(b[4], z0) > 1) { err(`${name} blockiert von ${cls(o)} ${JSON.stringify(pos(o))}`); return; }
  for (const o of ents) { const c = cls(o); if (box(o) || /Elevator|PowerLine/.test(c)) continue; const p = pos(o); if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1 && p.z > z0 && p.z < z1) { err(`${name}: ${c} im Weg ${JSON.stringify(p)}`); return; } }
  console.log('frei:', name);
};
for (const l of lifts) {
  free(`Fahrstuhl ab ${l.z0 / 100} m`, l.x - 400, l.x + 400, l.y - 400, l.y + 400, l.z0, l.z1);
  for (const z of l.stops) free(`  Tuer bei ${z / 100} m`, l.x - 250, l.x + 300, l.y - 1100, l.y - 400, z + 1, z + 300);
}
for (const f of R.FLOORS.slice(1, -2)) free(`Foerderschacht ${f.id} bei ${f.z / 100} m`, 0 - 1200, -400, 2800, 4300, f.z - 101, f.z + 900);
free('Blueprint Designer Mk3 (58x58x49 m)', -1700, 4100, -4100, 1700, E3 + 1, E3 + 4900);
free('HUB (14x20 m)', -4300, -2900, -4300, -2700, E3 + 1, E3 + 900);
free('Space Elevator (54x54 m)', -1100, 4300, -4300, 1100, ROOF + 1, ROOF + 11800);
free('Suedtor', -1200, 1200, -5600, -4400, 1, 799);
free('Nordtor', -1200, 1200, 4400, 5600, 1, 799);

console.log(errs.length ? `FEHLER (${errs.length}):\n` + [...new Set(errs)].slice(0, 40).join('\n') : 'ALLES OK');
process.exit(errs.length ? 1 : 0);
