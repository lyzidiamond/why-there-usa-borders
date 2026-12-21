// Load every research file in data/borders/*.json into one array of border records.
import fs from 'node:fs';
/** data/quotes.json: book quotes, each linked to segments and agreements. `for*` return them in file order. */
export function loadQuotes() {
  const all = JSON.parse(fs.readFileSync('data/quotes.json'));
  const pick = (key, id) => all.filter(q => q[key].includes(id)).map(({ text, source, page }) => ({ text, source, page }));
  return { all, forSegment: id => pick('segments', id), forAgreement: id => pick('agreements', id) };
}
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
