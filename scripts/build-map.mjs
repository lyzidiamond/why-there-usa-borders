// Join border geometry with the research database into a squidmaps map document.
import fs from 'node:fs';
import { loadBorders, loadQuotes } from './load-borders.mjs';
import { COLOR, CATEGORIES, categoryOf, pairName, segmentName } from './shared.mjs';
const lines = JSON.parse(fs.readFileSync('data/border-segments.geojson'));
const borders = Object.fromEntries(loadBorders().flatMap(b => b.segments.map(s => [s.segment_id, { ...s, multi: b.segments.length > 1 }])));
const agreements = Object.fromEntries(JSON.parse(fs.readFileSync('data/agreements.json')).map(a => [a.id, a]));

const quotes = loadQuotes();

const TYPES = CATEGORIES;
const typeOf = categoryOf;
const label = f => { const b = borders[f.id]; return b ? segmentName(f.properties, b, b.multi) : pairName(f.properties); };
const year = d => String(d).slice(0, 4);
const fmt = s => s.replace(/-/g, ' ');

function description(b) {
  const phys = `${b.physical.name} *(${fmt(b.physical.type)})*`;
  const ag = b.agreements.map(id => agreements[id]).filter(Boolean)
    .map(a => `- **${a.name}** (${year(a.date)})`).join('\n');
  return [
    `**Established:** ${year(b.established)}`,
    `**Follows:** ${phys}`,
    `**Defined by:**\n${ag}`,
    b.summary,
    b.points?.map(x => `- ${x}`).join('\n'),
    ...quotes.forSegment(b.segment_id).map(q => `> ${q.text}\n>\n> — ${q.source}, ${/[–,-]/.test(q.page) ? 'pp.' : 'p.'} ${q.page}`),
    b.commentary,
    `*Tags:* ${b.tags.map(t => '`' + t + '`').join(' ')}`,
    b.sources?.length ? `*Sources:* ${b.sources.map((u, i) => `[${i + 1}](${u})`).join(' · ')}` : '',
  ].filter(Boolean).join('\n\n');
}

const features = [];
for (const f of lines.features) {
  const b = borders[f.id];
  const props = {
    name: label(f),
    border_id: f.id,
    '@line-color': b ? typeOf(b.physical.type).color : COLOR.pending,
    '@line-width': b ? 4 : 2.5,
    '@tooltip': true,
    '@popup': b ? 'panel' : 'none',
    '@folder': b ? 'Researched' : 'Not yet researched',
  };
  if (b) props.description = description(b);
  features.push({ type: 'Feature', id: f.id, properties: props, geometry: f.geometry });
}
// researched lines on top
features.sort((a, b) => (b.properties['@popup'] === 'panel') - (a.properties['@popup'] === 'panel'));

const map = {
  name: 'How the States Got Their Shapes',
  description: 'Every US state border, and why it is where it is. Click a colored line to read its story: the river, ridge or line of latitude it follows, and the treaty, charter, act or court case that put it there.',
  basemap: { type: 'SQUIDMAPS', style: 'gray', opacity: 1, labelVisibility: false },
  extent: { zoom: { mode: 'range', min: 2, max: 10 }, bounds: null, initialBounds: [-125, 24, -66.5, 49.5], scrollZoom: true },
  view: { center: [-96, 38.5], zoom: 3.6 },
  legend: { title: 'Border follows…', rows: [
    ...TYPES.filter(t => features.some(f => f.properties['@line-color'] === t.color)).map(t => ({ label: t.label, symbol: { type: 'line', color: t.color, width: 4, opacity: 1, dasharray: [], cap: 'round' } })),
    ...(features.some(f => f.properties['@line-color'] === COLOR.pending) ? [{ label: 'Border not yet researched', symbol: { type: 'line', color: COLOR.pending, width: 2.5, opacity: 1, dasharray: [], cap: 'round' } }] : []),
  ] },
  panel: { visible: true, featureList: false, search: true },
  controls: { zoom: true, fullscreen: true },
  features,
};
fs.writeFileSync('data/map.json', JSON.stringify(map));
console.log(features.length, 'features', (fs.statSync('data/map.json').size / 1024).toFixed(0), 'KB');
