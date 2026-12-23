// Zieht echte Spielobjekte aus Beispiel-Saves/-Blueprints heraus und speichert sie als
// Vorlagen (tools/vorlagen.json). Die Generatoren klonen diese Vorlagen, damit Property-
// Typen und Komponenten exakt dem Spielformat entsprechen.
//
// Aufruf: node tools/extract-templates.js <Ordner mit den Testdateien von satisfactory-file-parser>
// (https://github.com/etothepii4/satisfactory-file-parser, Ordner src/test)
const fs = require('fs');
const path = require('path');
const { Parser } = require('@etothepii/satisfactory-file-parser');

const dir = process.argv[2];
if (!dir) {
  console.error('Bitte den Ordner mit 269.sav, Unlock-1.1.sav und two-foundations-1-2.sbp angeben.');
  process.exit(1);
}

const big = (k, v) => (typeof v === 'bigint' ? v.toString() : v);
const read = (f) => new Uint8Array(fs.readFileSync(path.join(dir, f))).buffer;

// 1) Blueprint-Kopf und Grundobjekt aus einem echten 1.2-Blueprint
const bp = Parser.ParseBlueprintFiles('two-foundations-1-2', read('two-foundations-1-2.sbp'), read('two-foundations-1-2.sbpcfg'));
const foundation = bp.objects[0];

// 2) Objekte mit Komponenten aus einem 1.0-Spielstand
const save = Parser.ParseSave('269', read('269.sav'));
const all = [];
for (const lvl of Object.values(save.levels)) all.push(...lvl.objects);

function withComponents(typeFragment, objects = all) {
  const obj = objects.find((o) => o.typePath.endsWith(typeFragment));
  if (!obj) throw new Error('Vorlage fehlt: ' + typeFragment);
  const comps = objects.filter((c) => c.instanceName.startsWith(obj.instanceName + '.'));
  return { obj, comps };
}

// 3) Fahrstuhl gibt es erst ab Spielversion 1.1
const save11 = Parser.ParseSave('Unlock-1.1', read('Unlock-1.1.sav'));
const all11 = [];
for (const lvl of Object.values(save11.levels)) all11.push(...lvl.objects);

const templates = {
  foundation,
  powerPoleMk3: withComponents('Build_PowerPoleMk3_C'),
  wallOutlet: withComponents('Build_PowerPoleWall_C'),
  ceilingLight: withComponents('Build_CeilingLight_C'),
  signLabel: withComponents('Build_StandaloneWidgetSign_SmallVeryWide_C'),
  signHuge: withComponents('Build_StandaloneWidgetSign_Huge_C'),
  powerLine: withComponents('Build_PowerLine_C'),
  wallOutletMk2: withComponents('Build_PowerPoleWall_Mk2_C'),
  floodlightWall: withComponents('Build_FloodlightWall_C'),
  elevator: withComponents('Build_Elevator_C', all11),
  elevatorStop: withComponents('Build_ElevatorFloorStop_C', all11),
  sinkShop: withComponents('Build_ResourceSinkShop_C'),
  // Werkstatt: nur Kundendaten, Rezept und ein FactoryLegs-Bauteil, keine Inventardaten
  workBench: withComponents('Build_WorkBench_C'),
  workshop: withComponents('Build_Workshop_C'),
  mam: withComponents('Build_Mam_C'),
};

// Beispiele generischer Property-Typen
const generic = {};
for (const o of all) {
  for (const p of Object.values(o.properties || {})) {
    if (p && ['BoolProperty', 'IntProperty', 'StrProperty', 'FloatProperty'].includes(p.type) && !generic[p.type]) {
      generic[p.type] = p;
    }
  }
}

const out = {
  quelle: 'Erzeugt aus den Testdateien von etothepii4/satisfactory-file-parser (MIT).',
  header: bp.header,
  config: bp.config,
  compressionInfo: bp.compressionInfo,
  templates,
  generic,
};
fs.writeFileSync(path.join(__dirname, 'vorlagen.json'), JSON.stringify(out, big, 1));
console.log('vorlagen.json geschrieben:', Object.keys(templates).join(', '));
