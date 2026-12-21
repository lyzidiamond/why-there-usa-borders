// Cut each border line into segments as described in data/borders.json.
// border.split_at: [[lon,lat], ...] cut points (snapped to the nearest vertex)
// segment.anchor: [lon,lat] a point on (or near) the segment, or segment.anchors: [[lon,lat], ...] for spread-out segments
// such as a lake shore; each cut piece goes to the segment with the anchor closest to it.
// Borders without research records become a single segment with id = border_id.
import fs from 'node:fs';
import { loadBorders } from './load-borders.mjs';
const lines = JSON.parse(fs.readFileSync('data/border-lines.geojson'));
const borders = Object.fromEntries(loadBorders().map(b => [b.border_id, b]));
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
// squared distance from point p to polyline (planar, in degrees: fine for picking the nearest piece)
function distToLine(p, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len)) : 0;
    best = Math.min(best, d2(p, [a[0] + t * dx, a[1] + t * dy]));
  }
  return best;
}

const out = [];
for (const f of lines.features) {
  const b = borders[f.id];
  const parts = f.geometry.coordinates.filter(l => l.length > 1 && !l.every(p => d2(p, l[0]) === 0));
  const segs = b?.segments ?? [{ segment_id: f.id }];
  if (segs.length === 1) {
    out.push({ ...f, id: segs[0].segment_id, properties: { ...f.properties, segment_id: segs[0].segment_id, border_id: f.id }, geometry: { type: 'MultiLineString', coordinates: parts } });
    continue;
  }
  // cut every part at the vertex nearest each split point (within ~5 km)
  const pieces = [];
  for (const line of parts) {
    const cuts = new Set();
    for (const s of b.split_at ?? []) {
      let best = -1, bd = Infinity;
      line.forEach((p, i) => { const d = d2(p, s); if (d < bd) { bd = d; best = i; } });
      if (bd < 0.05 ** 2 && best > 0 && best < line.length - 1) cuts.add(best);
    }
    let start = 0;
    for (const i of [...cuts].sort((x, y) => x - y)) { pieces.push(line.slice(start, i + 1)); start = i; }
    pieces.push(line.slice(start));
  }
  const bySeg = new Map(segs.map(s => [s.segment_id, []]));
  for (const piece of pieces) {
    let best = null, bd = Infinity;
    for (const s of segs) for (const a of s.anchors ?? [s.anchor]) { const d = distToLine(a, piece); if (d < bd) { bd = d; best = s.segment_id; } }
    bySeg.get(best).push(piece);
  }
  for (const [sid, ls] of bySeg) {
    if (!ls.length) { console.warn('WARNING: no geometry for', sid); continue; }
    out.push({ type: 'Feature', id: sid, properties: { ...f.properties, segment_id: sid, border_id: f.id }, geometry: { type: 'MultiLineString', coordinates: ls } });
  }
}
fs.writeFileSync('data/border-segments.geojson', `${JSON.stringify({ type: 'FeatureCollection', features: out }, null, 2)}\n`);
console.log(out.length, 'segments from', lines.features.length, 'borders');
