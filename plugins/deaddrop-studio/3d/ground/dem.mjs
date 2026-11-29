// Elevation around a point from the Terrain Tiles open dataset (Terrarium PNG encoding, AWS Open Data), decoded to a height grid.
//   node ground/dem.mjs <lat> <lon> <zoom> <tilesAcross> <outDir>
// Writes <outDir>/height.f32 (Float32 metres, row-major, north row first, tilesAcross*256 square) and <outDir>/height.json
// (the grid's lon/lat box, size, metres per pixel at the centre). Tiles are cached in <outDir>/.tiles. Needs ffmpeg on PATH
// (to decode PNGs without an npm dependency). Attribution and licence: see ground/README.md.
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
const [LAT, LON, z, n] = process.argv.slice(2, 6).map(Number), outDir = process.argv[6]
if (![LAT, LON, z, n].every(Number.isFinite) || !outDir) { console.error('usage: node ground/dem.mjs <lat> <lon> <zoom> <tilesAcross> <outDir>'); process.exit(2) }
const tx = (lon) => (lon + 180) / 360 * 2 ** z
const ty = (lat) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z }
const lonOf = (x) => x / 2 ** z * 360 - 180
const latOf = (y) => { const k = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(k) - Math.exp(-k))) }
const x0 = Math.floor(tx(LON) - n / 2), y0 = Math.floor(ty(LAT) - n / 2), S = n * 256, H = new Float32Array(S * S)
const cache = path.join(outDir, '.tiles'); mkdirSync(cache, { recursive: true })
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const x = x0 + i, y = y0 + j, f = path.join(cache, `${z}-${x}-${y}.png`)
  if (!existsSync(f)) { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`); if (!r.ok) throw new Error(`tile ${z}/${x}/${y}: ${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())) }
  const rgb = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 24 })
  for (let p = 0; p < 256 * 256; p++) { const h = rgb[p * 3] * 256 + rgb[p * 3 + 1] + rgb[p * 3 + 2] / 256 - 32768   // Terrarium: metres = R*256 + G + B/256 - 32768
    const px = i * 256 + (p % 256), py = j * 256 + Math.floor(p / 256); H[py * S + px] = h }
}
writeFileSync(path.join(outDir, 'height.f32'), Buffer.from(H.buffer))
const box = { west: lonOf(x0), east: lonOf(x0 + n), north: latOf(y0), south: latOf(y0 + n), size: S, zoom: z, mpp: 156543.03392 * Math.cos(LAT * Math.PI / 180) / 2 ** z, origin: [LAT, LON] }
writeFileSync(path.join(outDir, 'height.json'), JSON.stringify(box)); console.log(JSON.stringify(box))
