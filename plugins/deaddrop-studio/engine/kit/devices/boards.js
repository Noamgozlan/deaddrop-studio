// Board devices: diagrams on a moving picture ground (never on an empty field). spine (the conditions), timeline, clock, versions,
// orgchart (the red-X chart, on cream). Layouts in the film's reading direction (mirrored when FLIP); dates, digits and the
// timeline axis stay left to right.
import { W, H, C, g, L, FLIP, fx, fal, AS, fdate, clamp, lerp, seg, ss, eo, eio, back, inn, prog, beat, srcAt, fitRate, txt, mw, num, numW, wrap, fill, withA, hair, frameRect, poly, circ, rrect, clipR,
  cover, ground, groundOf, sideShade, bottomShade, vignette, drop, redX, lamps, lampDisc } from '../engine.js'
const pop = (t, at, d = 0.28) => { const u = seg(t, at, at + d); return u <= 0 ? 0 : back(u) }
// a light camera push for boards (the whole layout breathes in)
function push(t, s, k = 0.035) { const z = 1 + k * ss(prog(t, s)); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2) }
// ---------------------------------------------------------------- spine: the conditions as lamps across the lower third
export async function spine(t, s) { const o = s.opt; await groundOf(t, s); bottomShade(560, 0.85); g.save(); push(t, s, 0.025)
  const ls = lamps(Math.max(t, s.start + 0.01)); const n = Math.max(1, ls.length), gap = Math.min(340, 1500 / n), y = 760, r = 42
  if (o.title) drop(o.title, W / 2, 520, t, beat(s, 0), { s: 58, al: 'center' })
  ls.forEach((l, i) => { const x = FLIP ? W / 2 + (i - (n - 1) / 2) * gap : W / 2 + ((n - 1) / 2 - i) * gap; const ra = eo(seg(t, s.start + i * 0.1 - 0.4, s.start + i * 0.1)); if (ra <= 0) return; const lo = l.s === 'hid' ? { ...l, s: 'dark' } : l
    withA(ra, () => { lampDisc(lo, x, y - 30 + (1 - ra) * 40, r, t); num(String(i + 1), x, y - 16 + (1 - ra) * 40, { s: 34, w: 800, al: 'center', c: '#0b0f12' })
      let nz = 50; while (nz > 30 && mw(l.name, nz, 800) > gap - 28) nz--   // a long name shrinks to its slot (names never touch)
      txt(l.name, x, y + 72, { s: nz, w: 800, al: 'center', c: lo.s === 'grn' ? C.grn : lo.s === 'amb' ? C.amb : C.text, sh: 12 }) }) })
  g.restore() }
// ---------------------------------------------------------------- timeline: dates drop in, an amber head runs to the latest
export async function timeline(t, s) { const o = s.opt, ev = o.events ?? []; await groundOf(t, s); g.save(); push(t, s)
  const x0 = 260, x1 = W - 260, y = 610, n = Math.max(1, ev.length); const X = (i) => (n === 1 ? (x0 + x1) / 2 : lerp(x0, x1, i / (n - 1)))
  if (o.title) drop(o.title, fx(W - 160), 250, t, s.start - 0.4, { s: 64, al: AS })
  const grow = eo(seg(t, s.start - 0.4, s.start + 0.5)); hair(x0 - 60, y, lerp(x0 - 60, x1 + 60, grow), y, 'rgba(237,241,244,0.6)', 3)
  let last = -1; ev.forEach((e, i) => { if (t >= beat(s, i)) last = i })
  if (last >= 0) { const b = beat(s, last), hx = lerp(last > 0 ? X(last - 1) : x0 - 60, X(last), eo(seg(t, b, b + 0.5))); hair(x0 - 60, y, hx, y, C.amb, 5); circ(hx, y, 13, { fill: C.amb, glow: 18 }) }
  ev.forEach((e, i) => { const b = beat(s, i), u = pop(t, b); if (u <= 0) return; const x = X(i), a = Math.min(1, u)
    circ(x, y, 11 * u, { fill: i === last ? C.amb : C.text }); hair(x, y - 18, x, y - 46 * a, 'rgba(237,241,244,0.5)', 2)
    num(fdate(e.date), x, y + 72, { s: 44, w: 700, al: 'center', c: i === last ? C.amb : C.text, a, sh: 10 })
    const L = wrap(e.label, 300, 44, 800); L.forEach((l, j) => txt(l, x, y - 70 - (L.length - 1 - j) * 50 + (1 - a) * 20, { s: 44, w: 800, al: 'center', a, sh: 14 }))
    if (e.sub) txt(e.sub, x, y + 118, { s: 28, w: 500, al: 'center', c: '#D0D7DD', a, sh: 8 }) })
  g.restore() }
// ---------------------------------------------------------------- clock: a big time tile
const p2 = (n) => String(Math.floor(n)).padStart(2, '0')
function fmtT(sec, f = 'mm:ss') { sec = Math.max(0, sec); if (f === 'hh:mm') return `${p2(sec / 3600)}:${p2((sec / 60) % 60)}`; if (f === 'T+mm:ss') return `T+${p2(sec / 60)}:${p2(sec % 60)}`; return `${p2(sec / 60)}:${p2(sec % 60)}` }
export async function clock(t, s) { const o = s.opt, b0 = beat(s, 0), b1 = beat(s, 1)
  if (o.sharp && (o.bg ?? s.gnd)) { const img = await srcAt(o.bg ?? s.gnd, t - s.start, { rate: fitRate(o.bg ?? s.gnd, s.end - s.start) }); cover(img, 0, 0, W, H, 1 + 0.04 * ss(prog(t, s))); vignette(0.4); fill(0, 0, W, H, '#05080b', 0.25) } else await groundOf(t, s)
  let text = o.text ?? '00:00'; if (o.from != null && o.to != null) text = fmtT(lerp(o.from, o.to, ss(seg(t, b0, b1))), o.fmt)
  const sz = o.s ?? 150, w = numW(o.spin ? text.replace(/\d/g, '0') : text, sz) + 130, h = sz * 1.5, x = W / 2 - w / 2, yc = o.y ?? 470, y = yc - h / 2, k = pop(t, b0, 0.3); if (k <= 0) return
  g.save(); g.translate(W / 2, yc); g.scale(lerp(0.92, 1, Math.min(1, k)), lerp(0.92, 1, Math.min(1, k))); g.translate(-W / 2, -yc)
  fill(x, y, w, h, 'rgba(14,18,22,0.9)'); frameRect(x, y, w, h, '#3b4753', 2); hair(x, y + h / 2, x + w, y + h / 2, 'rgba(0,0,0,0.6)', 2)
  // spin: the tile rolls up through real earlier times and stops on the value within 0.9 s
  const hm = o.spin ? /^(\d\d):(\d\d)$/.exec(text) : null, land = hm ? Math.min(b1, b0 + 0.9) : b1
  clipR(x, y, w, h, () => { const flip = o.from == null ? seg(t, land, land + 0.3) : 1, base = y + h * 0.72
    if (hm && t < land) { const left = (1 - eo(seg(t, b0, land))) * 12, n = Math.ceil(left), f = n - left
      const at = (k) => { const m = ((+hm[1] * 60 + +hm[2] - k) % 1440 + 1440) % 1440; return `${p2(m / 60)}:${p2(m % 60)}` }
      num(at(n), W / 2, base - f * h, { s: sz, al: 'center', c: C.dim }); if (n > 0) num(at(n - 1), W / 2, base + (1 - f) * h, { s: sz, al: 'center', c: C.dim }) }
    else num(text, W / 2, base + (hm ? 0 : (1 - back(Math.min(1, flip + 0.0001))) * -h * 0.5), { s: sz, al: 'center', c: C.amb }) })
  g.restore()
  if (o.sub) txt(o.sub, W / 2, y + h + 76, { s: 50, w: 800, al: 'center', sh: 14, a: inn(t, b1, 0.3) }) }
// ---------------------------------------------------------------- versions: two sources disagree
function side(t, at, x, v) { const u = pop(t, at); if (u <= 0) return; const a = Math.min(1, u); const col = v.red ? C.red : C.text
  const pw = mw(v.source ?? '', 36, 700) + 56; rrect(x - pw / 2, 330, pw, 62, 31, { stroke: v.red ? C.red : 'rgba(237,241,244,0.85)', lw: 3, fill: 'rgba(8,10,12,0.55)', a }); txt(v.source ?? '', x, 373, { s: 36, w: 700, al: 'center', a, c: v.red ? '#FF6B6E' : C.text })
  const val = typeof v.value === 'number' ? L.num(Math.round(v.value * ss(seg(t, at, at + 0.7)))) : String(v.value); num(val, x, 640, { s: 230, w: 800, al: 'center', c: col, a, sh: 20 })
  if (v.sub) txt(v.sub, x, 712, { s: 34, w: 500, al: 'center', c: '#D0D7DD', a, sh: 10 }) }
export async function versions(t, s) { const o = s.opt; await groundOf(t, s); g.save(); push(t, s)
  if (o.title) drop(o.title, W / 2, 230, t, beat(s, 0), { s: 66, al: 'center' })
  // right and left are where the two figures stand; the one on the start side lands first (right in a right-to-left film)
  if (FLIP) { side(t, beat(s, 1), W * 0.32, o.left ?? {}); side(t, beat(s, 2), W * 0.68, o.right ?? {}) } else { side(t, beat(s, 1), W * 0.68, o.right ?? {}); side(t, beat(s, 2), W * 0.32, o.left ?? {}) }
  if (o.verdict) drop(o.verdict, W / 2, 840, t, beat(s, 3), { s: 48, al: 'center', c: C.amb }); g.restore() }
// ---------------------------------------------------------------- orgchart: the red-X chart on a cream card
export async function orgchart(t, s) { const o = s.opt, ppl = o.people ?? []; await groundOf(t, s, { b: 0.5 }); g.save(); push(t, s, 0.03)
  const cx0 = 220, cy0 = 120, cw = W - 440, ch = 800, a0 = eo(seg(t, s.start - 0.4, s.start)); g.translate(0, (1 - a0) * 40)
  rrect(cx0, cy0, cw, ch, 6, { fill: C.paper, sh: 30 }); frameRect(cx0, cy0, cw, ch, C.paperLine, 1)
  if (o.title) txt(o.title, FLIP ? cx0 + 50 : cx0 + cw - 50, cy0 + 84, { s: 56, w: 800, c: C.ink, al: AS }); hair(cx0 + 50, cy0 + 112, cx0 + cw - 50, cy0 + 112, C.paperLine, 1)
  const rows = [...new Set(ppl.map((p) => p.row ?? 0))].sort((a, b) => a - b); const pos = ppl.map((p) => { const r = rows.indexOf(p.row ?? 0), inRow = ppl.filter((q) => (q.row ?? 0) === (p.row ?? 0)); const j = inRow.indexOf(p)
    return [FLIP ? cx0 + (cw / (inRow.length + 1)) * (j + 1) : cx0 + cw - (cw / (inRow.length + 1)) * (j + 1), cy0 + 270 + r * (rows.length > 2 ? 210 : 300)] })
  for (const [i, j] of o.links ?? []) { if (!pos[i] || !pos[j]) continue; const u = eo(seg(t, s.start + 0.2, s.start + 0.8)); const [x0, y0] = pos[i], [x1, y1] = pos[j]; const my = (y0 + y1) / 2
    poly([[x0, y0 + 80], [x0, my], [lerp(x0, x1, u), my], ...(u >= 1 ? [[x1, my], [x1, y1 - 80]] : [])], { stroke: '#8E887B', lw: 2 }) }
  const xs = o.xs ?? []
  for (let i = 0; i < ppl.length; i++) { const p = ppl[i], [x, y] = pos[i], u = pop(t, s.start - 0.3 + i * 0.08); if (u <= 0) continue; const r = 76 * Math.min(1.05, u), xi = xs.indexOf(i), xt = xi >= 0 ? beat(s, xi) : 1e9, hit = t >= xt
    circ(x, y, r + 4, { fill: '#CFC8B8' }); const img = p.photo ? await srcAt(p.photo, 0) : null
    if (img) { g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip(); g.filter = hit ? 'grayscale(1) brightness(0.8)' : 'grayscale(0.4)'; cover(img, x - r, y - r, 2 * r, 2 * r); g.filter = 'none'; g.restore() }
    else { circ(x, y, r, { fill: hit ? '#B9B2A2' : '#DCD5C6' }); txt(L.initial(p.name), x, y + 26, { s: 76, w: 800, al: 'center', c: hit ? '#8E887B' : '#5E5A52' }) }
    txt(p.name, x, y + r + 54, { s: 40, w: 800, al: 'center', c: hit ? '#8E887B' : C.ink }); if (p.role) txt(p.role, x, y + r + 92, { s: 28, w: 500, al: 'center', c: C.inkDim })
    if (xi >= 0) redX(x, y, r * 0.95, t, xt, { lw: 13 }) }
  g.restore() }
