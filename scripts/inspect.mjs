// Print each part of a border's line with every Nth vertex, to choose split points.
import fs from 'node:fs';
const d = JSON.parse(fs.readFileSync('data/border-lines.geojson'));
for (const id of process.argv.slice(2)) {
  const f = d.features.find(f => f.id === id);
  if (!f) { console.log(id, 'NOT FOUND'); continue; }
  console.log(`== ${id} (${f.properties.length_km} km)`);
  f.geometry.coordinates.forEach((l, i) => {
    const step = Math.max(1, Math.floor(l.length / 14));
    console.log(` part ${i} (${l.length} pts):`, l.filter((_, j) => j % step === 0 || j === l.length - 1).map(p => p.join(',')).join(' | '));
  });
}
