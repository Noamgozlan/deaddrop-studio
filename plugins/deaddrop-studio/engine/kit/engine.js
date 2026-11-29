// film kit engine: one 1920x1080 canvas in the renderer's page contract (window.render(t), window.DUR, window.READY).
// The look of an intelligence documentary: a night-shift console (top bar, bottom rail), Heebo type (800 for headlines),
// layouts in the film's reading direction (kit/lang.mjs), amber for tracking and the HUD, red for marks only, cream paper for documents, sources at native size
// over a blurred copy of themselves. Pure functions of time only: no Math.random, nothing carried between frames.
import { langOf, fmtDate } from './lang.mjs'
export const W = 1920, H = 1080
export const QS = new URLSearchParams(location.search)
export const cv = document.getElementById('c')
const MAIN = cv.getContext('2d'); MAIN.imageSmoothingQuality = 'high'
export let g = MAIN                                   // the current target (transitions swap it to offscreen canvases)
export function setCtx(c) { g = c ?? MAIN }
export function mkCanvas(w = W, h = H) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x] }
// fixed colour roles: amber = tracking, HUD, clocks, name lines; red = marks only (X, stamps, strikes); teal = the reconstruction chip
export const C = { bg: '#0A0D10', panel: '#12171C', line: '#27313A', text: '#EDF1F4', dim: '#8E9AA6', faint: '#3A434E', grn: '#3DDC84', amb: '#FFB020', red: '#E5383B', teal: '#5FD3C8',
  paper: '#EFEADF', paperLine: '#B9B4A8', ink: '#15181B', inkDim: '#5E5A52', hl: 'rgba(255,208,0,0.62)', sea: '#1C2C37', land: '#3B4852', coast: '#8796A2' }
export const D = await fetch(QS.get('data') ?? 'data.json').then((r) => r.json())
// the film's language (kit/lang.mjs): its built-in words, and FLIP for a left-to-right language. The layouts below are written
// right to left; with FLIP every one of them is mirrored through fx/fal/fside (anchors, alignment, reading order, growth).
// Timelines, clocks, digits, map geography and footage are never mirrored. In a right-to-left film the helpers return their input.
export const L = langOf(D.lang ?? 'he')
export const FLIP = L.dir === 'ltr'
export const fx = (x) => (FLIP ? W - x : x)
export const fal = (al) => (FLIP ? (al === 'right' ? 'left' : al === 'left' ? 'right' : al) : al)
export const fside = (s) => (FLIP ? (s === 'right' ? 'left' : 'right') : s)
export const AS = FLIP ? 'left' : undefined          // the start edge where the right-to-left code relies on the per-string default
export const fdate = (s) => fmtDate(s, L)
// ?audit=1: every fillText is logged with its box in frame pixels (tests/audit.mjs: no stray script, nothing off the frame)
if (QS.get('audit') === '1') { const F0 = CanvasRenderingContext2D.prototype.fillText; window.AUDIT = []
  CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...r) { if (this.globalAlpha > 0.02 && this.canvas.width === W) { const m = this.measureText(s), T = this.getTransform()
    const P = [[x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent], [x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent]].map(([a, b]) => [T.a * a + T.c * b + T.e, T.b * a + T.d * b + T.f])
    window.AUDIT.push({ s: String(s), a: +this.globalAlpha.toFixed(2), main: this.canvas === cv, geo: !!this.__geo, box: [Math.min(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][0], P[1][0]), Math.max(P[0][1], P[1][1])].map(Math.round) }) }
  return F0.call(this, s, x, y, ...r) } }
// Heebo only (OFL, kit/fonts/OFL.txt): Hebrew and Latin subsets per weight; 800 is the headline weight
const FF = [500, 700, 800].flatMap((w) => [[`kit/fonts/heebo-${w}-he.woff2`, w, 'U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'], [`kit/fonts/heebo-${w}-la.woff2`, w, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2011-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD']])
export async function loadFonts() { await Promise.all(FF.map(([u, w, r]) => new FontFace('Heebo', `url(${u})`, { weight: String(w), unicodeRange: r }).load().then((x) => document.fonts.add(x)).catch(() => console.warn('font', u)))) }
export const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/
export const isRtl = (s) => RTL.test(String(s))
// ---------------------------------------------------------------- maths
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u
export const seg = (t, a, b) => clamp((t - a) / (b - a)), ss = (u) => u * u * (3 - 2 * u), eo = (u) => 1 - Math.pow(1 - u, 3), eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
export const back = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2) }
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
export const inn = (t, a, d = 0.18) => seg(t, a, a + d)
export const prog = (t, s) => seg(t, s.start, s.end)
// the landing time of element i of a shot (absolute): its planned beat; element 0 at or before the start is pre-landed (frame 0 finished)
export function beat(s, i, pre = 0.4) { const L = s.plan?.land ?? []; const t = L[i] ?? s.start + (s.end - s.start) * (0.1 + 0.8 * i / Math.max(1, L.length || 1))
  return i === 0 && t <= s.start + 0.05 ? s.start - pre : t }
// ---------------------------------------------------------------- loading
const IM = new Map()
export const im = (u) => { if (!IM.has(u)) IM.set(u, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + u)); i.src = u })); return IM.get(u) }
export const tryIm = async (u) => { try { return await im(u) } catch (e) { return null } }
const CL = D.CL ?? {}                                  // footage/<id>/clip.json, gathered by build.mjs
export const clipInfo = (id) => CL[id] ?? null
export const isClip = (id) => !!CL[id]
export const clipDur = (id) => (CL[id] ? CL[id].n / CL[id].fps : 0)
const FR = new Map()
function clipFrame(id, i) { const c = CL[id]; const j = clamp(Math.round(i), 0, c.n - 1); const k = id + ':' + j
  if (!FR.has(k)) { FR.set(k, im(`footage/${id}/f_${String(j + 1).padStart(4, '0')}.jpg`)); if (FR.size > 600) FR.delete(FR.keys().next().value) } return FR.get(k) }
// a frame between two source frames, blended by the fraction: 24/25 fps sources play smoothly at 30 (no repeated-frame judder).
// Each call gets its own canvas from a small pool, so two sources drawn in one frame never share a buffer.
const BLP = []; let BLI = 0
async function blendAt(id, sec) { const c = CL[id]; const fi = clamp(sec * c.fps, 0, c.n - 1); const i0 = Math.floor(fi), a = fi - i0; const A = await clipFrame(id, i0)
  if (a < 0.04 || i0 + 1 >= c.n) return A; const B = await clipFrame(id, i0 + 1); if (!BLP[BLI]) BLP[BLI] = mkCanvas(16, 16); const [BLC, BLX] = BLP[BLI]; BLI = (BLI + 1) % 12
  if (BLC.width !== A.width || BLC.height !== A.height) { BLC.width = A.width; BLC.height = A.height }
  BLX.globalAlpha = 1; BLX.drawImage(A, 0, 0); BLX.globalAlpha = a; BLX.drawImage(B, 0, 0); BLX.globalAlpha = 1; return BLC }
// the playback rate that lets a clip fill a shot of d seconds from in-point `from` (never under 0.5: past that it holds)
export const fitRate = (id, d, from = 0) => { const c = CL[id]; if (!c) return 1; const L = c.n / c.fps - from - 0.05; return L > 0 && d > L ? Math.max(0.5, L / d) : 1 }
// a picture for source `id` at local time u (seconds into the shot): a clip frame (held on its last frame, or looped) or a still (footage/<id>.jpg|png)
export async function srcAt(id, u = 0, o = {}) { if (!id) return null
  if (CL[id]) { const c = CL[id]; let sec = (o.in ?? 0) + Math.max(0, u) * (o.rate ?? 1); const L = c.n / c.fps; if (o.loop) sec = ((sec % L) + L) % L; return blendAt(id, clamp(sec, 0, L - 1 / c.fps)) }
  const f = /\.(jpe?g|png|webp)$/i.test(id) ? id : id + '.jpg'; return tryIm(`footage/${f}`) }
// ---------------------------------------------------------------- type and drawing
export function font(sz, w = 700) { return `${w} ${sz}px Heebo` }
// text: Hebrew strings run right-to-left and anchor RIGHT by default (o.al overrides); digits and dates inside stay in order (bidi)
export function txt(s, x, y, o = {}) { const a = o.a ?? 1; if (a <= 0.003 || s == null || s === '') return 0; s = String(s); const he = isRtl(s)
  g.save(); g.globalAlpha *= a; g.font = font(o.s ?? 40, o.w ?? 700); g.direction = o.dir ?? (he ? 'rtl' : 'ltr'); g.textAlign = o.al ?? (he ? 'right' : 'left'); g.textBaseline = 'alphabetic'
  if (o.ls) g.letterSpacing = o.ls + 'px'; if (o.sh) { g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = o.sh; g.shadowOffsetY = o.sh / 6 }
  g.fillStyle = o.c ?? C.text; g.fillText(s, Math.round(x), Math.round(y)); const m = g.measureText(s).width; g.restore(); return m }
export const mw = (s, sz, w = 700) => { g.save(); g.font = font(sz, w); g.direction = isRtl(s) ? 'rtl' : 'ltr'; const m = g.measureText(String(s)).width; g.restore(); return m }
// fixed-width digits for clocks and counters (canvas has no tabular figures); always left to right
export function num(s, x, y, o = {}) { const a = o.a ?? 1; if (a <= 0.003) return 0; s = String(s); const sz = o.s ?? 64, w = o.w ?? 700
  const cw = mw('0', sz, w); const nw = (ch) => (/[0-9]/.test(ch) ? cw : mw(ch, sz, w)); let tot = 0; for (const ch of s) tot += nw(ch)
  let xx = o.al === 'right' ? x - tot : o.al === 'center' ? x - tot / 2 : x
  g.save(); g.globalAlpha *= a; g.font = font(sz, w); g.direction = 'ltr'; g.textAlign = 'center'; g.fillStyle = o.c ?? C.text; if (o.sh) { g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = o.sh }
  for (const ch of s) { const ww = nw(ch); g.fillText(ch, Math.round(xx + ww / 2), Math.round(y)); xx += ww } g.restore(); return tot }
export const numW = (s, sz, w = 700) => { const cw = mw('0', sz, w); let tot = 0; for (const ch of String(s)) tot += /[0-9]/.test(ch) ? cw : mw(ch, sz, w); return tot }
// word wrap (by words, so Hebrew marks stay on their letters): lines no wider than wd at size sz
export function wrap(s, wd, sz, w = 700) { const out = []; let line = ''; for (const word of String(s).split(/[ \t\n]+/).filter(Boolean)) { const tryL = line ? line + ' ' + word : word; if (line && mw(tryL, sz, w) > wd) { out.push(line); line = word } else line = tryL } if (line) out.push(line); return out }
export function fill(x, y, w, h, c, a = 1) { if (a <= 0) return; g.save(); g.globalAlpha *= a; g.fillStyle = c; g.fillRect(x, y, w, h); g.restore() }
export function withA(a, fn) { if (a <= 0.003) return; g.save(); g.globalAlpha *= a; fn(); g.restore() }
export function hair(x0, y0, x1, y1, c = C.line, w = 1, dash) { g.save(); g.strokeStyle = c; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore() }
export function frameRect(x, y, w, h, c = C.line, lw = 1, dash) { g.save(); g.strokeStyle = c; g.lineWidth = lw; if (dash) g.setLineDash(dash); g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); g.restore() }
export function poly(pts, o = {}) { if (pts.length < 2) return; g.save(); if (o.a != null) g.globalAlpha *= o.a; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (o.close) g.closePath()
  if (o.fill) { g.fillStyle = o.fill; g.fill() } if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.lw ?? 1; g.lineJoin = 'round'; g.lineCap = o.cap ?? 'round'; if (o.dash) g.setLineDash(o.dash); if (o.glow) { g.shadowColor = o.stroke; g.shadowBlur = o.glow } g.stroke() } g.restore() }
export function circ(x, y, r, o = {}) { g.save(); if (o.a != null) g.globalAlpha *= o.a; g.beginPath(); g.arc(x, y, Math.max(0, r), o.a0 ?? 0, o.a1 ?? Math.PI * 2); if (o.glow) { g.shadowColor = o.fill ?? o.stroke; g.shadowBlur = o.glow }
  if (o.fill) { g.fillStyle = o.fill; g.fill() } if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.lw ?? 1; if (o.dash) g.setLineDash(o.dash); g.stroke() } g.restore() }
export function rrect(x, y, w, h, r, o = {}) { g.save(); if (o.a != null) g.globalAlpha *= o.a; g.beginPath(); g.roundRect(x, y, w, h, r); if (o.sh) { g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = o.sh; g.shadowOffsetY = o.sh / 3 }
  if (o.fill) { g.fillStyle = o.fill; g.fill() } g.shadowColor = 'transparent'; if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = o.lw ?? 1; if (o.dash) g.setLineDash(o.dash); g.stroke() } g.restore() }
export function clipR(x, y, w, h, fn) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(); g.restore() }
// cover-fit a picture into a box with a push z and a focus point (fx, fy 0..1)
export function cover(img, x, y, w, h, z = 1, fx = 0.5, fy = 0.5) { if (!img) return; const ir = img.width / img.height, br = w / h
  let sw = img.width, sh = img.height; if (ir > br) sw = sh * br; else sh = sw / br; sw /= z; sh /= z
  const sx = clamp(fx * img.width - sw / 2, 0, img.width - sw), sy = clamp(fy * img.height - sh / 2, 0, img.height - sh); g.drawImage(img, sx, sy, sw, sh, x, y, w, h) }
// ---------------------------------------------------------------- grounds: every text layout stands on a moving picture
// ground(t, img): the picture blurred, graded down, drifting slowly (the scene's own world), plus a faint analyst grid. No picture: a lit gradient.
const [BGS, BGX] = mkCanvas(192, 108)
export function blurFill(img, b = 0.62, z = 1.1, dx = 0, dy = 0, blur = 4) { if (!img) return; BGX.clearRect(0, 0, 192, 108); const sv = g; g = BGX; cover(img, 0, 0, 192, 108, 1); g = sv
  g.save(); g.filter = `blur(${blur}px) brightness(${b}) saturate(0.7)`; g.drawImage(BGS, -W * (z - 1) / 2 + dx, -H * (z - 1) / 2 + dy, W * z, H * z); g.filter = 'none'; g.restore() }
export function ground(t, img, o = {}) {
  if (img) blurFill(img, o.b ?? 0.85, 1.14 + 0.03 * Math.sin(t / 11), 40 * Math.sin(t / 23), 24 * Math.cos(t / 29))
  else { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#2A3640'); gr.addColorStop(1, '#161D23'); g.fillStyle = gr; g.fillRect(0, 0, W, H) }
  const step = 60, ox = (t * 4) % step; g.save(); g.globalAlpha = o.grid ?? 0.16; g.strokeStyle = '#05080b'; g.lineWidth = 1; g.beginPath()
  for (let x = -step + ox; x < W + step; x += step) { g.moveTo(Math.round(x) + 0.5, 0); g.lineTo(Math.round(x) + 0.5, H) } for (let y = 0; y < H; y += step) { g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5) } g.stroke(); g.restore()
  vignette(0.3) }
// a dark gradient from one side, for type over pictures (no flat boxes)
export function sideShade(side = 'right', w = 900, a = 0.78) { const gr = side === 'right' ? g.createLinearGradient(W - w, 0, W, 0) : g.createLinearGradient(w, 0, 0, 0)
  gr.addColorStop(0, 'rgba(7,9,11,0)'); gr.addColorStop(0.45, `rgba(7,9,11,${a * 0.8})`); gr.addColorStop(1, `rgba(7,9,11,${a})`); g.fillStyle = gr; if (side === 'right') g.fillRect(W - w, 0, w, H); else g.fillRect(0, 0, w, H) }
export function bottomShade(h = 360, a = 0.8) { const gr = g.createLinearGradient(0, H - h, 0, H); gr.addColorStop(0, 'rgba(6,9,12,0)'); gr.addColorStop(1, `rgba(6,9,12,${a})`); g.fillStyle = gr; g.fillRect(0, H - h, W, h) }
export function vignette(a = 0.22) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.05); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H) }
const NZ = []; { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 6; k++) { const [c, x] = mkCanvas(256, 256); const d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (rnd() + rnd() + rnd() - 1.5) * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 } x.putImageData(d, 0, 0); NZ.push(c) } }
export function grain(frame, a = 0.06) { if (a <= 0) return; g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = a; const n = NZ[((frame % 6) + 6) % 6]; const ox = (frame * 37) % 256, oy = (frame * 91) % 256
  for (let y = -oy; y < H; y += 256) for (let x = -ox; x < W; x += 256) g.drawImage(n, x, y); g.restore() }
// ---------------------------------------------------------------- evidence: a source at native size (never past 1.5x) on a blurred copy of itself
export const SCALES = {}
function noteScale(id, k) { if (!(SCALES[id] >= k - 1e-6)) SCALES[id] = k; if (k > 1.5 + 1e-3) console.warn(`OVERSCALE ${id} ${k.toFixed(3)}`) }
// plate(id, img, box, u, o): the picture in the box [X, Y, w, h] at scale k <= o.max (1.5), centred, pushed z0 -> z1 over u; returns the drawn rect
export function plate(id, img, box, u, o = {}) { if (!img) return null; const [BX, BY, BW, BH] = box; const iw = img.width, ih = img.height
  const kmax = o.max ?? 1.5; const k = Math.min(kmax, BW / iw, BH / ih); const z = lerp(o.z0 ?? 1.0, o.z1 ?? 1.04, ss(u)); const kz = Math.min(kmax, k * z)
  const sw = Math.min(iw, iw * k / kz), sh = Math.min(ih, ih * k / kz), sx = (iw - sw) * (o.fx ?? 0.5), sy = (ih - sh) * (o.fy ?? 0.5)
  const w = Math.round(iw * k), h = Math.round(ih * k), X = Math.round(BX + (BW - w) / 2), Y = Math.round(BY + (BH - h) / 2); noteScale(id, kz)
  fill(X, Y, w, h, '#000'); g.drawImage(img, sx, sy, sw, sh, X, Y, w, h); if (o.dim) fill(X, Y, w, h, '#000', o.dim)
  if (o.border !== false) frameRect(X - 1, Y - 1, w + 2, h + 2, '#5A6470', 1); return { X, Y, w, h } }
// ---------------------------------------------------------------- labels and marks (box-free: shadowed type, thin lines)
// a source tag: small type with a soft shadow and a grey chip, anchored at its start edge xr (right; left when FLIP)
export function tag(s, xr, y, o = {}) { const a = o.a ?? 1; if (a <= 0 || !s) return 0; const sz = o.s ?? 24
  if (FLIP) { const tw = txt(s, xr + 14, y, { s: sz, w: 500, c: o.c ?? C.text, a, al: 'left', sh: 8 }); fill(xr + 1, y - sz * 0.8, 4, sz * 0.78, o.chip ?? C.dim, a); return tw + 14 }
  const tw = txt(s, xr - 14, y, { s: sz, w: 500, c: o.c ?? C.text, a, al: 'right', sh: 8 })
  fill(xr - 5, y - sz * 0.8, 4, sz * 0.78, o.chip ?? C.dim, a); return tw + 14 }
// a name label: the name big (Heebo 800), a thin amber line, the role under it; anchored at its start edge xr (right; left when FLIP)
export function nameLabel(t, at, name, role, xr, y, o = {}) { const u = inn(t, at, 0.3); if (u <= 0) return; const a = (o.a ?? 1) * u, dx = (1 - eo(u)) * 40
  if (FLIP) { const nw = mw(name, o.s ?? 64, 800); txt(name, xr + dx, y, { s: o.s ?? 64, w: 800, a, al: 'left', sh: 14 })
    const lw = Math.max(nw, mw(role ?? '', 30, 500)) * eo(seg(t, at + 0.1, at + 0.5)); fill(xr + dx, y + 18, lw, 3, C.amb, a)
    if (role) txt(role, xr + dx, y + 60, { s: 30, w: 500, c: '#D8DEE3', a, al: 'left', sh: 10 }); return }
  const nw = mw(name, o.s ?? 64, 800); txt(name, xr - dx, y, { s: o.s ?? 64, w: 800, a, al: 'right', sh: 14 })
  const lw = Math.max(nw, mw(role ?? '', 30, 500)) * eo(seg(t, at + 0.1, at + 0.5)); fill(xr - lw - dx, y + 18, lw, 3, C.amb, a)
  if (role) txt(role, xr - dx, y + 60, { s: 30, w: 500, c: '#D8DEE3', a, al: 'right', sh: 10 }) }
// a word that lands: drops with a small overshoot (impact)
export function drop(s, x, y, t, at, o = {}) { const u = seg(t, at, at + 0.32); if (u <= 0) return 0; const dy = (1 - back(u)) * -34
  return txt(s, x, y + dy, { s: o.s ?? 72, w: o.w ?? 800, a: (o.a ?? 1) * Math.min(1, u * 3), c: o.c, al: o.al, sh: o.sh ?? 16 }) }
// corner brackets (a tracking box): white while it searches, amber after `lock` (scale 1.5 -> 1 in 0.22 s); no per-frame jitter
export function tbox(b, t, o = {}) { if (!b) return; let [x0, y0, x1, y1] = b; const pad = o.pad ?? 8; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
  const lock = o.lock != null && t >= o.lock; const k = lock ? eo(seg(t, o.lock, o.lock + 0.22)) : 0; const sc = lock ? lerp(1.5, 1, k) : 1
  const cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2), hw = Math.round((x1 - x0) / 2 * sc), hh = Math.round((y1 - y0) / 2 * sc)
  const col = o.c ?? (lock ? C.amb : 'rgba(237,241,244,0.92)'); const L = Math.min(26, hw * 0.5, hh * 0.6); const lw = lock ? 3 : 2; const a = o.a ?? 1
  withA(a, () => { g.save(); g.strokeStyle = col; g.lineWidth = lw; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 5; g.beginPath(); const o5 = lw % 2 ? 0.5 : 0
    for (const [px, py, dx, dy] of [[cx - hw, cy - hh, 1, 1], [cx + hw, cy - hh, -1, 1], [cx - hw, cy + hh, 1, -1], [cx + hw, cy + hh, -1, -1]]) { g.moveTo(px + o5 + dx * L, py + o5); g.lineTo(px + o5, py + o5); g.lineTo(px + o5, py + o5 + dy * L) } g.stroke(); g.restore() })
  if (o.label) txt(o.label, FLIP ? cx - hw : cx + hw, cy - hh - 14, { s: o.ls ?? 30, w: 700, c: lock ? C.amb : C.text, a, al: FLIP ? 'left' : 'right', sh: 10 })
  return [cx - hw, cy - hh, cx + hw, cy + hh] }
// a highlighter drawn once under one line, landing just after the text (rtl: it grows from the right)
export function hl(t, at, x, y, w, h, o = {}) { const u = eo(seg(t, at, at + (o.d ?? 0.5))); if (u <= 0) return; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = o.a ?? 1; g.fillStyle = o.c ?? C.hl
  if (o.rtl) g.fillRect(x + w * (1 - u), y, w * u, h); else g.fillRect(x, y, w * u, h); g.restore() }
export function strike(t, at, x0, x1, y, o = {}) { const u = eo(seg(t, at, at + (o.d ?? 0.35))); if (u <= 0) return; const lw = o.lw ?? 5; if (o.rtl ?? !FLIP) fill(x1 - (x1 - x0) * u, y - lw / 2, (x1 - x0) * u, lw, o.c ?? C.red); else fill(x0, y - lw / 2, (x1 - x0) * u, lw, o.c ?? C.red) }
export function tick(x, y, t, at, sz = 30, c = C.grn) { const u = eo(seg(t, at, at + 0.27)); if (u <= 0) return; const p = [[x - sz * 0.32, y], [x - sz * 0.08, y + sz * 0.24], [x + sz * 0.34, y - sz * 0.26]]
  const q = u < 0.4 ? [p[0], [lerp(p[0][0], p[1][0], u / 0.4), lerp(p[0][1], p[1][1], u / 0.4)]] : [p[0], p[1], [lerp(p[1][0], p[2][0], (u - 0.4) / 0.6), lerp(p[1][1], p[2][1], (u - 0.4) / 0.6)]]; poly(q, { stroke: c, lw: sz * 0.14 }) }
// a red X drawn in two strokes (0.3 s) over a point
export function redX(x, y, r, t, at, o = {}) { const u = seg(t, at, at + 0.3); if (u <= 0) return; const a = eo(clamp(u * 2)), b = eo(clamp(u * 2 - 1)); const lw = o.lw ?? r * 0.18
  poly([[x - r, y - r], [x - r + 2 * r * a, y - r + 2 * r * a]], { stroke: C.red, lw }); if (b > 0) poly([[x + r, y - r], [x + r - 2 * r * b, y - r + 2 * r * b]], { stroke: C.red, lw }) }
// a stamp: scale 2.6 -> 1 in 0.16 s, then a soft 0.05 s flash on impact (build.mjs lists the time in FLASH so the QA does not call it a glitch)
export function stamp(s, x, y, t, at, o = {}) { const u = seg(t, at, at + 0.16); if (u <= 0) return; const k = lerp(2.6, 1, u * u); const c = o.c ?? C.red; const sz = o.s ?? 72; const tw = mw(s, sz, 800) + 60
  g.save(); g.translate(x, y); g.rotate(o.rot ?? (FLIP ? 0.09 : -0.09)); g.scale(k, k); g.globalAlpha *= Math.min(1, u * 2) * (o.a ?? 1); g.strokeStyle = c; g.lineWidth = 7; g.strokeRect(-tw / 2, -sz * 0.75, tw, sz * 1.5)
  g.fillStyle = c; g.font = font(sz, 800); g.textAlign = 'center'; g.direction = isRtl(s) ? 'rtl' : 'ltr'; g.textBaseline = 'middle'; g.fillText(s, 0, 4); g.restore()
  if (t >= at + 0.16 && t < at + 0.21) fill(0, 0, W, H, '#fff', 0.14 * (1 - (t - at - 0.16) / 0.05)) }
export const jolt = (t, at, k = 10) => { const u = t - at; if (u < 0 || u > 0.3) return [0, 0]; const q = (1 - u / 0.3) ** 2 * k; return [Math.sin(u * 70) * q, Math.cos(u * 55) * q * 0.7] }
// typed text by word (Hebrew marks stay on their letters): words visible after t0 at wps words per second
export const typed = (s, t, t0, wps = 5) => { const w = String(s).split(' '); return w.slice(0, Math.max(0, Math.floor((t - t0) * wps))).join(' ') }
// ---------------------------------------------------------------- grounds and the spine, shared by devices and the console
// the ground of a shot: opts.bg, else the source build.mjs inherited from the last picture before it (s.gnd); a clip slows to fill the shot (no loop jumps)
export async function groundOf(t, s, o = {}) { const id = s.opt?.bg ?? s.gnd; const img = id ? await srcAt(id, t - s.start, { rate: fitRate(id, s.end - s.start) }) : null; ground(t, img, o); return img }
// spine lamps: the state of item i at t (data.json SPINE, built from shots.json "spine"): hid -> dark (named) -> amb (active, blinking) -> grn (met)
export function lamps(t) { const SP = D.SPINE; if (!SP) return []; return SP.items.map((it) => { const st = { name: it.name, s: 'hid', since: 0 }
  if (it.named == null || t < it.named) return st; st.s = 'dark'; st.since = t - it.named
  if (it.active != null && t >= it.active) { st.s = 'amb'; st.since = t - it.active }
  if (it.met != null && t >= it.met) { st.s = 'grn'; st.since = t - it.met } return st }) }
export function lampDisc(l, x, y, r, t) { if (l.s === 'hid') return; const col = { dark: '#2A333C', amb: C.amb, grn: C.grn }[l.s]; const a = l.s === 'amb' ? 0.55 + 0.45 * (0.5 + 0.5 * Math.cos(t * 6.3)) : 1
  circ(x, y, r + 3, { fill: '#0b0f12' }); circ(x, y, r, { fill: col, a, glow: l.s === 'dark' ? 0 : 14 }); if (l.s === 'dark') circ(x, y, r, { stroke: '#4a5560', lw: 2 })
  if (l.s === 'grn' && l.since < 0.6) circ(x, y, r + 30 * eo(l.since / 0.6), { stroke: C.grn, lw: 3, a: 1 - l.since / 0.6 }) }
