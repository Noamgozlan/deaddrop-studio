// Picture devices: a moving picture fills the frame. feed (the operator's screen), evidence (a source in its frame),
// map (drawn vectors, sharp at any zoom), wall (a screen wall). Every one is a pure function of t.
import { W, H, C, g, L, FLIP, fx, fal, fside, AS, fdate, clamp, lerp, seg, ss, eo, eio, inn, prog, hash, beat, srcAt, fitRate, clipInfo, txt, mw, num, numW, fill, withA, hair, frameRect, poly, circ, rrect, clipR,
  cover, blurFill, sideShade, bottomShade, vignette, plate, tag, nameLabel, drop, tbox } from '../engine.js'
// two lines of headline type at the start edge (xr in right-to-left terms; Heebo 800; the second line amber), landing on beat `at`
export function head(lines, t, at, xr = W - 110, y = 230, o = {}) { if (!lines?.length) return; const sz = o.s ?? 76
  lines.forEach((l, i) => drop(l, fx(xr), y + i * (sz * 1.18), t, at + i * 0.18, { s: sz, c: i === lines.length - 1 && lines.length > 1 ? C.amb : C.text, al: fal('right'), sh: 22 })) }
// a running clock from "hh:mm:ss" (or "hh:mm"): the same number of parts, advancing in real seconds
export function runClock(c, u) { const p = String(c).split(':').map(Number); const sec = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 3600 + p[1] * 60; const tot = Math.floor(sec + Math.max(0, u)); const p2 = (n) => String(n).padStart(2, '0')
  return p.length === 3 ? `${p2(Math.floor(tot / 3600) % 24)}:${p2(Math.floor(tot / 60) % 60)}:${p2(tot % 60)}` : `${p2(Math.floor(tot / 3600) % 24)}:${p2(Math.floor(tot / 60) % 60)}` }
// ---------------------------------------------------------------- feed: the operator's screen over a clip
function hud(t, s, o, top) { const m = 44, LB = 46, y0 = top ? 64 : 0
  g.save(); g.strokeStyle = 'rgba(233,238,242,0.78)'; g.lineWidth = 2; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4; g.beginPath()
  for (const [px, py, dx, dy] of [[m, y0 + m, 1, 1], [W - m, y0 + m, -1, 1], [m, H - 42 - m, 1, -1], [W - m, H - 42 - m, -1, -1]]) { g.moveTo(px + dx * LB, py); g.lineTo(px, py); g.lineTo(px, py + dy * LB) } g.stroke(); g.restore()
  const yy = y0 + 104
  if (FLIP) { if (o.cam) { const nw = txt(o.cam, W - 76, yy, { s: 32, w: 700, al: 'right', sh: 8 }); if (o.state) { const sw = mw(o.state, 26, 500) + 28, x0 = W - 76 - nw - 20 - sw
      rrect(x0, yy - 28, sw, 38, 4, { fill: 'rgba(7,9,11,0.55)', stroke: C.amb, lw: 1.5 }); txt(o.state, x0 + 14, yy, { s: 26, w: 500, c: C.amb, al: 'left' }) } }
    const live = o.link ?? L.t.link, on = !L.t.linkDown.test(live); circ(82, yy - 10, 8, { fill: on ? C.amb : C.red, a: on ? (Math.floor(t * 2) % 2 ? 1 : 0.35) : 1 }); txt(live, 102, yy, { s: 30, w: 500, al: 'left', sh: 8 })
    if (o.delay !== false) { const dw = txt(L.t.delay, 76, yy + 46, { s: 26, w: 500, c: C.dim, al: 'left', sh: 8 }); num(o.delay ?? '1.6 s', 76 + dw + 18, yy + 46, { s: 28, w: 700, sh: 6 }) } }
  else { if (o.cam) { const nw = txt(o.cam, 76, yy, { s: 32, w: 700, al: 'left', dir: 'rtl', sh: 8 }); if (o.state) { const sw = mw(o.state, 26, 500) + 28, x0 = 76 + nw + 20
    rrect(x0, yy - 28, sw, 38, 4, { fill: 'rgba(7,9,11,0.55)', stroke: C.amb, lw: 1.5 }); txt(o.state, x0 + sw - 14, yy, { s: 26, w: 500, c: C.amb, al: 'right' }) } }
  const live = o.link ?? L.t.link, on = !L.t.linkDown.test(live); circ(W - 82, yy - 10, 8, { fill: on ? C.amb : C.red, a: on ? (Math.floor(t * 2) % 2 ? 1 : 0.35) : 1 }); txt(live, W - 102, yy, { s: 30, w: 500, sh: 8 })
  if (o.delay !== false) { txt(L.t.delay, W - 76, yy + 46, { s: 26, w: 500, c: C.dim, sh: 8 }); num(o.delay ?? '1.6 s', W - 170, yy + 46, { s: 28, w: 700, al: 'right', sh: 6 }) } }
  if (o.clock) num(runClock(o.clock, t - s.start), W / 2, yy, { s: 34, w: 700, al: 'center', c: C.amb, sh: 8 }) }
export async function feed(t, s) { const o = s.opt, u = t - s.start, p = prog(t, s); const img = await srcAt(o.src, u, { in: o.in, rate: o.rate ?? fitRate(o.src, s.end - s.start, o.in ?? 0) })
  if (img) cover(img, 0, 0, W, H, lerp(o.z0 ?? 1.0, o.z1 ?? 1.04, ss(p))); else fill(0, 0, W, H, C.bg)
  if (o.head) sideShade(fside('right'), 1100, 0.6)
  hud(t, s, o, s.rail?.top)
  ;(o.boxes ?? []).forEach((b, i) => { const at = beat(s, i); const a = inn(t, at - 0.6, 0.3); tbox([b.x * W, b.y * H, (b.x + b.w) * W, (b.y + b.h) * H], t, { lock: at, label: b.label, a }) })
  if (o.head) head(o.head, t, beat(s, (o.boxes ?? []).length), W - 110, s.rail?.top ? 330 : 280) }
// ---------------------------------------------------------------- evidence: a source in its frame over a blurred copy of itself
export async function evidence(t, s) { const o = s.opt, u = (t - s.start) * (o.rate ?? fitRate(o.src, s.end - s.start, o.in ?? 0)), p = prog(t, s); const img = await srcAt(o.src, u, { in: o.in }); const ci = clipInfo(o.src) ?? {}
  if (!img) { fill(0, 0, W, H, C.bg); return } blurFill(img, 0.55, 1.12 + 0.02 * p)
  const wf = clamp(o.w ?? 0.78, 0.4, 1); const full = wf >= 0.999; const bw = Math.round(W * wf), bh = Math.round(bw * 9 / 16)
  const r = plate(o.src, img, full ? [0, 0, W, H] : [(W - bw) / 2, (H - bh) / 2 - 12, bw, bh], p, { z0: o.z0 ?? 1, z1: o.z1 ?? 1.04, border: !full })
  const src = o.source ?? ci.source, date = fdate(o.date ?? ci.date); if (r && (src || date)) tag([src, date].filter(Boolean).join(' · '), FLIP ? r.X + 6 : r.X + r.w - 6, r.Y + r.h - 18, { a: inn(t, s.start, 0.3) })
  // side: where the label sits, "right" | "left" (default: the start side, right in a right-to-left film); the maths is right-to-left, mirrored when FLIP
  let k = 1; if (o.name) { const side = o.side ?? (FLIP ? 'left' : 'right'), right = (FLIP ? fside(side) : side) === 'right'; const xr = right ? Math.min(W - 80, (r?.X ?? 0) + (r?.w ?? W) + 40) : Math.max(560, (r?.X ?? 0) + 520)
    bottomShade(420, 0.55); nameLabel(t, beat(s, k), o.name, o.role, fx(xr), (r ? r.Y + r.h * 0.72 : 760)); k++ }
  if (o.head) { sideShade(fside('right'), 1000, 0.55); head(o.head, t, beat(s, k), W - 110, s.rail?.top ? 260 : 210, { s: 68 }) } }
// ---------------------------------------------------------------- map: drawn vectors (km), a smooth camera, pins, routes, an area
// map JSON: { land: [[[x, y], ...]], lakes?, borders?: [[[x, y], ...]], roads?, places: { id: { at: [x, y], name } }, labels?: [{ at, text }] }  (km, y north)
// or GeoJSON (lon/lat, projected equirectangular around its centre): Polygon/MultiPolygon -> land, LineString -> borders, Point (properties.name, id) -> places
const GEO = new Map()
function fromGeoJSON(J) { const pts = []; const walk = (c) => (typeof c[0] === 'number' ? pts.push(c) : c.forEach(walk)); J.features.forEach((f) => walk(f.geometry.coordinates))
  const lon0 = pts.reduce((a, p) => a + p[0], 0) / pts.length, lat0 = pts.reduce((a, p) => a + p[1], 0) / pts.length, kx = 111.32 * Math.cos(lat0 * Math.PI / 180), ky = 110.57
  const P = ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * ky]; const out = { land: [], borders: [], places: {}, labels: [] }
  for (const f of J.features) { const gm = f.geometry, pr = f.properties ?? {}
    if (gm.type === 'Polygon') out.land.push(gm.coordinates[0].map(P)); else if (gm.type === 'MultiPolygon') gm.coordinates.forEach((pl) => out.land.push(pl[0].map(P)))
    else if (gm.type === 'LineString') out.borders.push(gm.coordinates.map(P)); else if (gm.type === 'MultiLineString') gm.coordinates.forEach((l) => out.borders.push(l.map(P)))
    else if (gm.type === 'Point') out.places[pr.id ?? pr.name] = { at: P(gm.coordinates), name: pr.name } } return out }
const loadGeo = (f) => { if (!GEO.has(f)) GEO.set(f, fetch(f).then((r) => r.json()).then((J) => (J.type === 'FeatureCollection' ? fromGeoJSON(J) : J)).catch(() => ({ land: [], places: {} }))); return GEO.get(f) }
const niceStep = (km) => { const r = km / 6, p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 5, 10].map((k) => k * p).find((v) => v >= r) }
export async function map(t, s) { const o = s.opt, p = prog(t, s); const G = await loadGeo(o.geo ?? 'map.json'); const PL = G.places ?? {}
  const A = o.from ?? { c: [0, 0], km: 400 }, B = o.to ?? A, e = eio(p); const cx = lerp(A.c[0], B.c[0], e), cy = lerp(A.c[1], B.c[1], e), km = Math.exp(lerp(Math.log(A.km), Math.log(B.km), e)), sc = W / km
  const X = (q) => W / 2 + (q[0] - cx) * sc, Y = (q) => H / 2 - (q[1] - cy) * sc, at = (q) => (typeof q === 'string' ? PL[q]?.at : q) ?? [0, 0], S = (q) => [X(at(q)), Y(at(q))]
  // sea, graticule, land, coast, borders: drawn at the current zoom, so nothing is ever enlarged
  const sg = g.createRadialGradient(W * 0.55, H * 0.45, 100, W / 2, H / 2, W * 0.75); sg.addColorStop(0, '#24384A'); sg.addColorStop(1, C.sea); g.fillStyle = sg; g.fillRect(0, 0, W, H)
  const st = niceStep(km); g.save(); g.strokeStyle = 'rgba(200,220,235,0.07)'; g.lineWidth = 1; g.beginPath()
  for (let gx = Math.floor((cx - km) / st) * st; gx < cx + km; gx += st) { const x = Math.round(X([gx, 0])) + 0.5; g.moveTo(x, 0); g.lineTo(x, H) }
  for (let gy = Math.floor((cy - km) / st) * st; gy < cy + km; gy += st) { const y = Math.round(Y([0, gy])) + 0.5; g.moveTo(0, y); g.lineTo(W, y) } g.stroke(); g.restore()
  const path = (ring) => { g.beginPath(); ring.forEach((q, i) => (i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q)))); g.closePath() }
  for (const ring of G.land ?? []) { path(ring); g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 24; g.fillStyle = C.land; g.fill(); g.restore()
    path(ring); g.save(); g.strokeStyle = 'rgba(190,215,230,0.10)'; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = C.coast; g.lineWidth = 2; g.stroke(); g.restore() }
  for (const ring of G.lakes ?? []) { path(ring); g.fillStyle = C.sea; g.fill(); g.strokeStyle = C.coast; g.lineWidth = 1.5; g.stroke() }
  for (const l of G.roads ?? []) poly(l.map((q) => [X(q), Y(q)]), { stroke: 'rgba(225,230,235,0.22)', lw: 2 })
  for (const l of G.borders ?? []) poly(l.map((q) => [X(q), Y(q)]), { stroke: 'rgba(225,232,238,0.5)', lw: 2, dash: [10, 8] })
  g.__geo = true   // geography labels may leave the frame as the camera moves (tests/audit.mjs)
  for (const lb of G.labels ?? []) txt(lb.text, X(lb.at), Y(lb.at), { s: lb.s ?? 30, w: 500, c: 'rgba(170,196,212,0.78)', al: 'center', ls: 2 })
  // elements: pins, then routes, then the area, landing on beats in that order
  let k = 0; const pins = o.pins ?? [], routes = o.routes ?? []
  for (const pn of pins) { const b = beat(s, k++), u = seg(t, b, b + 0.3); if (u <= 0) continue; const [x, y] = S(pn.place ?? pn.at)
    circ(x, y, 9, { fill: C.text, a: u, glow: 10 }); const rg = seg(t, b, b + 0.7); if (rg < 1) circ(x, y, 9 + 34 * rg, { stroke: C.text, lw: 2, a: 1 - rg })
    // pin labels follow the geography (right of the pin, or left with "left"), in either reading direction
    const label = pn.label ?? PL[pn.place]?.name; if (label) { if (FLIP) txt(label, pn.left ? x - 24 - mw(label, pn.s ?? 44, 800) : x + 24, y + 15, { s: pn.s ?? 44, w: 800, a: u, al: 'left', sh: 16 })
      else txt(label, pn.left ? x - 24 : x + 24 + mw(label, pn.s ?? 44, 800), y + 15, { s: pn.s ?? 44, w: 800, a: u, al: 'right', sh: 16 }) } }
  for (const rt of routes) { const b = beat(s, k++), u = eo(seg(t, b, b + 1.0)); if (u <= 0) continue; const [x0, y0] = S(rt.from), [x1, y1] = S(rt.to); const bend = rt.bend ?? 0.18
    const mx = (x0 + x1) / 2 - (y1 - y0) * bend, my = (y0 + y1) / 2 + (x1 - x0) * bend; const Q = (v) => [(1 - v) ** 2 * x0 + 2 * (1 - v) * v * mx + v * v * x1, (1 - v) ** 2 * y0 + 2 * (1 - v) * v * my + v * v * y1]
    const pts = []; for (let i = 0; i <= 64 * u; i++) pts.push(Q(i / 64)); pts.push(Q(u)); poly(pts, { stroke: C.amb, lw: 4, glow: 14, dash: rt.dash ? [14, 10] : null })
    if (u >= 1) { const v = ((t - b - 1.0) * 0.45) % 1; const [dx, dy] = Q(v); circ(dx, dy, 8, { fill: C.amb, glow: 16 }) } else { const [ex, ey] = Q(u); circ(ex, ey, 7, { fill: C.amb, glow: 12 }) }
    if (rt.label) { const [lx, ly] = Q(0.5); txt(rt.label, lx, ly - 22, { s: 34, w: 700, c: C.amb, al: 'center', sh: 12, a: seg(t, b + 0.5, b + 0.8) }) } }
  if (o.area) { const b = beat(s, k++), u = eo(seg(t, b, b + 0.6)); if (u > 0) { const [x, y] = S(o.area.place ?? o.area.at); const r = (o.area.km ?? 5) * sc * u
    circ(x, y, r, { stroke: C.amb, lw: 3, dash: [12, 8], a: u }); circ(x, y, r, { fill: 'rgba(255,176,32,0.08)', a: u }); if (o.area.label) txt(o.area.label, x, y - r - 18, { s: 34, w: 700, c: C.amb, al: 'center', sh: 12, a: u }) } }
  g.__geo = false; vignette(0.28)
  if (o.title) txt(o.title, fx(W - 110), s.rail?.top ? 190 : 150, { s: 66, w: 800, sh: 22, a: inn(t, s.start - 0.4, 0.4), al: AS })
  // scale bar and credit, above the rail at the end side (bottom left; bottom right when FLIP), box-free
  const bar = niceStep(km); const bl = bar * sc, yb = H - 200
  if (FLIP) { const xr = W - 80; hair(xr - bl, yb, xr, yb, C.text, 3); hair(xr, yb - 8, xr, yb + 8, C.text, 2); hair(xr - bl, yb - 8, xr - bl, yb + 8, C.text, 2)
    txt(`${bar} ${L.t.km}`, xr - bl - 16, yb + 10, { s: 26, w: 500, al: 'right', sh: 8 }); txt(o.credit ?? L.t.mapCredit, xr, yb + 48, { s: 22, w: 500, c: C.dim, al: 'right', sh: 6 }); return }
  hair(80, yb, 80 + bl, yb, C.text, 3); hair(80, yb - 8, 80, yb + 8, C.text, 2); hair(80 + bl, yb - 8, 80 + bl, yb + 8, C.text, 2)
  txt(`${bar} ${L.t.km}`, 80 + bl + 16, yb + 10, { s: 26, w: 500, al: 'left', dir: 'rtl', sh: 8 })
  txt(o.credit ?? L.t.mapCredit, 80, yb + 48, { s: 22, w: 500, c: C.dim, al: 'left', dir: 'rtl', sh: 6 }) }
// ---------------------------------------------------------------- wall: a grid of screens, one lights up
export async function wall(t, s) { const o = s.opt, u = t - s.start, ids = o.srcs ?? [], cols = o.cols ?? 3, rows = Math.ceil(ids.length / cols)
  fill(0, 0, W, H, '#0B0E11'); const top = s.rail?.top ? 140 : 110, gap = 14, bw = Math.min((W - 80 - gap * (cols - 1)) / cols, ((H - 42 - top - 40 - gap * (rows - 1)) / rows) * 16 / 9), bh = bw * 9 / 16
  const x0 = (W - (bw * cols + gap * (cols - 1))) / 2, hot = o.hot, hb = hot != null ? beat(s, 1) : 1e9, hu = seg(t, hb, hb + 0.3)
  for (let i = 0; i < ids.length; i++) { const c = FLIP ? i % cols : cols - 1 - (i % cols), r = Math.floor(i / cols); const x = Math.round(x0 + c * (bw + gap)), y = Math.round(top + r * (bh + gap))   // numbered in reading order
    const img = await srcAt(ids[i], u, { rate: fitRate(ids[i], s.end - s.start) }); clipR(x, y, bw, bh, () => { if (img) cover(img, x, y, bw, bh, 1.0 + 0.02 * Math.sin(t * 0.4 + i)); else fill(x, y, bw, bh, '#151b21')
      if (i !== hot) fill(x, y, bw, bh, '#000', 0.45 * hu) })
    frameRect(x - 1, y - 1, bw + 2, bh + 2, i === hot && hu > 0 ? C.amb : '#3a4651', i === hot && hu > 0 ? 3 : 1); num(String(i + 1).padStart(2, '0'), FLIP ? x + bw - 14 : x + 14, y + 34, { s: 24, w: 700, c: C.dim, sh: 6, al: FLIP ? 'right' : undefined })
    if (i === hot && o.label) txt(o.label, FLIP ? x + 18 : x + bw - 18, y + bh - 22, { s: 40, w: 800, a: hu, sh: 14, al: AS }) }
  if (o.clock) num(runClock(o.clock, u), W / 2, top - 30, { s: 46, w: 700, c: C.amb, al: 'center', sh: 8 }) }
