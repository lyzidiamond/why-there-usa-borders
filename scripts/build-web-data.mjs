// Build the custom web UI's data files in web/public/data/ from the research database.
//   segments.geojson  border lines (coastlines included): id, name and category only (kept light for the map)
//   land.geojson      state + Canada/Mexico polygons for the local basemap
//   labels.json       state label points
//   stories.json      everything the panel, search, dropdowns and filters need
import fs from 'node:fs';
import { topology } from 'topojson-server';
import { feature } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import * as turf from '@turf/turf';
import { loadBorders, loadQuotes } from './load-borders.mjs';
import { CATEGORIES, categoryOf, pairName, segmentName } from './shared.mjs';

const OUT = 'web/public/data';
fs.mkdirSync(OUT, { recursive: true });
const write = (name, obj) => {
  fs.writeFileSync(`${OUT}/${name}`, JSON.stringify(obj));
  console.log(name.padEnd(18), (fs.statSync(`${OUT}/${name}`).size / 1024).toFixed(0).padStart(5), 'KB');
};
const r4 = c => [Math.round(c[0] * 1e4) / 1e4, Math.round(c[1] * 1e4) / 1e4];
const roundGeom = g => {
  const walk = a => (typeof a[0] === 'number' ? r4(a) : a.map(walk));
  return { type: g.type, coordinates: walk(g.coordinates) };
};

// --- research records ---
const records = {};
for (const b of loadBorders()) for (const s of b.segments) records[s.segment_id] = { ...s, multi: b.segments.length > 1 };
const quotes = loadQuotes();
const agreementList = JSON.parse(fs.readFileSync('data/agreements.json'));

// --- border segments ---
const lines = JSON.parse(fs.readFileSync('data/border-segments.geojson'));
const segments = { type: 'FeatureCollection', features: [] };
const stories = {};
for (const f of lines.features) {
  const r = records[f.id];
  const cat = r ? categoryOf(r.physical.type).key : 'pending';
  const name = r ? segmentName(f.properties, r, r.multi) : pairName(f.properties);
  segments.features.push({ type: 'Feature', properties: { id: f.id, name, category: cat }, geometry: roundGeom(f.geometry) });
  stories[f.id] = {
    id: f.id,
    name,
    pair: pairName(f.properties),
    border_id: f.properties.border_id,
    kind: f.properties.kind,
    states: f.properties.state_names,
    state_codes: f.properties.states,
    country: f.properties.country ?? null,
    category: cat,
    length_km: Math.round(turf.length(f)),
    ...(r && {
      physical: r.physical,
      established: r.established,
      agreements: r.agreements,
      summary: r.summary,
      points: r.points ?? [],
      quotes: quotes.forSegment(f.id),
      commentary: r.commentary ?? '',
      tags: r.tags ?? [],
      sources: r.sources ?? [],
    }),
  };
}
write('segments.geojson', segments);


// --- land polygons (same simplification as the border lines, so edges line up) ---
const states = JSON.parse(fs.readFileSync('data/raw/states.geojson'));
for (const f of states.features) f.id = f.properties.STUSPS;
let topo = topology({ states }, 1e6);
topo = presimplify(topo);
topo = simplify(topo, quantile(topo, 0.12));
const stateFeatures = feature(topo, topo.objects.states).features;
const canmex = JSON.parse(fs.readFileSync('data/raw/canmex.geojson'));
const land = { type: 'FeatureCollection', features: [
  ...stateFeatures.map(f => ({ type: 'Feature', properties: { kind: 'state', code: f.id }, geometry: roundGeom(f.geometry) })),
  ...canmex.features.map(f => ({ type: 'Feature', properties: { kind: 'neighbor', code: f.properties.ADM0_A3 },
    geometry: roundGeom(turf.simplify(f, { tolerance: 0.02, highQuality: false }).geometry) })),
] };
write('land.geojson', land);

// --- state label points: inside the largest polygon, with hand fixes for awkward shapes ---
const LABEL_FIX = { FL: [-81.7, 28.3], MI: [-84.7, 43.4], LA: [-92.4, 31.0], ID: [-114.6, 43.9], MD: [-76.8, 39.1], VA: [-78.6, 37.6], HI: [-157.5, 20.6], AK: [-152, 64.2], KY: [-85.3, 37.5], NY: [-75.3, 42.9], CA: [-119.6, 37.2], MA: [-72.0, 42.35], NJ: [-74.5, 40.1] };
const labels = stateFeatures.filter(f => f.id !== 'DC').map(f => {
  if (LABEL_FIX[f.id]) return { code: f.id, at: LABEL_FIX[f.id] };
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const biggest = turf.polygon(polys.reduce((a, b) => (turf.area(turf.polygon(b)) > turf.area(turf.polygon(a)) ? b : a)));
  let pt = turf.centerOfMass(biggest);
  if (!turf.booleanPointInPolygon(pt, biggest)) pt = turf.pointOnFeature(biggest);
  return { code: f.id, at: r4(pt.geometry.coordinates) };
});
write('labels.json', labels);

// --- stories: segments, agreements (only those used), categories, tags ---
const used = new Map();
for (const s of Object.values(stories)) for (const id of s.agreements ?? []) used.set(id, [...(used.get(id) ?? []), s.id]);
const agreements = {};
for (const a of agreementList) if (used.has(a.id)) {
  const { verify, reviewed, ...pub } = a; // fact-checking notes, not for readers
  agreements[a.id] = { ...pub, quotes: quotes.forAgreement(a.id), segments: used.get(a.id) };
}
const tagCount = {};
for (const s of Object.values(stories)) for (const t of s.tags ?? []) tagCount[t] = (tagCount[t] ?? 0) + 1;
write('stories.json', {
  segments: stories,
  agreements,
  categories: CATEGORIES.map(({ key, label, color }) => ({ key, label, color })),
  states: [...new Map(lines.features.flatMap(f => f.properties.states.map((c, i) => [c, f.properties.state_names[i]]))).entries()]
    .map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name)),
  tags: Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count })),
});
