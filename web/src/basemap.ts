// What sits underneath the border lines. Everything basemap-specific lives here, so swapping
// the local shapes for a vector-tile style later means changing BASEMAP and nothing else.
//
// To use vector tiles, for example:
//   export const BASEMAP: Basemap = {
//     kind: 'style',
//     url: 'https://tiles.openfreemap.org/styles/positron',
//     beforeLayerId: '<id of the style's first label layer>',  // borders draw under the labels
//   };
import type { StyleSpecification } from 'maplibre-gl';
import { dataUrl } from './data';

export type Basemap =
  | { kind: 'local' } // our own land polygons from data/land.geojson, no outside services
  | { kind: 'style'; url: string; beforeLayerId?: string };

export const BASEMAP: Basemap = { kind: 'local' };

const LOCAL = { water: '#dfe7ee', state: '#fbfaf7', neighbor: '#efeee9' };

export function basemapStyle(b: Basemap = BASEMAP): StyleSpecification | string {
  if (b.kind === 'style') return b.url;
  return {
    version: 8,
    sources: { land: { type: 'geojson', data: dataUrl('land.geojson') } },
    layers: [
      { id: 'water', type: 'background', paint: { 'background-color': LOCAL.water } },
      { id: 'land-neighbor', type: 'fill', source: 'land', filter: ['==', ['get', 'kind'], 'neighbor'], paint: { 'fill-color': LOCAL.neighbor } },
      { id: 'land-state', type: 'fill', source: 'land', filter: ['==', ['get', 'kind'], 'state'], paint: { 'fill-color': LOCAL.state } },
    ],
  };
}

/** Layer the border overlays are inserted before (undefined = on top of everything). */
export const overlayBeforeId = (b: Basemap = BASEMAP) => (b.kind === 'style' ? b.beforeLayerId : undefined);

/** Vector-tile styles bring their own place labels; the local basemap needs ours. */
export const needsStateLabels = (b: Basemap = BASEMAP) => b.kind === 'local';
