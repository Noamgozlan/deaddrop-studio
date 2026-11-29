// Procedural textures for the 3D place, all seeded (no Math.random at render time). Painted once on canvases at load.
import * as THREE from 'three'
export const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
// value noise on a canvas-sized grid, tileable
export function noiseField(w, h, cell, seed) {
  const r = rng(seed), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell); const G = new Float32Array(gw * gh); for (let i = 0; i < G.length; i++) G[i] = r()
  const out = new Float32Array(w * h); const sm = (u) => u * u * (3 - 2 * u)
  for (let y = 0; y < h; y++) { const fy = y / cell, iy = Math.floor(fy), ty = sm(fy - iy); for (let x = 0; x < w; x++) { const fx = x / cell, ix = Math.floor(fx), tx = sm(fx - ix)
    const a = G[(iy % gh) * gw + (ix % gw)], b = G[(iy % gh) * gw + ((ix + 1) % gw)], c = G[((iy + 1) % gh) * gw + (ix % gw)], d = G[((iy + 1) % gh) * gw + ((ix + 1) % gw)]
    out[y * w + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty } }
  return out
}
export const fbm = (w, h, cells, seed) => { const o = new Float32Array(w * h); let amp = 0.5, tot = 0; cells.forEach((c, i) => { const n = noiseField(w, h, c, seed + i * 77); for (let k = 0; k < o.length; k++) o[k] += n[k] * amp; tot += amp; amp *= 0.55 }); for (let k = 0; k < o.length; k++) o[k] /= tot; return o }
export function toTex(c, srgb, rep = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t }
// Facade cladding: 4 m x 4 m per repeat, panels 0.6 x 0.3 m with grout, per-panel tone variance, weathering. Neutral (multiplied by the vertex colour beige or brown).
export function facadeTextures(seed = 11) {
  const S = 1024, PX = S / 4; const r = rng(seed)
  const alb = cv(S, S), g = alb.getContext('2d'); const id = g.createImageData(S, S); const D = id.data
  const hgt = new Float32Array(S * S); const rough = new Float32Array(S * S)
  const n1 = fbm(S, S, [256, 128, 64, 16, 4], seed), n2 = fbm(S, S, [512, 96, 24], seed + 5)
  const pw = 0.6 * PX, ph = 0.3 * PX, grout = 0.012 * PX
  const tone = new Map()
  for (let y = 0; y < S; y++) { const row = Math.floor(y / ph); const off = (row % 2) * pw * 0.5
    for (let x = 0; x < S; x++) { const col = Math.floor((x + off) / pw); const k = row * 97 + col
      if (!tone.has(k)) tone.set(k, 0.9 + r() * 0.16)
      const fx = (x + off) % pw, fy = y % ph; const edge = Math.min(fx, pw - fx, fy, ph - fy)
      const gr = edge < grout ? 1 : edge < grout * 2 ? 1 - (edge - grout) / grout : 0
      const i = y * S + x; const w = n1[i], w2 = n2[i]
      let v = tone.get(k) * (0.86 + 0.22 * w) * (1 - 0.18 * gr) * (0.93 + 0.1 * w2)
      // fine speckle
      v *= 0.97 + 0.06 * (((x * 7919 + y * 104729) % 101) / 101)
      D[i * 4] = Math.min(255, v * 232); D[i * 4 + 1] = Math.min(255, v * 228); D[i * 4 + 2] = Math.min(255, v * 222); D[i * 4 + 3] = 255
      hgt[i] = 1 - gr * 0.8 + (w - 0.5) * 0.15; rough[i] = 0.78 + 0.15 * gr + 0.07 * (1 - w)
    } }
  g.putImageData(id, 0, 0)
  // normal from height
  const nc = cv(S, S), ng = nc.getContext('2d'), nd = ng.createImageData(S, S)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; const hx = hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x - 1 + S) % S)], hy = hgt[((y + 1) % S) * S + x] - hgt[((y - 1 + S) % S) * S + x]
    const k = 2.2; let nx = -hx * k, ny = hy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nd.data[i * 4] = (nx / l * 0.5 + 0.5) * 255; nd.data[i * 4 + 1] = (ny / l * 0.5 + 0.5) * 255; nd.data[i * 4 + 2] = (nz / l * 0.5 + 0.5) * 255; nd.data[i * 4 + 3] = 255 }
  ng.putImageData(nd, 0, 0)
  const rc = cv(S, S), rg = rc.getContext('2d'), rd = rg.createImageData(S, S)
  for (let i = 0; i < S * S; i++) { const v = rough[i] * 255; rd.data[i * 4] = v; rd.data[i * 4 + 1] = v; rd.data[i * 4 + 2] = v; rd.data[i * 4 + 3] = 255 }
  rg.putImageData(rd, 0, 0)
  return { map: toTex(alb, true), normalMap: toTex(nc, false), roughnessMap: toTex(rc, false), metresPerRepeat: 4 }
}
// large-scale grime: a 40 m tile of soft blotches and vertical runs, sampled in metres; 0.5 = neutral
export function grimeTexture(seed = 23) {
  const S = 512; const c = cv(S, S), g = c.getContext('2d'); const d = g.createImageData(S, S)
  const n = fbm(S, S, [256, 128, 48, 12], seed); const runs = fbm(S, S, [512, 6], seed + 3)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x
    // vertical streaking: stretch the noise along y
    const vs = noiseField(1, 1, 1, 1) && 0
    const v = 0.5 + (n[i] - 0.5) * 0.9 - Math.max(0, runs[(y % S) * S + x] - 0.55) * 0.9
    const b = Math.max(0, Math.min(255, v * 255)); d.data[i * 4] = b; d.data[i * 4 + 1] = b; d.data[i * 4 + 2] = b; d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); return toTex(c, false)
}
// rain streaks under sills: 8 variants side by side, white with alpha (dark tint applied by the material)
export function streakTexture(seed = 31) {
  const W = 1024, H = 512; const c = cv(W, H), g = c.getContext('2d'); const r = rng(seed); const d = g.createImageData(W, H)
  const nv = fbm(W, H, [64, 16, 4], seed)
  for (let v = 0; v < 8; v++) { const x0 = v * 128; const cols = []; for (let k = 0; k < 6 + Math.floor(r() * 10); k++) cols.push([r() * 128, 4 + r() * 16, 0.25 + r() * 0.75, 0.3 + r() * 0.7])
    for (let y = 0; y < H; y++) for (let x = 0; x < 128; x++) { let a = 0; const fy = y / H
      for (const [cx, w, len, s] of cols) { const dx = Math.abs(x - cx) / w; if (dx < 1 && fy < len) a += s * (1 - dx * dx) * Math.pow(1 - fy / len, 1.4) }
      a = Math.min(1, a * 0.55 * (0.6 + 0.8 * nv[y * W + x0 + x])) * (1 - Math.pow(Math.abs(x - 64) / 64, 6))
      const i = (y * W + x0 + x) * 4; d.data[i] = 255; d.data[i + 1] = 255; d.data[i + 2] = 255; d.data[i + 3] = a * 255 } }
  g.putImageData(d, 0, 0); const t = toTex(c, true, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t
}
// soot: a soft dark plume shape for above a burnt opening
export function sootTexture(seed = 41) {
  const W = 256, H = 512; const c = cv(W, H), g = c.getContext('2d'); const d = g.createImageData(W, H); const n = fbm(W, H, [128, 48, 16, 6], seed)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const fy = 1 - y / H; const cx = (x / W - 0.5) * 2; const wdt = 0.35 + 0.6 * (1 - fy)
    let a = Math.max(0, 1 - Math.abs(cx) / wdt) * Math.pow(1 - fy, 0.6) * (0.55 + 0.9 * (n[y * W + x] - 0.3)); a = Math.max(0, Math.min(1, a))
    const i = (y * W + x) * 4; d.data[i] = 20; d.data[i + 1] = 17; d.data[i + 2] = 15; d.data[i + 3] = a * 255 }
  g.putImageData(d, 0, 0); const t = toTex(c, true, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t
}
// concrete roof / plaster
export function plainTexture(seed, base, varAmt = 0.18, S = 512) {
  const c = cv(S, S), g = c.getContext('2d'); const d = g.createImageData(S, S); const n = fbm(S, S, [256, 64, 16, 4], seed)
  for (let i = 0; i < S * S; i++) { const v = 1 - varAmt / 2 + varAmt * n[i]; d.data[i * 4] = Math.min(255, base[0] * v); d.data[i * 4 + 1] = Math.min(255, base[1] * v); d.data[i * 4 + 2] = Math.min(255, base[2] * v); d.data[i * 4 + 3] = 255 }
  g.putImageData(d, 0, 0); return toTex(c, true)
}
// foliage card for a street tree (alpha), several clumps
export function treeTexture(seed = 51) {
  const W = 512, H = 512; const c = cv(W, H), g = c.getContext('2d'); const r = rng(seed)
  g.clearRect(0, 0, W, H)
  // trunk and a few branches
  g.strokeStyle = '#2e261e'; g.lineCap = 'round'; g.lineWidth = 14; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2 + 6, H * 0.5); g.stroke()
  g.lineWidth = 6; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(W / 2 + 4, H * (0.55 + k * 0.04)); g.lineTo(W / 2 + (r() - 0.5) * W * 0.6, H * (0.25 + r() * 0.25)); g.stroke() }
  // crown: lobes, each filled with many small leaf clusters, darker inside and below
  const lobes = []; for (let k = 0; k < 9; k++) lobes.push([W / 2 + (r() - 0.5) * W * 0.62, H * (0.18 + r() * 0.36), W * (0.1 + r() * 0.12)])
  for (let k = 0; k < 6000; k++) { const L = lobes[Math.floor(r() * lobes.length)]; const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * L[2]; const x = L[0] + Math.cos(a) * rr, y = L[1] + Math.sin(a) * rr * 0.85
    const edge = rr / L[2]; const l = 0.35 + 0.55 * edge * (0.6 + r() * 0.6) - (y / H) * 0.25; if (r() < 0.06) continue
    g.fillStyle = `rgba(${Math.floor(70 * l + 10)},${Math.floor(86 * l + 12)},${Math.floor(44 * l + 6)},${0.7 + r() * 0.3})`; g.beginPath(); g.ellipse(x, y, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, Math.PI * 2); g.fill() }
  const t = toTex(c, true, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t
}
