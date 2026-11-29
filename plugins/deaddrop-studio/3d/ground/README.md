# Real ground (optional)

Two fetchers for building a scene on a real place: OpenStreetMap geometry and terrain heights. Only code is shipped here. No map data, tiles or imagery are included, and you fetch your own.

| Script | What it writes | Source |
|---|---|---|
| `osm.mjs <lat> <lon> <halfSizeMetres> <out.json>` | roads, building footprints (with `building:levels` / `height` when tagged) and land use, in scene metres (x east, z south, origin = your point) | OpenStreetMap through the public Overpass API |
| `dem.mjs <lat> <lon> <zoom> <tilesAcross> <outDir>` | `height.f32` (Float32 metres, square grid, north row first) and `height.json` (its lon/lat box and metres per pixel) | Terrain Tiles on AWS Open Data, Terrarium PNG encoding |

`dem.mjs` needs `ffmpeg` on PATH, which it uses to decode the PNGs. Both scripts need Node 18 or later (for the built-in `fetch`).

## How the films used them

- **Buildings:** each OSM footprint was extruded storey by storey: the storey count is `levels`, or a guess when the tag is missing. Windows were cut into the walls, using the same procedural materials as `lib/`.
- **Roads:** OSM centrelines were laid as ribbons with kerbs and lanes.
- **Land:**
  - The land is a grid mesh displaced by `height.f32`, sampled bilinearly.
  - Near the action, it is flattened to a plane fitted to the heights around it, so a 30-90 m terrain grid does not put kinks in a road.
  - The DEM takes over again with distance.

The extrusion code itself is not shipped. It was tied to the buildings of each film. A footprint `[[x, z], ...]` goes straight into `THREE.Shape` and then `ExtrudeGeometry`, rotated so that y is up.

The films also used satellite imagery as ground texture. That fetcher is not included: imagery services have their own terms, and you must check those yourself before using any imagery in a published video.

## Licences and attribution: check them yourself

These notes were taken from the providers' own pages in November 2026. They are not legal advice.

**OpenStreetMap:**
- The data is licensed under the Open Data Commons Open Database License (ODbL) by the OpenStreetMap Foundation.
- You must credit OpenStreetMap by showing its attribution notice and make clear that the data is available under the ODbL. The form of the credit depends on the use (map, printed map, static image). The OSMF attribution guidelines give the details: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- If you alter or build on the data and distribute the result, share-alike applies: https://www.openstreetmap.org/copyright
- For a video, a credit such as "Map data © OpenStreetMap contributors, ODbL" on screen or in the description is the usual practice. Check the guidelines for your case.
- The Overpass API is a shared public service. Keep queries small and infrequent, or set `OVERPASS_URL` to point at your own instance.

**Terrain Tiles:**
- The AWS Open Data registry (https://registry.opendata.aws/terrain-tiles/) is where this dataset is listed.
  - It points to https://github.com/tilezen/joerd/blob/master/docs/attribution.md for licence and attribution.
  - It suggests citing the dataset as "Terrain Tiles was accessed on DATE from https://registry.opendata.aws/terrain-tiles".
- The attribution page credits Mapzen and lists the underlying elevation sources. Those include SRTM and other USGS products, EU-DEM (Copernicus), ETOPO1 and several national agencies.
  - Each source has its own terms, and the page asks you to check them.
  - Which sources cover your area depends on where your area is.
