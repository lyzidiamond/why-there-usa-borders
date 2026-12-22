# Map plan: context layers and border detail

Ideas for later, written down December 22, 2026. Nothing here has been built yet.

## Where things stand

- **Basemap:** our own `land.geojson`, drawn as plain fills in `web/src/basemap.ts`; water is the background color. No tiles and no outside service.
  - US states: Census Bureau 2023 cartographic boundary file, `cb_2023_us_state_5m` (1:5,000,000).
  - Canada and Mexico: Natural Earth, `ne_10m_admin_0_countries`.
- **Border lines:** the same Census file. `scripts/build-borders.mjs` turns the states into a topology, so each shared edge becomes one line (unshared edges are coastlines). Edges within 4 km of Natural Earth's Canada or Mexico become the international borders. Lines and land are both simplified to about the 12% most significant points, so their edges line up.
- **Limits:** generalized, so river borders cut across bends and coasts lose inlets when zoomed in. Lines stop at the shore, so borders in lakes and bays (Illinois–Indiana in Lake Michigan, the Great Lakes lines, the Twelve-Mile Circle across the Delaware) aren't drawn. Measurements "on our map" use the unsimplified 5m file, so small figures are approximate.

## Context layers

Two routes, which can be mixed:

1. **Vector-tile basemap**, such as [OpenFreeMap](https://openfreemap.org) (OpenStreetMap data, free, no account). Brings places (capitals marked), water and waterways, roads down to motorways (interstates), and labels, all zoom-dependent. Downsides: their cartography (small rivers only when zoomed in), their own state lines that need hiding, and an OpenStreetMap credit line. `web/src/basemap.ts` is already set up to switch (`BASEMAP = { kind: 'style', url: ... }`).
2. **Our own layers from public-domain data**, styled to match:
   - Cities and capitals: Natural Earth populated places (capitals flagged, ranked by size for zoom filtering).
   - Rivers: Natural Earth river centerlines (ranked by size); for detail up close, the USGS National Hydrography Dataset (very large).
   - Interstates: Census primary roads.

**Graticule:** not in any tileset; generate whole-degree lines and edge labels in code. Lines that are borders (37°, 42°, 36°30′, 49°, …) could be highlighted, to show where a state line sits on a parallel and where a survey missed it. Cheapest and most on-topic addition.

Leaning: a muted tile basemap (OpenFreeMap's light style) with its state lines hidden, plus our own graticule and borders on top. Build our own layers only where it falls short (rivers are the likeliest).

## More detailed borders

| Source | Detail | Notes |
|---|---|---|
| Census `cb_2023_us_state_5m` (now) | 1:5,000,000 | Generalized, then simplified further |
| Census `cb_2023_us_state_500k` | 1:500,000 | Same kind of file, about 10× the detail |
| Census TIGER/Line states | Full resolution | Most detailed public lines; runs state lines out into lakes and bays |

- TIGER/Line would let us draw lines the research describes but the map can't show now (water boundaries), and would make measurements more trustworthy.
- None of these is the legal boundary. River lines especially are the Census Bureau's approximation, not, say, the 1792 low-water mark. The site should say so; the agreements are the authority.

## Borders that get more detailed with zoom

- **Our own vector tiles:** [tippecanoe](https://github.com/felt/tippecanoe) builds tiles from full-detail lines, simplified at low zoom and detailed at high zoom. Keep `segment_id` on each line so hover, click and the panel still work.
- **No tile server:** package as a single [PMTiles](https://docs.protomaps.com/pmtiles/) file next to the site; MapLibre reads it directly.
- **Matching edges:** tippecanoe simplifies features independently, so land and lines can drift apart at low zoom. Build both from the same shared edges (as now), or use tippecanoe's shared-border option.
- **Re-splitting:** segment splits (`split_at`) are stored coordinates; with new geometry each must land on the new line. Should mostly work; check every split.
- **Stepping stone:** two or three GeoJSON files at different detail, swapped by zoom level. Quick, but heavy at high detail.

## Possible order

1. Graticule.
2. Switch borders to TIGER/Line; re-run and check the splits; redo measurements.
3. Tippecanoe and PMTiles for borders and land.
4. Context layers: OpenFreeMap underneath first; our own layers where needed (rivers first).

## Open question

Where a river is the border, should the map also draw the river itself (from hydrography data) beside the legal line? That would make cases like Kaskaskia or Green River Island visible, where the river moved and the border didn't.
