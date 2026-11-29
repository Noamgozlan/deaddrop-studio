// OpenStreetMap roads, buildings and land use around a point, converted to scene metres (x east, z south, origin = the point).
//   node ground/osm.mjs <lat> <lon> <halfSizeMetres> <out.json>
// Data: (c) OpenStreetMap contributors, Open Database License (ODbL). See ground/README.md for what that asks of you.
// Uses the public Overpass API: keep requests small and rare (their usage policy), or point OVERPASS_URL at your own instance.
import { writeFileSync } from 'node:fs'
const [lat, lon, half, out] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]]
if (![lat, lon, half].every(Number.isFinite) || !out) { console.error('usage: node ground/osm.mjs <lat> <lon> <halfSizeMetres> <out.json>'); process.exit(2) }
const M = 111320, CL = Math.cos(lat * Math.PI / 180)
const B = { south: lat - half / 110574, north: lat + half / 110574, west: lon - half / (M * CL), east: lon + half / (M * CL) }
const xy = (la, lo) => [+((lo - lon) * M * CL).toFixed(2), +(-(la - lat) * 110574).toFixed(2)]
const bb = `${B.south},${B.west},${B.north},${B.east}`
const q = `[out:json][timeout:60];(way["highway"](${bb});way["building"](${bb});way["landuse"](${bb}););out tags geom;`
const url = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter'
const r = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'deaddrop-studio-ground/0.1', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) })
if (!r.ok) { console.error('overpass', r.status, (await r.text()).slice(0, 300)); process.exit(1) }
const osm = await r.json()
const ways = osm.elements.filter((e) => e.geometry).map((w) => {
  const pts = w.geometry.map((p) => xy(p.lat, p.lon)); const closed = pts.length > 2 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]
  return { id: w.id, kind: w.tags.building ? 'building' : w.tags.highway ? 'hw:' + w.tags.highway : 'lu:' + w.tags.landuse, lanes: +(w.tags.lanes || 0), oneway: w.tags.oneway, levels: +(w.tags['building:levels'] || 0), height: +(w.tags.height || 0) || 0, pts: closed ? pts.slice(0, -1) : pts }
})
writeFileSync(out, JSON.stringify({ origin: [lat, lon], attribution: '(c) OpenStreetMap contributors, ODbL', ways }))
console.log('ways', ways.length, 'buildings', ways.filter((w) => w.kind === 'building').length, 'roads', ways.filter((w) => w.kind.startsWith('hw:')).length, '->', out)
