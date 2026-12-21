// Build one line feature per border: every state-state pair, plus each state's
// Canada/Mexico border, and each state's coastline (ocean or Great Lakes shore).
import fs from 'node:fs';
import { topology } from 'topojson-server';
import { mesh } from 'topojson-client';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import * as turf from '@turf/turf';

const states = JSON.parse(fs.readFileSync('data/raw/states.geojson'));
const canmex = JSON.parse(fs.readFileSync('data/raw/canmex.geojson'));
for (const f of states.features) f.id = f.properties.STUSPS;

let topo = topology({ states }, 1e6);
topo = presimplify(topo);
topo = simplify(topo, quantile(topo, 0.12)); // keep ~12% most significant points
const geoms = topo.objects.states.geometries;
const name = Object.fromEntries(states.features.map(f => [f.id, f.properties.NAME]));

const round = c => [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];
const clean = g => ({ type: 'MultiLineString', coordinates: g.coordinates.map(l => l.map(round)) });

// shared borders
const pairs = new Set();
const out = [];
const ids = geoms.map(g => g.id);
for (const a of ids) for (const b of ids) {
  if (a >= b) continue;
  const m = mesh(topo, topo.objects.states, (x, y) => (x.id === a && y.id === b) || (x.id === b && y.id === a));
  if (!m.coordinates.length) continue;
  const [s1, s2] = [a, b].sort();
  out.push({ type: 'Feature', id: `${s1}-${s2}`, properties: { border_id: `${s1}-${s2}`, kind: 'interstate', states: [s1, s2], state_names: [name[s1], name[s2]] }, geometry: clean(m) });
}

// exteriors: split into international vs coast by proximity to Canada/Mexico
const zones = canmex.features.map(f => ({ code: f.properties.ADM0_A3, poly: turf.buffer(turf.simplify(f, { tolerance: 0.005 }), 4, { units: 'kilometers' }) }));
const coasts = [];
for (const s of ids) {
  const ext = mesh(topo, topo.objects.states, (x, y) => x === y && x.id === s);
  const parts = {}; // code -> list of lines
  for (const line of ext.coordinates) {
    let cur = null, curCode = null;
    for (const c of line) {
      const z = zones.find(z => turf.booleanPointInPolygon(c, z.poly));
      const code = z ? z.code : 'COAST';
      if (code !== curCode) {
        if (cur && cur.length > 1) (parts[curCode] ??= []).push(cur);
        cur = cur && cur.length ? [cur[cur.length - 1], c] : [c];
        curCode = code;
      } else cur.push(c);
    }
    if (cur && cur.length > 1) (parts[curCode] ??= []).push(cur);
  }
  for (const [code, lines] of Object.entries(parts)) {
    const geom = clean({ coordinates: lines });
    if (code === 'COAST') { coasts.push({ type: 'Feature', id: `${s}-coast`, properties: { border_id: `${s}-coast`, kind: 'coast', states: [s], state_names: [name[s]] }, geometry: geom }); continue; }
    const len = turf.length({ type: 'Feature', geometry: geom, properties: {} });
    if (len < 15) continue; // ignore slivers (e.g. coast points near Canada)
    const country = code === 'CAN' ? 'Canada' : 'Mexico';
    out.push({ type: 'Feature', id: `${s}-${code}`, properties: { border_id: `${s}-${code}`, kind: 'international', states: [s], state_names: [name[s]], country, length_km: Math.round(len) }, geometry: geom });
  }
}
// coastlines (ocean and Great Lakes shores) are borders too, with ids like FL-coast
out.push(...coasts);
for (const f of out) f.properties.length_km ??= Math.round(turf.length(f));
fs.writeFileSync('data/border-lines.geojson', `${JSON.stringify({ type: 'FeatureCollection', features: out }, null, 2)}\n`);
console.log('borders', out.length, 'interstate', out.filter(f => f.properties.kind === 'interstate').length, 'coast', coasts.length);
console.log(out.filter(f => f.properties.kind === 'international').map(f => `${f.id}:${f.properties.length_km}`).join(' '));
