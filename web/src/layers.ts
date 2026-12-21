// Border overlays: sources, layers, hover/selection feature-state and filter updates.
// Works on top of any basemap style (see basemap.ts).
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, FilterSpecification, Map as MlMap } from 'maplibre-gl';
import { overlayBeforeId } from './basemap';
import { PENDING_COLOR, type Category, type Segments } from './data';

const SRC = 'segments';
export const SEGMENT_LAYERS = ['segments-casing', 'segments-line', 'segments-hit'];

// Line width grows with zoom; hover and selection widen it.
const width = (base: number, hover: number, selected: number): ExpressionSpecification => {
  const byState = (z: number): ExpressionSpecification => [
    'case',
    ['boolean', ['feature-state', 'selected'], false], selected * z,
    ['boolean', ['feature-state', 'hover'], false], hover * z,
    base * z,
  ];
  return ['interpolate', ['linear'], ['zoom'], 3, byState(1), 7, byState(1.5)];
};

export function addBorderLayers(map: MlMap, segments: Segments, categories: Category[]) {
  const before = overlayBeforeId();
  const color = ['match', ['get', 'category'], ...categories.flatMap(c => [c.key, c.color]), PENDING_COLOR] as unknown as ExpressionSpecification;

  map.addSource(SRC, { type: 'geojson', data: segments, promoteId: 'id' });

  map.addLayer({
    id: 'segments-casing', type: 'line', source: SRC,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#1d2733', '#ffffff'],
      'line-width': width(3, 4.2, 4.6),
      'line-opacity': 0.9,
    },
  }, before);
  map.addLayer({
    id: 'segments-line', type: 'line', source: SRC,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width(1.4, 2.4, 2.6) },
  }, before);
  // invisible, wide line that makes thin borders easy to hover and tap
  map.addLayer({
    id: 'segments-hit', type: 'line', source: SRC,
    paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 },
  }, before);
}

/** Show only these segment ids (null = all). */
export function setVisible(map: MlMap, ids: string[] | null) {
  const filter: FilterSpecification | null = ids ? ['in', ['get', 'id'], ['literal', ids]] : null;
  for (const l of SEGMENT_LAYERS) map.setFilter(l, filter);
}

/** Fade every segment except these (null = no fading). */
export function setEmphasis(map: MlMap, ids: string[] | null) {
  const opacity: ExpressionSpecification | number = ids ? ['case', ['in', ['get', 'id'], ['literal', ids]], 1, 0.15] : 1;
  map.setPaintProperty('segments-line', 'line-opacity', opacity);
  map.setPaintProperty('segments-casing', 'line-opacity', ids ? ['case', ['in', ['get', 'id'], ['literal', ids]], 0.9, 0.1] : 0.9);
}

export function setFlag(map: MlMap, id: string | null, flag: 'hover' | 'selected', on: boolean) {
  if (id) map.setFeatureState({ source: SRC, id }, { [flag]: on });
}

/** Bounding box of some segments, for fitBounds. */
export function boundsOf(segments: Segments, ids: string[]): maplibregl.LngLatBounds | null {
  const want = new Set(ids);
  const b = new maplibregl.LngLatBounds();
  let any = false;
  for (const f of segments.features) {
    if (!want.has(f.properties.id)) continue;
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    // the western Aleutians sit just past 180°: keep them next to the rest of Alaska
    for (const line of lines) for (const c of line) { b.extend([c[0] > 0 ? c[0] - 360 : c[0], c[1]]); any = true; }
  }
  return any ? b : null;
}
