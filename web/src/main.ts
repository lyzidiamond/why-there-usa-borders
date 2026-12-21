import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre finds its worker next to its own module file, which bundling breaks; point it at the bundled copy.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import './style.css';
import { basemapStyle, needsStateLabels } from './basemap';
import { loadAll } from './data';
import { addBorderLayers, boundsOf, setEmphasis, setFlag, setVisible } from './layers';
import { createAgreements } from './agreements-view';
import { createIndex } from './index-view';
import { createPanel } from './panel';
import { createSidebar, visibleIds } from './sidebar';
import { createStore } from './state';

maplibregl.setWorkerUrl(new URL(workerUrl, location.href).href);

const US_BOUNDS: [number, number, number, number] = [-125, 24, -66.5, 49.5];
const isNarrow = () => matchMedia('(max-width: 800px)').matches;

async function main() {
  const [data, segments, labels] = await loadAll();
  const store = createStore(data.categories.map(c => c.key));

  const map = new maplibregl.Map({
    container: 'map',
    style: basemapStyle(),
    bounds: US_BOUNDS,
    fitBoundsOptions: { padding: 20 },
    minZoom: 2,
    maxZoom: 10,
    renderWorldCopies: true, // the western Aleutians sit just past 180° and draw on the next world copy
    attributionControl: { compact: true, customAttribution: 'Boundaries: US Census Bureau, Natural Earth' },
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.FullscreenControl(), 'top-right');
  if (import.meta.env.DEV) (window as unknown as { __map: maplibregl.Map }).__map = map; // for browser tests

  createSidebar(document.getElementById('sidebar')!, data, store);
  createPanel(document.getElementById('panel')!, data, store);
  createIndex(document.getElementById('index')!, data, store);
  createAgreements(document.getElementById('agreements-page')!, data, store);

  await new Promise<void>(resolve => map.once('load', () => resolve()));
  addBorderLayers(map, segments, data.categories);

  // State abbreviations as HTML markers (no font server needed). Vector-tile basemaps bring their own labels.
  if (needsStateLabels()) {
    for (const l of labels) {
      const div = document.createElement('div');
      div.className = 'state-label';
      div.textContent = l.code;
      new maplibregl.Marker({ element: div }).setLngLat(l.at).addTo(map);
    }
    const toggleLabels = () => map.getContainer().classList.toggle('labels-hidden', map.getZoom() < 2.8);
    map.on('zoom', toggleLabels);
    toggleLabels();
  }

  // ---- camera ----
  const padding = () => {
    const panelOpen = !!store.state.selected;
    if (!isNarrow()) return { top: 60, left: 60, bottom: 60, right: panelOpen ? 460 : 60 };
    // bottom sheet: keep the line in the part of the map the sheet doesn't cover
    const mapRect = map.getContainer().getBoundingClientRect();
    const sheetTop = window.innerHeight - document.getElementById('panel')!.offsetHeight;
    const covered = panelOpen ? Math.max(0, mapRect.bottom - sheetTop) : 0;
    return { top: 24, left: 24, right: 24, bottom: covered + 24 };
  };
  const flyTo = (ids: string[]) => {
    const b = boundsOf(segments, ids);
    if (b) map.fitBounds(b, { padding: padding(), maxZoom: 7, duration: 900 });
  };

  // ---- hover ----
  const tooltip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'hover-tip', offset: 10 });
  let hovered: string | null = null;
  const setHover = (id: string | null) => {
    if (id === hovered) return;
    setFlag(map, hovered, 'hover', false);
    hovered = id;
    setFlag(map, hovered, 'hover', true);
    map.getCanvas().style.cursor = id ? 'pointer' : '';
  };
  map.on('mousemove', 'segments-hit', e => {
    const f = e.features?.[0];
    if (!f) return;
    setHover(String(f.id));
    tooltip.setLngLat(e.lngLat).setText(data.segments[String(f.id)]?.name ?? '').addTo(map);
  });
  map.on('mouseleave', 'segments-hit', () => { setHover(null); tooltip.remove(); });

  // ---- click: select, or deselect on empty map ----
  let fromMapClick = false;
  map.on('click', e => {
    const f = map.queryRenderedFeatures(e.point, { layers: ['segments-hit'] })[0];
    fromMapClick = true; // don't move the camera when the reader clicked the line themselves
    store.set({ selected: f ? String(f.id) : null });
    fromMapClick = false;
  });

  // ---- highlighting: a picked state and a picked agreement narrow each other down ----
  const stateSegments = (code: string) => Object.values(data.segments).filter(x => x.state_codes.includes(code)).map(x => x.id);
  const emphasized = (): string[] | null => {
    const { focusState, agreement } = store.state;
    let ids: string[] | null = focusState ? stateSegments(focusState) : null;
    if (agreement) {
      const a = new Set(data.agreements[agreement]?.segments ?? []);
      ids = ids ? ids.filter(id => a.has(id)) : [...a];
    }
    return ids;
  };

  // ---- react to state ----
  let selected: string | null = null;
  store.subscribe((s, changed) => {
    if (changed.has('selected')) {
      setFlag(map, selected, 'selected', false);
      selected = s.selected && data.segments[s.selected] ? s.selected : null;
      setFlag(map, selected, 'selected', true);
      if (selected && !fromMapClick) flyTo([selected]);
    }
    if (changed.has('agreement') || changed.has('focusState')) {
      setEmphasis(map, emphasized());
      // fly to whatever was just picked; a state pick wins over an agreement pick
      const target = changed.has('focusState') && s.focusState ? stateSegments(s.focusState)
        : changed.has('agreement') && s.agreement ? data.agreements[s.agreement]?.segments ?? [] : [];
      if (target.length && !changed.has('selected')) flyTo(target);
    }
    if (changed.has('categories') || changed.has('tags') || changed.has('selected')) {
      const ids = visibleIds(data, store);
      setVisible(map, ids.length === Object.keys(data.segments).length ? null : ids);
    }
  });

  // restore a shared link, and follow manual edits to the hash
  const restore = () => {
    const patch = store.readHash();
    store.set(patch);
    if (!patch.selected && patch.focusState) flyTo(stateSegments(patch.focusState));
    else if (!patch.selected && patch.agreement) flyTo(data.agreements[patch.agreement]?.segments ?? []);
  };
  window.addEventListener('hashchange', restore);
  restore();
}

main().catch(err => {
  document.getElementById('map')!.innerHTML = `<div class="load-error">${String(err.message ?? err)}</div>`;
  console.error(err);
});
