// film kit page: plays data.json (tools/build.mjs). One renderer per device, transitions composite two shots, then the console
// (top bar with the spine lamps and the source line, bottom rail with the reconstruction mark, place and date) and the subtitles.
// ?from=&to= renders a stretch, ?shot=<id> one shot, ?nograin=1 for stills, ?dev=<name> previews one device with its demo opts (&dur=5).
import * as E from './engine.js'
import * as P from './devices/pictures.js'
import * as B from './devices/boards.js'
import * as K from './devices/docs.js'
import { DEV, demoOf } from './registry.mjs'
import { ILLUS } from './lang.mjs'
const { W, H, D, QS, C, L, FLIP, fdate, clamp, eo, ss, seg, fill, txt, mw, num, numW, hair, frameRect, circ, mkCanvas, setCtx } = E
await E.loadFonts()
const R = { ...P, ...B, ...K }
let SC = D.SHOTS
// device preview: one synthetic shot of `dev` with its demo opts, planned exactly as build.mjs would
if (QS.get('dev')) { const dev = QS.get('dev'), e = DEV[dev], d = +(QS.get('dur') ?? 5); const opt = JSON.parse(JSON.stringify(demoOf(dev, D.lang) ?? {}))
  const pl = e.plan(opt, d, []); const land = pl.land.filter((x) => x != null).map((x) => +x.toFixed(3))
  SC = [{ id: 'dev', dev, kind: e.kind, start: 0, end: d, tin: { type: 'cut', dur: 0 }, music: 'none', opt, plan: { land }, beats: land.filter((x) => x > 0.01), rail: {} }]; D.DUR = d }
const byId = Object.fromEntries(SC.map((s) => [s.id, s]))
let OFF = +(QS.get('from') ?? 0), END = +(QS.get('to') ?? D.DUR)
if (QS.get('shot')) { const s = byId[QS.get('shot')]; OFF = s.start; END = s.end }
window.DUR = +(END - OFF).toFixed(3)
const [CA, XA] = mkCanvas(), [CB, XB] = mkCanvas(), [SM, XS] = mkCanvas(480, 270)
async function draw(s, t) { E.g.save(); try { await R[s.dev](t, s) } catch (e) { console.error('shot', s.id, s.dev, e.message); fill(0, 0, W, H, C.bg) } E.g.restore()
  E.g.setTransform(1, 0, 0, 1, 0, 0); E.g.globalAlpha = 1; E.g.filter = 'none'; E.g.globalCompositeOperation = 'source-over' }
async function into(x, s, t) { setCtx(x); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; await draw(s, t); setCtx(null) }
// the transition window of a shot: a dip fades out BEFORE the cut and back in after it; whip and flash are centred on the cut
export function win(s) { const d = s.tin?.dur ?? 0; if (!d || s.tin.type === 'cut') return null; return [s.start - d / 2, s.start + d / 2] }
let lastI = 0
function sceneAt(t) { let i = Math.min(lastI, SC.length - 1); while (i > 0 && t < SC[i].start) i--; while (i < SC.length - 1 && t >= SC[i + 1].start) i++; lastI = i; return i }
async function frame(t) { const i = sceneAt(t); const s = SC[i]; const nx = SC[i + 1]
  let tr = null; if (nx) { const w = win(nx); if (w && t >= w[0]) tr = [s, nx, w] } if (!tr && i > 0) { const w = win(s); if (w && t < w[1]) tr = [SC[i - 1], s, w] }
  if (!tr) { await draw(s, t); return s }
  const [a, b, [w0, w1]] = tr; const p = clamp((t - w0) / (w1 - w0)); const ty = b.tin.type; const cur = t < b.start ? a : b
  if (ty === 'dip') { await draw(cur, t); fill(0, 0, W, H, '#000', 1 - Math.abs(p - 0.5) * 2); return cur }
  if (ty === 'flash') { await draw(cur, t); fill(0, 0, W, H, '#fff', 0.85 * Math.max(0, 1 - Math.abs(t - b.start) / (b.tin.dur / 2))); return cur }
  if (ty === 'whip') { await into(XA, a, t); await into(XB, b, Math.max(t, b.start))   // one continuous pan in reading direction (right to left; left to right when FLIP); taps fake the motion blur
    const e = E.eio(p), sp = 220 * Math.sin(Math.PI * p); E.g.save(); fill(0, 0, W, H, '#000')
    for (let j = 0; j < 10; j++) { const o = (j - 4.5) * sp / 4.5; E.g.globalAlpha = j ? 0.16 : 1; if (FLIP) { E.g.drawImage(CA, -e * W - o, 0); E.g.drawImage(CB, W - e * W - o, 0) } else { E.g.drawImage(CA, e * W + o, 0); E.g.drawImage(CB, -W + e * W + o, 0) } } E.g.restore(); return cur }
  await draw(cur, t); return cur }
// ---------------------------------------------------------------- the console (mirrored when FLIP: the lamps and the date tile on the start side)
const SP = D.SPINE ?? null, { lamps, lampDisc } = E
function topBar(t, s) { const ls = lamps(t); const anyL = ls.some((l) => l.s !== 'hid'); const src = s.rail?.src; if (s.rail?.bar === false || (!anyL && !src)) return
  fill(0, 0, W, 64, 'rgba(9,12,15,0.84)'); hair(0, 64, W, 64, '#2b353f')
  if (anyL && FLIP) { let x = 54; ls.forEach((l) => { if (l.s === 'hid') return; lampDisc(l, x, 32, 11, t); const nw = txt(l.name, x + 22, 42, { s: 26, w: 700, c: l.s === 'dark' ? C.dim : C.text, al: 'left' }); x += nw + 70 })
    const n = ls.filter((l) => l.s === 'grn').length; txt(L.t.count(SP.label ?? L.t.spine, n, ls.length), x + 10, 47, { s: 38, w: 800, al: 'left', c: n === ls.length ? C.grn : C.text }) }
  else if (anyL) { let x = W - 54; ls.forEach((l) => { if (l.s === 'hid') return; lampDisc(l, x, 32, 11, t); const nw = txt(l.name, x - 22, 42, { s: 26, w: 700, c: l.s === 'dark' ? C.dim : C.text, al: 'right' }); x -= nw + 70 })
    const n = ls.filter((l) => l.s === 'grn').length; txt(L.t.count(SP.label ?? L.t.spine, n, ls.length), x - 10, 47, { s: 38, w: 800, al: 'right', c: n === ls.length ? C.grn : C.text }) }
  if (src && FLIP) { fill(W - 29, 22, 5, 26, C.amb); txt(src, W - 40, 44, { s: 28, w: 700, al: 'right', c: C.text }) }
  else if (src) { fill(24, 22, 5, 26, C.amb); txt(src, 40, 44, { s: 28, w: 700, al: 'left', c: C.text }) } }
function rail(t, s) { const r = s.rail ?? {}; if (r.off) return; fill(0, H - 42, W, 42, 'rgba(9,12,15,0.84)'); hair(0, H - 42, W, H - 42, '#2b353f')
  const parts = [r.mark, r.source, D.fictional ? (D.fictional === true ? L.t.fiction : D.fictional) : null].filter(Boolean), chip = ILLUS.includes(r.mark) ? C.amb : r.mark ? C.teal : C.dim
  if (parts.length && FLIP) { fill(W - 33, H - 32, 5, 22, chip); txt(parts.join(' · '), W - 44, H - 13, { s: 24, w: 500, al: 'right', c: C.text }) }
  else if (parts.length) { fill(28, H - 32, 5, 22, chip); txt(parts.join(' · '), 44, H - 13, { s: 24, w: 500, al: 'left', dir: 'rtl', c: C.text }) }
  if (r.place) txt(r.place, W / 2, H - 13, { s: 22, w: 500, al: 'center', c: C.dim })
  if (r.date) { const dt = fdate(r.date); const at = r.dateAt ?? s.start; const u = seg(t, at, at + 0.28); const w = Math.max(150, numW(dt, 26, 700) + 40); const x = FLIP ? 28 : W - 28 - w, y = H - 40
    fill(x, y, w, 38, '#151b21'); frameRect(x, y, w, 38, '#36424d'); E.clipR(x, y, w, 38, () => num(dt, x + w / 2, y + 28 + (1 - eo(u)) * -38, { s: 26, w: 700, al: 'center' })) } }
// subtitles: always on; one line, Heebo 700, white on a black box at 0.62 opacity, centred above the rail
function subtitle(t) { const q = (D.CUES ?? []).find((c) => t >= c.from && t < c.to); if (!q) return; let sz = 36; while (mw(q.text, sz, 700) > 1640 && sz > 28) sz--
  const w2 = mw(q.text, sz, 700); fill(W / 2 - w2 / 2 - 20, 984 - sz - 2, w2 + 40, sz + 16, '#000', 0.62); txt(q.text, W / 2, 984, { s: sz, w: 700, al: 'center', sh: 6 }) }
window.render = async (tt) => { const t = clamp(OFF + tt, 0, D.DUR - 1 / 60); setCtx(null); const g = E.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; fill(0, 0, W, H, C.bg)
  const s = await frame(t); g.setTransform(1, 0, 0, 1, 0, 0)
  if (QS.get('nograin') !== '1') E.grain(Math.round(t * 30), s.kind === 'doc' ? 0.035 : 0.06)
  E.vignette(0.16); topBar(t, s); rail(t, s); subtitle(t) }
window.SCALES = E.SCALES
await window.render(0)
window.READY = true
