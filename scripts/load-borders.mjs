// Load every research file in data/borders/*.json into one array of border records.
import fs from 'node:fs';
export function loadBorders() {
  const dir = 'data/borders';
  const out = [];
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    for (const b of JSON.parse(fs.readFileSync(`${dir}/${f}`))) out.push({ ...b, file: f });
  }
  const seen = new Set();
  for (const b of out) { if (seen.has(b.border_id)) throw new Error(`duplicate border ${b.border_id} in ${b.file}`); seen.add(b.border_id); }
  return out;
}
