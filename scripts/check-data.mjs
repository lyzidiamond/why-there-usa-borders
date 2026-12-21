// Validate the research database: missing agreements, unknown tags, segments without geometry.
import fs from 'node:fs';
import { loadBorders } from './load-borders.mjs';
const agreements = new Set(JSON.parse(fs.readFileSync('data/agreements.json')).map(a => a.id));
const TAGS = new Set(['original-colony','royal-charter','slavery','civil-war','geography','river','mountains','graticule','survey-error','surveying','indian-removal','treaty-with-spain','treaty-with-britain','treaty-with-mexico','railroad','industry','water-access','congressional-equality','boundary-dispute','supreme-court','lake-access','land-speculation','mormon','gold-rush','seaward-boundary','offshore-oil']);
const lines = new Set(JSON.parse(fs.readFileSync('data/border-lines.geojson')).features.map(f => f.id));
let problems = 0;
const missing = new Map();
for (const b of loadBorders()) {
  if (!lines.has(b.border_id)) { console.log('no geometry for border', b.border_id); problems++; }
  for (const s of b.segments) {
    if (!s.summary || !s.points?.length) { console.log('missing summary/points', s.segment_id); problems++; }
    for (const a of s.agreements) if (!agreements.has(a)) missing.set(a, [...(missing.get(a) ?? []), s.segment_id]);
    for (const t of s.tags) if (!TAGS.has(t)) { console.log('unknown tag', t, 'in', s.segment_id); problems++; }
  }
}
for (const [a, segs] of missing) { console.log('missing agreement', a, '←', segs.join(', ')); problems++; }
console.log(problems ? `${problems} problems` : 'ok');
