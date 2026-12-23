// Liest die fertigen Blueprints und schreibt uebersicht/index.html: Ansicht, Schnitt und Grundrisse als Plan.
const fs = require('fs');
const path = require('path');
const { Parser } = require('@etothepii/satisfactory-file-parser');
const R = require('./raster');
const dir = path.join(__dirname, '..', 'blueprints');
const PARTS = R.STACK;
const read = (f) => new Uint8Array(fs.readFileSync(path.join(dir, f))).buffer;
const S = [], W = [], G = []; // Koerper, Kabel, Schilder (alles in dm, ganzzahlig)
const el = []; // Elektrik
const lifts = [];
const d = (v) => Math.round(v / 10);
PARTS.forEach(([name, base]) => {
  const b = Parser.ParseBlueprintFiles(name, read(name + '.sbp'), read(name + '.sbpcfg'));
  for (const o of b.objects) {
    if (o.type !== 'SaveEntity') continue;
    const c = o.typePath.split('.').pop(), p = o.transform.translation, z = p.z + base, q = o.transform.rotation;
    if (c === 'Build_PowerLine_C') { const L = o.properties.mWireInstances.values[0].properties.Locations; W.push([L[0].value, L[1].value].flatMap((v) => [d(v.x), d(v.y), d(v.z + base)])); }
    else if (/WidgetSign/.test(c)) {
      const n = { x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z) };
      const vert = Math.abs(q.y) > 0.3 || Math.abs(q.x) > 0.3;
      const bg = o.properties.mBackgroundColor.value; const hell = bg.r > 0.5 ? 0 : bg.b > 0.5 ? 1 : 2;
      const [w, h] = /Huge/.test(c) ? [160, 80] : /Large/.test(c) ? [80, 40] : vert ? [5, 40] : [40, 5];
      const t = o.properties.mPrefabTextElementSaveData.values[0].properties.Text.value;
      G.push([d(p.x), d(p.y), d(z), Math.round(n.x), Math.round(n.y), w, h, hell, t]);
    } else {
      const k = { Build_Foundation_Concrete_8x4_C: 0, Build_Foundation_Concrete_8x1_C: 1, Build_PillarMiddle_Concrete_C: 2, Build_Wall_Concrete_8x4_Window_03_C: 3, Build_CatwalkStairs_C: 4, Build_CatwalkCorner_C: 5, Build_CatwalkCross_C: 5 }[c];
      const yaw = Math.round(2 * Math.atan2(q.z, q.w) * 180 / Math.PI);
      if (k !== undefined) S.push([k, d(p.x), d(p.y), d(z), yaw]);
      if (c === 'Build_Elevator_C') lifts.push({ y: d(p.y), z0: d(z), z1: d(z + o.properties.mHeight.value) - 40 });
      const e = { Build_PowerPoleWall_Mk2_C: 0, Build_PriorityPowerSwitch_C: 1, Build_FloodlightWall_C: 2, Build_ElevatorFloorStop_C: 3 }[c];
      if (e !== undefined) el.push([e, d(p.x), d(p.y), d(z), e === 1 ? o.properties.mBuildingTag.value : '', e === 1 ? o.properties.mPriority.value : 0]);
      const m = { Build_Mam_C: 'M.A.M.', Build_WorkBench_C: 'Craft Bench', Build_Workshop_C: 'Workshop', Build_ResourceSinkShop_C: 'AWESOME Shop' }[c];
      if (m) el.push([4, d(p.x), d(p.y), d(z), m, 0]);
    }
  }
});

// ---------------------------------------------------------------- Zeichnen (statisches SVG)
const m = (v) => +(v / 10).toFixed(2);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const NEON = ['var(--mag)', 'var(--vio)', 'var(--pur)'];

// Ansicht von Sueden: x nach rechts, z nach oben, Tiefe nach y sortiert
function ansicht() {
  const X = (v) => m(v) + 62, Y = (v) => 728 - m(v);
  // nur sichtbare Teile: je Rasterfeld das vorderste
  const items = [];
  for (const [k, x, y, z] of S) {
    if (k > 3) continue;
    const w = k === 2 ? 40 : 80, h = k === 1 ? 10 : 40; const zz = k === 3 ? z + 20 : z;
    const front = y - (k === 2 ? 20 : k === 3 ? 2 : 40);
    items.push({ x, z: zz, w, h, front, k });
  }
  items.sort((a, b) => b.front - a.front);
  let out = '';
  const cover = new Map();
  // Verdeckung auf 2 m Raster
  for (const it of [...items].reverse()) {
    let vis = false;
    for (let a = it.x - it.w / 2; a < it.x + it.w / 2; a += 20) for (let b = it.z - it.h / 2; b < it.z + it.h / 2; b += 10) { const key = a + ',' + b; if (!cover.has(key)) { cover.set(key, it); vis = true; } }
    it.vis = vis;
  }
  // zusammengefasste Rechtecke je Material (Spalten verschmelzen)
  const cls = (it) => (it.k === 3 ? 'fen' : it.k === 2 ? 'pfl' : it.front > -300 ? 'hint' : 'wnd');
  const cols = {};
  for (const it of items) if (it.vis) (cols[`${cls(it)}|${it.x}|${it.w}|${it.front}`] ||= []).push(it);
  const runs = [];
  for (const [key, l] of Object.entries(cols)) {
    const [c, x, w, fr] = key.split('|'); l.sort((a, b) => a.z - b.z);
    let cur = null;
    for (const it of l) { const lo = it.z - it.h / 2, hi = it.z + it.h / 2; if (cur && Math.abs(lo - cur.hi) < 1 && c !== 'fen') cur.hi = hi; else { cur = { c, x: +x, w: +w, fr: +fr, lo, hi }; runs.push(cur); } }
  }
  runs.sort((a, b) => b.fr - a.fr);
  for (const r of runs) out += `<rect class="${r.c}" x="${X(r.x - r.w / 2)}" y="${Y(r.hi)}" width="${m(r.w)}" height="${m(r.hi - r.lo)}"/>`;
  for (const [x, y, z, , ny, w, h, col, t] of G) {
    if (ny !== -1 || (y > -500 && z < d(R.ROOF))) continue;
    out += `<rect fill="${NEON[col]}" x="${X(x - w / 2)}" y="${Y(z + h / 2)}" width="${m(w)}" height="${m(h)}"/>`;
    if (t && w >= 80) out += `<text class="st" x="${X(x)}" y="${(Y(z) + (w > 100 ? 0.9 : 0.55)).toFixed(2)}" font-size="${w > 100 ? 2.4 : t.length > 9 ? 0.9 : 1.3}" text-anchor="middle" fill="${col === 2 ? '#fff' : '#16151f'}">${esc(t)}</text>`;
  }
  const dach = d(R.ROOF), top = d(R.ROOF) + 1520;
  let marks = '';
  for (const z of [0, 240, d(R.E1.z), d(R.E3.z), dach, top]) marks += `<line class="mk" x1="-26" x2="${z === top ? 80 : 4}" y1="${Y(z)}" y2="${Y(z)}"/><text class="mt" x="-26" y="${Y(z) - 2}" font-size="7">${z / 10} m</text>`;
  return `<svg viewBox="-27 0 148 734" role="img" aria-label="Ansicht des Turms von Süden, 112 Meter breit und ${top / 10} Meter hoch">${out}<line class="mk" x1="-26" x2="120" y1="${Y(-40)}" y2="${Y(-40)}"/>${marks}</svg>`;
}

// Schnitt durch den Kern (Blick nach Westen): zeigt Fahrstuhl, Treppe, Kabel, Knoten
function schnitt() {
  const X = (v) => m(v) + 78, Y = (v) => 728 - m(v);
  const grenzen = [-40, ...PARTS.slice(1).map(([, z]) => d(z)), d(R.ROOF)];
  const T = PARTS.map(([n], i) => [`Teil ${n.match(/Teil(\d)/)[1]}`, grenzen[i], grenzen[i + 1], n.match(/Teil(\d)/)[1]]);
  let o = '';
  T.forEach(([, a, b, nr]) => { o += `<rect class="t${nr}" x="${X(-560)}" y="${Y(b)}" width="112" height="${m(b - a)}"/>`; });
  for (const l of lifts) o += `<rect class="lift" x="${X(l.y) - 3}" y="${Y(l.z1) + 0.8}" width="6" height="${m(l.z1 - l.z0) - 1.6}"/>`;
  // Schnitt bei x = -32 m (Treppe) bzw. Fahrstuhl
  for (const [k, x, y, z] of S) {
    if (k > 3) continue;
    if (k === 0 && z < 0 && x === -280) o += `<rect class="cut" x="${X(y - 40)}" y="${Y(z + 20)}" width="8" height="4"/>`;
    if (k <= 1 && x === -320 && z > 0) { const h = k ? 10 : 40; o += `<rect class="cut" x="${X(y - 40)}" y="${Y(z + h / 2)}" width="8" height="${m(h)}"/>`; }
    if (k === 1 && x === -400 && y === 320) o += '';
    if (k === 2 && Math.abs(y) === 540 && x === -260) o += `<rect class="pfl2" x="${X(y - 20)}" y="${Y(z + 20)}" width="4" height="4"/>`;
  }
  // Treppe
  for (const [k, , y, z, yaw] of S) {
    if (k === 4) o += yaw === 90 ? `<line class="tr" x1="${X(y - 20)}" y1="${Y(z)}" x2="${X(y + 20)}" y2="${Y(z + 40)}"/>` : `<line class="tr" x1="${X(y + 20)}" y1="${Y(z)}" x2="${X(y - 20)}" y2="${Y(z + 40)}"/>`;
    if (k === 5) o += `<line class="tr" x1="${X(y - 20)}" y1="${Y(z)}" x2="${X(y + 20)}" y2="${Y(z)}"/>`;
  }
  // Steigleitung und Knoten
  const riser = el.filter((e) => e[0] === 0 && e[1] === -320 && e[2] === 440).map((e) => e[3]).sort((a, b) => a - b);
  for (const w of W) if (w[0] === -320 && w[3] === -320 && w[1] > 400 && w[4] > 400) o += `<line class="ka" x1="${X(w[1])}" y1="${Y(w[2])}" x2="${X(w[4])}" y2="${Y(w[5])}"/>`;
  for (const z of riser) o += `<circle class="kn" cx="${X(434)}" cy="${Y(z)}" r="1"/>`;
  for (const z of grenzen.slice(1, -1)) o += `<line class="ve" x1="${X(434)}" y1="${Y(z - 10)}" x2="${X(434)}" y2="${Y(z + 12)}"/>`;
  // Etagen
  const titel = { E0: 'Lager', E1: 'Fertigung', E2: 'Energie', E3: 'Kommando' };
  for (const f of R.FLOORS) { const y = Y(d(f.z + f.h / 2)); o += `<text class="big" x="${X(-410)}" y="${y + 3}" font-size="9">${f.id}</text><text class="lb" x="${X(-270)}" y="${y + 2.4}" font-size="6.6">${titel[f.id] || 'Fabrik'}</text>`; }
  o += `<text class="lb" x="${X(-410)}" y="${Y(d(R.ROOF)) - 5}" font-size="6.6">Dach</text>`;
  T.forEach(([n, a, b]) => { const y = Y((a + b) / 2); o += `<line class="mk" x1="17" x2="17" y1="${Y(b) + 1}" y2="${Y(a) - 1}"/><text class="lb" x="12" y="${y}" font-size="7" text-anchor="middle" transform="rotate(-90 12 ${y})">${n}</text>`; });
  for (const z of grenzen.slice(1, -1)) o += `<circle class="ring" cx="${X(434)}" cy="${Y(z)}" r="4"/>`;
  return `<svg viewBox="1 0 148 734" role="img" aria-label="Schnitt durch das Treppenhaus: Treppe und Steigleitung laufen durch alle Etagen, sechs Fahrstühle in zwei Schächten lösen sich ab, an jeder Fuge wird ein Kabel verbunden">${o}</svg>`;
}

// Grundriss einer Etage
function plan(id) {
  const dach = id === 'DACH';
  const f = R.FLOORS.find((x) => x.id === id) || { z: R.ROOF, h: 900 };
  const X = (v) => m(v) + 57, Y = (v) => 57 - m(v); // Norden oben
  const zd = d(f.z), zt = zd + d(f.h);
  let o = '<rect class="grund" x="1" y="1" width="112" height="112"/>';
  const at = zd + 20; // Schnitt 2 m ueber dem Boden
  for (const [k, x, y, z] of S) {
    if (dach && k <= 2 && z === d(R.ROOF) + 20) o += k === 2 ? `<rect class="pfl2" x="${X(x - 20)}" y="${Y(y + 20)}" width="4" height="4"/>` : `<rect class="cut" x="${X(x - 40)}" y="${Y(y + 40)}" width="8" height="8"/>`;
    if (dach) continue;
    if (k === 0 && z === at) o += `<rect class="cut" x="${X(x - 40)}" y="${Y(y + 40)}" width="8" height="8"/>`;
    if (k === 2 && z === at) o += `<rect class="pfl2" x="${X(x - 20)}" y="${Y(y + 20)}" width="4" height="4"/>`;
    if (k === 3 && z === zd + (id === 'E3' ? 0 : 120)) { const ns = Math.abs(y) > 430; o += ns ? `<rect class="fenp" x="${X(x - 40)}" y="${Y(y) - 0.6}" width="8" height="1.2"/>` : `<rect class="fenp" x="${X(x) - 0.6}" y="${Y(y + 40)}" width="1.2" height="8"/>`; }
  }
  // Wege
  for (let i = 1; i <= 11; i++) for (let j = 1; j <= 11; j++) {
    if (R.isIn([...R.STAIR, ...(id === 'E0' || dach ? [] : R.LOG)], i, j) && !(id === 'E3' && i === 5)) continue;
    const p = id === 'E0' ? null : R.pattern(id, i, j).pattern;
    if (p && /Path/.test(p)) o += `<rect class="weg" x="${X(d(R.c(i)) - 40)}" y="${Y(d(R.c(j)) + 40)}" width="8" height="8"/>`;
  }
  if (id === 'E0') o += `<rect class="weg" x="${X(-80)}" y="${Y(560)}" width="16" height="112"/><rect class="weg" x="${X(-440)}" y="${Y(80)}" width="88" height="16"/><rect class="weg" x="${X(-440)}" y="${Y(320)}" width="36" height="8"/>`;
  // Zonen
  const lab = (x, y, t, s = 4, c = 'zl') => `<text class="${c}" x="${x}" y="${y}" font-size="${s}" text-anchor="middle">${esc(t)}</text>`;
  const lines = { 'BLUEPRINT DESIGNER': ['Blueprint', 'Designer Mk3'], 'SPACE ELEVATOR': ['Space', 'Elevator'], 'DACH FREI': ['Frei'], 'FREIE ZONE': ['Frei'], WERKSTATT: [], HUB: ['HUB'] };
  for (const z of R.ZONES[id]) {
    if (z.nur) continue;
    let x0 = d(R.c(z.x0)) - 40, x1 = d(R.c(z.x1)) + 40, y0 = d(R.c(z.y0)) - 40, y1 = d(R.c(z.y1)) + 40;
    if (id === 'E0') { const s = z.id; x0 = s === 'NW' ? -320 : s[1] === 'W' ? -400 : 80; x1 = s[1] === 'W' ? -80 : 400; y0 = s[0] === 'S' ? -400 : 80; y1 = s[0] === 'S' ? -80 : s === 'NW' ? 240 : 400; }
    o += `<rect class="zone" x="${X(x0) + 0.5}" y="${Y(y1) + 0.5}" width="${m(x1 - x0) - 1}" height="${m(y1 - y0) - 1}"/>`;
    const l = lines[z.name] || (z.titel && [z.titel]) || [z.name.charAt(0) + z.name.slice(1).toLowerCase().replace(/ (sw|so|no|nw)$/, (q) => q.toUpperCase())];
    const cx = X((x0 + x1) / 2), cy = z.id === 'HUB' ? Y(-120) : Y((y0 + y1) / 2);
    l.forEach((t, n) => { o += lab(cx, cy - (l.length - 1) * 2.4 + n * 5 + 0.2, t, x1 - x0 < 200 ? 4 : x1 - x0 < 360 && t.length > 12 ? 3.7 : 4.6); });
    if (l.length && y1 - y0 >= 160 && id !== 'E3') o += lab(cx, cy + (l.length - 1) * 2.4 + 5, `${m(x1 - x0)} × ${m(y1 - y0)} m`, 3.4, 'zl dim');
  }
  if (id === 'E3') o += `<rect class="geraet" x="${X(120 - 290)}" y="${Y(-120 + 290)}" width="58" height="58"/><rect class="geraet" x="${X(-360 - 70)}" y="${Y(-280 + 100)}" width="14" height="20"/>`;
  if (dach) {
    o += `<rect class="geraet" x="${X(160 - 270)}" y="${Y(-160 + 270)}" width="54" height="54"/>`;
    o += lab(X(240), Y(320) + 1.4, 'Spitze', 4, 'zl');
  }
  // Kern
  for (const w of new Set(lifts.filter((l) => l.z0 <= zd && l.z1 >= zd).map((l) => l.y))) o += `<rect class="lift" x="${X(-440)}" y="${Y(w + 40)}" width="8" height="8"/>`;
  if (R.ZONES[id].some((z) => z.nur)) {
    if (id === 'F1' || id === 'E1' || id === 'E2') o += `<rect class="log" x="${X(-120)}" y="${Y(440)}" width="8" height="16"/><text class="zl" x="${X(-80)}" y="${Y(360)}" font-size="3.6" text-anchor="middle" transform="rotate(-90 ${X(-80)} ${Y(360)})" dy="1.3">Schacht</text>`;
  }
  o += `<rect class="stg" x="${X(-360)}" y="${Y(400)}" width="8" height="12"/>`;
  for (let n = 1; n < 6; n++) o += `<line class="tr2" x1="${X(-360)}" x2="${X(-280)}" y1="${Y(320) - 0.4 + (n - 3) * 0.75 - 1.6}" y2="${Y(320) - 0.4 + (n - 3) * 0.75 - 1.6}"/>`;
  // Kabel
  for (const w of W) if (Math.min(w[2], w[5]) >= zd - 1 && Math.max(w[2], w[5]) <= zt + 40) { if (dach ? w[2] >= zd : Math.max(w[2], w[5]) < zt + 1) if (Math.hypot(w[0] - w[3], w[1] - w[4]) > 3) o += `<line class="ka" x1="${X(w[0])}" y1="${Y(w[1])}" x2="${X(w[3])}" y2="${Y(w[4])}"/>`; }
  o += `<circle class="kn" cx="${X(-320)}" cy="${Y(434)}" r="1.5"/>`;
  for (const e of el) {
    if (e[3] < zd || e[3] >= zt) continue;
    if (e[0] === 1) o += `<rect class="sw" x="${X(e[1]) - 1.5}" y="${Y(e[2]) - 1.5}" width="3" height="3"/>`;
    if (e[0] === 4) o += `<rect class="mach" x="${X(e[1] - 25)}" y="${Y(e[2] + 45)}" width="5" height="9"/>`;
  }
  if (id === 'E3') o += lab(X(160), Y(240) + 1.4, 'Werkstatt', 4);
  if (id === 'E0') o += lab(X(0), Y(-520) + 1.2, 'Tor', 3.8, 'zl ink') + lab(X(0), Y(520) + 1.2, 'Tor', 3.8, 'zl ink');
  if (id === 'E3') o += lab(X(160), Y(-520) + 1.2, 'Terrasse', 3.8, 'zl ink');
  return `<svg viewBox="0 0 114 114" role="img" aria-label="Grundriss ${id}">${o}</svg>`;
}
const kosten = {}; const teile = PARTS.map(([n]) => JSON.parse(fs.readFileSync(path.join(dir, n + '.stueckliste.json'))));
teile.forEach((t) => Object.entries(t.kosten).forEach(([k, v]) => (kosten[k] = (kosten[k] || 0) + v)));
const sw = el.filter((e) => e[0] === 1).map((e) => ({ tag: e[4], prio: e[5] }));

// ---------------------------------------------------------------- Seite
const NAMEN = { Cement: 'Beton', IronPlate: 'Eisenplatte', QuartzCrystal: 'Quarzkristall', HighSpeedWire: 'Quickwire', IronRod: 'Eisenstange', CopperSheet: 'Kupferblech', SteelPlateReinforced: 'Encased Industrial Beam', Cable: 'Kabel', Silica: 'Silica', IronScrew: 'Schraube', SteelPlate: 'Stahlträger', CrystalOscillator: 'Crystal Oscillator', Wire: 'Draht', HighSpeedConnector: 'High-Speed Connector', ModularFrame: 'Modular Frame', Motor: 'Motor', IronPlateReinforced: 'Verstärkte Eisenplatte' };
const zahl = (n) => n.toLocaleString('de-DE');
const maxK = Math.max(...Object.values(kosten));
const kost = Object.entries(kosten).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<li><span>${NAMEN[k] || k}</span><i style="width:${Math.max(0.6, (v / maxK) * 100).toFixed(1)}%"></i><b>${zahl(v)}</b></li>`).join('');
const swOf = (id) => el.filter((e) => e[0] === 1 && (id === 'DACH' ? e[4] === 'DACH' : e[4].startsWith(id + ' '))).map((e) => ({ t: e[4], p: e[5] })).filter((e, n, l) => l.findIndex((q) => q.t === e.t) === n).sort((a, b) => a.p - b.p);
const M = (v) => v / 100;
const topM = M(R.ROOF) + 152;
const halle = 88 * 40 + 40 * 40 + 32 * 16; // Bauflaeche einer Fabriketage in m2
const nFab = R.FAB_N * R.FAB_FLOORS;
const ETAGEN = [
  ['E0', 'E0 Eingang und Lager', `0 bis ${M(R.E0.h)} m, in Teil 1`, 'Zwei Tore mit 24 × 8 m, eins im Süden und eins im Norden. Vier Lagerflächen liegen an einem 16 m breiten Mittelweg. Außen an der Nordwand sitzt der Anschluss „STROM REIN“ für dein Stromnetz.'],
  ['F1', 'F1 bis F6 Fabrik', `je 32 m hoch, in Teil 2`, `Jede Etage hat ${zahl(halle)} m² Baufläche in drei Hallen, die größte misst 88 × 40 m ohne Wand dazwischen. Unter der Decke sind 31 m frei. Durch den Schacht (8 × 16 m) führst du Förderlifte und Rohre von Etage zu Etage. Alle sechs Etagen haben denselben Grundriss, nur die Fahrstühle wechseln: F1 bis F4 haben Schacht A in der Ecke, F4 bis F6 Schacht B weiter südlich. Die Schalter heißen auf jeder Etage gleich, nur mit F1 bis F6 davor.`],
  ['E1', 'E1 Fertigung', `${M(R.E1.z)} bis ${M(R.E2.z)} m, in Teil 3`, 'Gleiche Hallen wie in der Fabrik, aber mit 47 m freier Höhe. Hier ist Platz für besonders hohe Maschinen.'],
  ['E2', 'E2 Energie', `${M(R.E2.z)} bis ${M(R.E3.z)} m, in Teil 3`, 'Gleiche Hallen und Höhe wie E1, dazu auf jeder Seite zwei Fensterbänder mit 24 × 12 m und Neonrahmen.'],
  ['E3', 'E3 Kommando', `${M(R.E3.z)} bis ${M(R.ROOF)} m, in Teil 4`, 'Der Blueprint Designer Mk3 steht hinter einer 56 m breiten und 60 m hohen Fensterfront mit Terrasse. HUB und Designer baust du selbst auf ihre markierten Flächen, das Spiel erlaubt sie nicht in Blueprints. M.A.M., zwei Craft Benches, zwei Workshops und der AWESOME Shop sind schon drin.'],
  ['DACH', 'Dach', `ab ${M(R.ROOF)} m, in Teil 4`, `Freie Fläche für den Space Elevator, ohne Decke darüber. Daneben steht die Spitze bis ${topM} m. Fahrstuhl und Treppe enden in einem kleinen Dachhaus.`],
];
const floors = ETAGEN.map(([id, n, h, t]) => `<section class="floor" id="${id.toLowerCase()}"><figure>${plan(id)}</figure><div><h3>${n}</h3><p class="sub">${h}</p><p>${t}</p><ul class="sw">${swOf(id).map((s) => `<li><b>${s.p}</b>${esc(s.t)}</li>`).join('')}</ul></div></section>`).join('');

const html = `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Neon Tower Übersicht</title>
<meta name="claude:search" content="Bauplan für einen Neon-Turm in Satisfactory aus vier Blueprints mit stapelbarem Fabrik-Teil. Zeigt Ansicht, Schnitt durch Fahrstühle und Treppe, Grundrisse aller Etagentypen und des Dachs, Kabelwege, Schalter, Aufbauschritte und Materialbedarf. Dunkle Seite mit Magenta und Violett, technische Zeichnungen.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@600;700&family=Saira:wght@400;600&display=swap">
<style>
:root{color-scheme:dark;--bg:#14101c;--deep:#0d0a13;--field:#2b0f3a;--ink:#f3eefb;--dim:#b6a9cb;--wall:#5d5377;--rib:#3d3552;--mag:#ff3fd8;--vio:#a55bff;--pur:#6a1b7a;--cab:#ffd23f}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Saira,system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Saira Condensed","Arial Narrow",sans-serif;font-weight:700;line-height:1.05;margin:0;text-wrap:balance}
h1{font-size:clamp(40px,6vw,60px)}h2{font-size:clamp(30px,4vw,40px);margin-bottom:12px}h3{font-size:28px}
p{margin:10px 0;max-width:62ch}.sub{color:var(--dim);margin-top:4px}
.band{padding:clamp(28px,4vw,60px) max(5vw,16px)}.in{max-width:1180px;margin:auto}
svg{display:block;width:100%;height:auto}figure{margin:0}figcaption{color:var(--dim);font-size:14px;margin-top:8px}
svg text{font-family:Saira,system-ui,sans-serif}
.top{background:var(--field)}.top .in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,600px);gap:48px;align-items:start}
.paar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.plan{position:sticky;top:24px}.plan h2{margin-top:44px}
.fakten{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:26px 0 0;padding:0;list-style:none}
.fakten b{display:block;font:700 clamp(26px,3.6vw,38px)/1.1 "Saira Condensed",sans-serif;color:var(--mag)}.fakten span{color:var(--dim);font-size:14px;display:block}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:26px}nav a{flex:none;color:var(--ink);text-decoration:none;border:1px solid #6d4a86;border-radius:4px;padding:10px 14px;white-space:nowrap}nav a:hover,nav a:focus-visible{background:#4a1f62;outline:none}
.two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:40px;align-items:start}
ol{margin:0;padding:0;list-style:none;counter-reset:n}ol li{counter-increment:n;padding:12px 0 12px 44px;position:relative;border-top:1px solid #372c4a}ol li:first-child{border:0}
ol li::before{content:counter(n);position:absolute;left:0;top:9px;font:700 28px/1.1 "Saira Condensed",sans-serif;color:var(--mag)}
.key{display:flex;flex-wrap:wrap;gap:8px 22px;color:var(--dim);font-size:14px;margin:0 0 20px;padding:0;list-style:none}.key i{display:inline-block;width:14px;height:14px;margin-right:7px;vertical-align:-2px}
.floor{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:36px;padding:28px 0;border-top:1px solid #372c4a;align-items:center;scroll-margin-top:12px}
.sw{list-style:none;padding:0;margin:16px 0 0}.sw li{padding:5px 0}.sw b{display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;background:var(--field);border-radius:4px;margin-right:10px}
.kost{list-style:none;padding:0;margin:0;columns:2;column-gap:44px}.kost li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;padding:7px 0;break-inside:avoid}.kost i{grid-row:2;grid-column:1/3;height:5px;background:var(--vio)}
.wnd{fill:#352e48}.pfl{fill:#544a6c;stroke:#352e48;stroke-width:.16}.hint{fill:#6f6490}.fen{fill:#bfe3f2}
.cut{fill:var(--wall)}.pfl2{fill:var(--rib)}.grund{fill:var(--deep)}.weg{fill:#2a2238}.zone{fill:#9a5cff1c;stroke:var(--vio);stroke-width:.5}.fenp{fill:#bfe3f2}
.geraet{fill:none;stroke:var(--dim);stroke-width:.35;stroke-dasharray:1.4 1}.mach{fill:var(--dim)}
.lift{fill:var(--mag)}.stg{fill:#8f82ab}.tr{stroke:#cfc3e4;stroke-width:.55}.tr2{stroke:var(--deep);stroke-width:.35}
.ka{stroke:var(--cab);stroke-width:.65;stroke-linecap:round}.kn{fill:var(--cab)}.sw rect,rect.sw{fill:#fff}
.t1{fill:#4a1238}.t2{fill:#34165a}.t3{fill:#1c2c5c}.t2+.t2{fill:#43206f}.ve{stroke:var(--mag);stroke-width:1.5}.ring{fill:none;stroke:#fff;stroke-width:.9}.log{fill:#1f6f78}.t4{fill:#0f4a4d}
.mk{stroke:var(--dim);stroke-width:.3}.mt,.lb,.big,.zl{fill:var(--ink)}.dim{fill:#c3b6d8}.big{font-weight:600}.hi{fill:#ff9ceb}
@media(max-width:820px){.top .in,.two,.floor{grid-template-columns:minmax(0,1fr)}.plan{position:static}.paar{grid-template-columns:minmax(0,300px);justify-content:center}.kost{columns:1}.scroll{overflow-x:auto}nav a{flex:none}}
</style></head><body>
<header class="band top"><div class="in"><div class="plan"><h1>Neon Tower</h1>
<p>Vier Blueprints, alle 14 × 14 Fundamente groß: Sockel, Fabrik, Mitte und Kommando. Die Fabrik ist stapelbar. Dieser Plan zeigt den Turm mit ${R.FAB_N}× Fabrik.</p>
<ul class="fakten"><li><b>${topM} m</b><span>mit Spitze</span></li><li><b>${M(R.ROOF)} m</b><span>bis zum Dach</span></li><li><b>${nFab}</b><span>Fabriketagen</span></li></ul>
<ul class="fakten"><li><b>${zahl(nFab * halle)}</b><span>m² Fabrikfläche</span></li><li><b>+${M(R.FAB_H * R.FAB_FLOORS)} m</b><span>je weitere Fabrik</span></li><li><b>+${zahl(R.FAB_FLOORS * halle)}</b><span>m² je weitere Fabrik</span></li></ul>
<div class="scroll"><nav><a href="#e0">E0</a><a href="#f1">Fabrik</a><a href="#e1">E1</a><a href="#e2">E2</a><a href="#e3">E3</a><a href="#dach">Dach</a><a href="#material">Material</a></nav></div>
<h2>So baust du ihn auf</h2><ol>
<li><b>Teil 1 setzen</b> und außen an der Nordwand „STROM REIN“ anschließen.</li>
<li><b>Teil 2 daraufsetzen,</b> so oft du willst. Ziele auf das markierte Feld in der Mitte der Decke und behalte dieselbe Drehung bei.</li>
<li><b>Teil 3 und dann Teil 4 daraufsetzen,</b> genauso. Nach Teil 3 ragt der Fahrstuhl oben heraus, das ist richtig so.</li>
<li><b>An jeder Fuge ein Kabel ziehen.</b> Im Kabelschacht hinter der Treppe hängen dort zwei Knoten übereinander, 2,2 m auseinander und beschildert.</li></ol>
<p class="sub">Ein Fahrstuhl schafft im Spiel höchstens rund 196 m. Deshalb lösen sich zwei Schächte ab. Auf den Etagen mit dem Schild „UMSTEIGEN“ gehst du ein paar Schritte zum nächsten.</p></div>
<div class="paar"><figure>${ansicht()}<figcaption>Ansicht von Süden, gezeichnet aus den Blueprint-Dateien</figcaption></figure>
<figure>${schnitt()}<figcaption>Schnitt durch das Treppenhaus. Magenta sind die Fahrstühle, gelb die Steigleitung. Am weißen Ring verbindest du ein Kabel.</figcaption></figure></div></div></header>
<main>
<div class="band" ><div class="in"><h2>Die Etagen</h2>
<ul class="key"><li><i style="background:var(--mag)"></i>Fahrstuhl</li><li><i style="background:#8f82ab"></i>Treppe</li><li><i style="background:var(--cab)"></i>Kabel an der Wand</li><li><i style="background:#fff"></i>Priority Switch</li><li><i style="background:#1f6f78"></i>Schacht für Förderlifte</li><li><i style="border:2px solid var(--vio)"></i>Baufläche</li></ul>
<p class="sub">Norden ist oben. Die Zahl vor jedem Schalter ist seine Priorität, alle Namen kannst du im Spiel ändern.</p>${floors}</div></div>
<div class="band" style="background:var(--deep)" id="material"><div class="in"><h2>Material für den Turm mit ${R.FAB_N}× Fabrik</h2><ul class="kost">${kost}</ul>
<p class="sub">Berechnet mit den Rezepten aus Spielversion 1.0. Die Fahrstühle sind geschätzt (ein Stahlträger und ein Silica je 4 m Höhe).</p></div></div>
<div class="band"><div class="in"><h2>Im Spiel noch prüfen</h2><p>Alle Dateien sind rechnerisch geprüft: Maße, Überschneidungen, Kabelwege, Treppen und Freiräume. Im Spiel selbst wurden sie nicht getestet. Achte beim ersten Aufbau auf die Richtung der Bodenmarkierungen, die Vorderseite der Werkstattgeräte und die Ausrichtung der Strahler. Teil 2 besteht aus fast 8.000 Bauteilen, beim Setzen kann das Spiel deshalb kurz hängen. Speichere vorher.</p>
<p>Du brauchst Spielversion 1.2.4 oder neuer. Laut Patchnotes wurde dort ein Absturz beim Bauen von Fahrstühlen in Blueprints behoben.</p></div></div>
</main></body></html>`;
fs.mkdirSync(path.join(__dirname, '..', 'uebersicht'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'uebersicht', 'index.html'), html);
console.log('uebersicht/index.html', Math.round(html.length / 1024), 'KB,', W.length, 'Kabel');
