// Shared by every output (squidmaps map, custom web UI): line categories, colors and segment names.

export const COLOR = { pending: '#9AA0A8' };

// Line color by what the segment physically follows.
export const CATEGORIES = [
  { key: 'river', label: 'River or lake', types: ['river', 'lake'], color: '#2A6FB5' },
  { key: 'graticule', label: 'Latitude or longitude line', types: ['parallel', 'meridian'], color: '#C2473A' },
  { key: 'ridge', label: 'Mountain ridge or watershed', types: ['ridge'], color: '#8A5A2B' },
  { key: 'survey', label: 'Surveyed line or arc', types: ['survey_line', 'arc'], color: '#7A4FA3' },
  { key: 'coast', label: 'Coastline or lake shore', types: ['coast', 'lake_shore'], color: '#1C9A99' },
  { key: 'mixed', label: 'Mixed or other', types: ['mixed'], color: '#2E7D5B' },
];

export const categoryOf = physicalType => CATEGORIES.find(c => c.types.includes(physicalType)) ?? CATEGORIES.at(-1);

// "Ohio – Kentucky", "Maine – Canada" or "Florida coast"
export const pairName = p => p.kind === 'international' ? `${p.state_names[0]} – ${p.country}`
  : p.kind === 'coast' ? `${p.state_names[0]} coast`
  : `${p.state_names[0]} – ${p.state_names[1]}`;

// Borders split into several segments get the physical feature appended.
export const segmentName = (props, record, multi) => multi ? `${pairName(props)}: ${record.physical.name}` : pairName(props);
