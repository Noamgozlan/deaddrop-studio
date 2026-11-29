// Procedural, seeded textures for ground, walls and plants (painted once on canvases at load; mipmapped, anisotropic).
// Each returns real-world metres per repeat so materials can be mapped in world space.
import * as THREE from 'three'
import { rng, cv, noiseField, fbm, toTex } from './tex.js'
const clamp = (x, a = 0, b = 255) => Math.min(b, Math.max(a, x))
function normalFrom(h, S, k = 2) { const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const hx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], hy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x]
    let nx = -hx * k, ny = hy * k, nz = 1; const l = Math.hypot(nx, ny, nz); d.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; d.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; d.data[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); return toTex(c, false) }
function grey(arr, S) { const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const v = clamp(arr[i] * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255 } g.putImageData(d, 0, 0); return toTex(c, false) }
// asphalt: 3 m per repeat, aggregate stones, fines, mottling; worn smooth by tyres is done by the lot overlay
export function asphalt(seed = 101) {
  const S = 1024, r = rng(seed); const n = fbm(S, S, [512, 128, 32, 8], seed), n2 = fbm(S, S, [64, 16, 4, 2], seed + 9)
  const col = new Float32Array(S * S * 3), h = new Float32Array(S * S), ro = new Float32Array(S * S)
  for (let i = 0; i < S * S; i++) { const v = 0.36 + 0.07 * (n[i] - 0.5) * 2 + 0.05 * (n2[i] - 0.5) * 2; col[i * 3] = v; col[i * 3 + 1] = v * 0.985; col[i * 3 + 2] = v * 0.96; h[i] = n2[i] * 0.4; ro[i] = 0.86 + 0.08 * n2[i] }
  // stones: 9000 small grains, light and dark, each a raised bump
  for (let k = 0; k < 16000; k++) { const x0 = r() * S, y0 = r() * S, rad = 0.7 + r() * r() * 3.2, tone = r() < 0.55 ? 0.5 + r() * 0.25 : 0.2 + r() * 0.1
    for (let y = Math.floor(y0 - rad); y <= y0 + rad; y++) for (let x = Math.floor(x0 - rad); x <= x0 + rad; x++) { const d = Math.hypot(x - x0, y - y0) / rad; if (d > 1) continue; const i = ((y + S) % S) * S + ((x + S) % S); const a = 1 - d * d
      col[i * 3] = col[i * 3] * (1 - a * 0.8) + tone * a * 0.8; col[i * 3 + 1] = col[i * 3 + 1] * (1 - a * 0.8) + tone * 0.98 * a * 0.8; col[i * 3 + 2] = col[i * 3 + 2] * (1 - a * 0.8) + tone * 0.95 * a * 0.8; h[i] += a * 0.9; ro[i] = Math.min(ro[i], 0.62 + 0.2 * (1 - a)) } }
  const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { d.data[i * 4] = clamp(col[i * 3] * 255); d.data[i * 4 + 1] = clamp(col[i * 3 + 1] * 255); d.data[i * 4 + 2] = clamp(col[i * 3 + 2] * 255); d.data[i * 4 + 3] = 255 } g.putImageData(d, 0, 0)
  return { map: toTex(c, true), normalMap: normalFrom(h, S, 1.6), roughnessMap: grey(ro, S), m: 3 }
}
// paving: pale limestone-grey slabs 0.4 m, 3.2 m per repeat; per-slab tone, grout, chipped edges, stains
export function paving(seed = 202, base = [196, 190, 176]) {
  const S = 1024, P = S / 8, r = rng(seed); const n = fbm(S, S, [256, 64, 16, 4], seed), n2 = fbm(S, S, [512, 128], seed + 4)
  const tone = []; for (let i = 0; i < 64; i++) tone.push([0.9 + r() * 0.14, (r() - 0.5) * 0.04])
  const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S); const h = new Float32Array(S * S), ro = new Float32Array(S * S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const cx = Math.floor(x / P), cy = Math.floor(y / P); const [tn, tw] = tone[cy * 8 + cx]; const fx = x % P, fy = y % P
    const e = Math.min(fx, P - 1 - fx, fy, P - 1 - fy); const chip = n[i] > 0.62 ? 2.5 : 0; const gr = e < 2 + chip ? 1 : e < 4 + chip ? 0.5 : 0
    let v = tn * (0.88 + 0.2 * n[i]) * (1 - 0.32 * gr) * (0.94 + 0.1 * n2[i]); const st = Math.max(0, n2[i] - 0.62) * 1.4; v *= 1 - st * 0.35
    d.data[i * 4] = clamp(base[0] * v * (1 + tw)); d.data[i * 4 + 1] = clamp(base[1] * v); d.data[i * 4 + 2] = clamp(base[2] * v * (1 - tw)); d.data[i * 4 + 3] = 255
    h[i] = 1 - gr * 0.9 + (n[i] - 0.5) * 0.2; ro[i] = 0.82 + 0.1 * gr + 0.05 * n[i] }
  g.putImageData(d, 0, 0); return { map: toTex(c, true), normalMap: normalFrom(h, S, 2.2), roughnessMap: grey(ro, S), m: 3.2 }
}
// ashlar limestone, pitched faces: blocks 0.6 x 0.3 m, 2.4 m per repeat
export function stone(seed = 303, base = [212, 200, 172]) {
  const S = 1024, PW = S / 4, PH = S / 8, r = rng(seed); const n = fbm(S, S, [128, 32, 8, 3], seed), n2 = fbm(S, S, [256, 64], seed + 2)
  const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S); const h = new Float32Array(S * S), ro = new Float32Array(S * S); const T = new Map()
  for (let y = 0; y < S; y++) { const row = Math.floor(y / PH), off = (row % 2) * PW / 2; for (let x = 0; x < S; x++) { const col = Math.floor(((x + off) % S) / PW); const k = row * 17 + col; if (!T.has(k)) T.set(k, 0.86 + r() * 0.2)
    const fx = (x + off) % PW, fy = y % PH; const e = Math.min(fx, PW - fx, fy, PH - fy); const gr = e < 3 ? 1 : 0; const i = y * S + x
    const dome = Math.min(1, e / 22); let v = T.get(k) * (0.8 + 0.3 * n[i]) * (1 - 0.45 * gr) * (0.92 + 0.12 * n2[i])
    d.data[i * 4] = clamp(base[0] * v); d.data[i * 4 + 1] = clamp(base[1] * v); d.data[i * 4 + 2] = clamp(base[2] * v); d.data[i * 4 + 3] = 255
    h[i] = gr ? 0 : dome * (0.7 + 0.6 * n[i]); ro[i] = 0.9 } }
  g.putImageData(d, 0, 0); return { map: toTex(c, true), normalMap: normalFrom(h, S, 3.0), roughnessMap: grey(ro, S), m: 2.4 }
}
// stucco render for the blocks: 2 m per repeat; neutral, multiplied by each block's colour
export function stucco(seed = 404) {
  const S = 512; const n = fbm(S, S, [128, 32, 8, 2], seed), n2 = fbm(S, S, [256, 64, 16], seed + 1)
  const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S); const h = new Float32Array(S * S)
  for (let i = 0; i < S * S; i++) { const v = 0.9 + 0.1 * n[i] + 0.06 * (n2[i] - 0.5); d.data[i * 4] = clamp(v * 240); d.data[i * 4 + 1] = clamp(v * 238); d.data[i * 4 + 2] = clamp(v * 234); d.data[i * 4 + 3] = 255; h[i] = n[i] }
  g.putImageData(d, 0, 0); return { map: toTex(c, true), normalMap: normalFrom(h, S, 1.2), m: 2 }
}
// the lot overlay: one picture over the whole car park (x -64..64, z -40..36, 0.0625 m per px): oil stains in the bays, tyre polish
// along the aisles, patched trenches, a few cracks. Neutral 0.5 = no change (r: tone, g: roughness shift)
export function lotOverlay(seed = 505, bays = [], aisles = [], box = [-64, -40, 128, 76]) {
  const Wd = 2048, Hd = 1216; const r = rng(seed); const c = cv(Wd, Hd), g = c.getContext('2d'); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, Wd, Hd)
  const X = (x) => (x - box[0]) / box[2] * Wd, Z = (z) => (z - box[1]) / box[3] * Hd, S = Wd / box[2]
  // big soft tone blotches
  for (let k = 0; k < 260; k++) { const x = r() * Wd, y = r() * Hd, rad = (2 + r() * 9) * S; const gr = g.createRadialGradient(x, y, 0, x, y, rad); const v = r() < 0.5 ? 108 : 146; gr.addColorStop(0, `rgba(${v},128,128,${0.25 + r() * 0.2})`); gr.addColorStop(1, `rgba(${v},128,128,0)`); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
  // patched trenches: darker strips of newer asphalt, smoother
  for (let k = 0; k < 7; k++) { const x = r() * Wd, y = r() * Hd, w = (0.6 + r() * 0.8) * S, l = (6 + r() * 20) * S; g.save(); g.translate(x, y); g.rotate(r() < 0.5 ? 0 : Math.PI / 2); g.fillStyle = 'rgba(92,110,128,0.85)'; g.fillRect(-l / 2, -w / 2, l, w); g.restore() }
  // aisles: tyre polish (lighter roughness, slightly darker tone) in two wheel tracks
  for (const [x0, z0, x1, z1] of aisles) { for (const off of [-0.8, 0.8]) { g.strokeStyle = 'rgba(118,100,128,0.5)'; g.lineWidth = 0.5 * S; g.beginPath(); g.moveTo(X(x0), Z(z0 + off)); g.lineTo(X(x1), Z(z1 + off)); g.stroke() } }
  // oil stains under the engines of parked cars (the front half of each bay), drips
  for (const [x, z, dir] of bays) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const cx = X(x + (r() - 0.5) * 0.9), cy = Z(z + dir * (0.6 + r() * 1.2)); const rad = (0.2 + r() * 0.5) * S; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad); gr.addColorStop(0, 'rgba(70,110,128,0.75)'); gr.addColorStop(0.7, 'rgba(90,118,128,0.4)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rad, rad * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2); g.fill() } }
  // cracks
  g.lineCap = 'round'; for (let k = 0; k < 90; k++) { let x = r() * Wd, y = r() * Hd; g.strokeStyle = 'rgba(60,140,128,0.7)'; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 12; j++) { x += (r() - 0.5) * 28; y += (r() - 0.5) * 28; g.lineTo(x, y) } g.stroke() }
  const t = toTex(c, false, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return { tex: t, box }
}
// worn white paint for bay lines (alpha): 2 m long, 0.1 m wide
export function paint(seed = 606) {
  const Wd = 512, Hd = 32; const n = fbm(Wd, Hd, [64, 16, 4], seed); const c = cv(Wd, Hd), g = c.getContext('2d'), d = g.createImageData(Wd, Hd)
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) { const i = y * Wd + x; const e = Math.min(y, Hd - 1 - y) / 4; const a = Math.min(1, e) * clamp((n[i] - 0.28) * 2.2, 0, 1); d.data[i * 4] = 236; d.data[i * 4 + 1] = 234; d.data[i * 4 + 2] = 226; d.data[i * 4 + 3] = a * 255 * 0.85 }
  g.putImageData(d, 0, 0); return toTex(c, true)
}
// the spare-wheel cover's face (grey vinyl, stitched ring, soft folds, road dust at the bottom); no badge
export function coverFace(seed = 707) {
  const S = 512, r0 = S / 2; const n = fbm(S, S, [64, 16, 4], seed); const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const dx = x - r0, dy = y - r0, rr = Math.hypot(dx, dy) / r0; const a = Math.atan2(dy, dx)
    let v = 0.36 + 0.04 * n[i] + 0.035 * Math.sin(a * 7 + rr * 3) * rr; if (Math.abs(rr - 0.86) < 0.012 && Math.floor((a + Math.PI) * 60) % 2 === 0) v -= 0.12
    if (Math.abs(rr - 0.84) < 0.006) v -= 0.05; v *= 1 - Math.max(0, dy / r0 - 0.2) * 0.25 * n[i]; v += Math.max(0, -dy / r0) * 0.03
    d.data[i * 4] = clamp(v * 255); d.data[i * 4 + 1] = clamp(v * 257); d.data[i * 4 + 2] = clamp(v * 262); d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); const t = toTex(c, true, false); return t
}
// foliage: dense dark clumps (cypress) or loose leaves (shrubs), alpha
export function foliage(seed = 808, dark = true) {
  const S = 512, r = rng(seed); const c = cv(S, S), g = c.getContext('2d'); g.clearRect(0, 0, S, S)
  for (let k = 0; k < (dark ? 14000 : 7000); k++) { const x = r() * S, y = r() * S; const l = 0.3 + 0.7 * r(); const [R, G, B] = dark ? [28 + 30 * l, 44 + 40 * l, 26 + 18 * l] : [52 + 50 * l, 70 + 60 * l, 34 + 26 * l]
    g.fillStyle = `rgba(${R | 0},${G | 0},${B | 0},${0.75 + r() * 0.25})`; g.beginPath(); g.ellipse(x, y, 2 + r() * 5, 1.2 + r() * 2.5, r() * 3.14, 0, Math.PI * 2); g.fill() }
  return toTex(c, true)
}
// bark for trunks and branches
export function bark(seed = 909) { const S = 256; const n = fbm(S, S, [64, 8, 2], seed); const c = cv(S, S), g = c.getContext('2d'), d = g.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const v = 0.32 + 0.18 * n[(Math.floor(y / 4) * 4 % S) * S + x] + 0.06 * n[i]; d.data[i * 4] = clamp(v * 200); d.data[i * 4 + 1] = clamp(v * 185); d.data[i * 4 + 2] = clamp(v * 165); d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); return toTex(c, true) }
