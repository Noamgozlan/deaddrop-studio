// Document devices (short accents, never two in a row) and the title card. citation (the "according to" card), document (a file with
// redactions and a stamp), quote (a statement screen), title (a question, a chapter or the fiction notice over a picture).
import { W, H, C, g, L, FLIP, fx, fal, fside, AS, fdate, clamp, lerp, seg, ss, eo, back, inn, prog, beat, srcAt, fitRate, txt, mw, num, wrap, fill, withA, hair, frameRect, poly, rrect, clipR,
  cover, ground, groundOf, sideShade, vignette, drop, hl, stamp, jolt, tag, typed } from '../engine.js'
const NB = ' '   // keeps a highlighted phrase on one line when wrapping
const enter = (t, at) => eo(seg(t, at, at + 0.28))
// ---------------------------------------------------------------- citation: outlet, date, the exact sentence, one highlight
export async function citation(t, s) { const o = s.opt; await groundOf(t, s); const a = enter(t, beat(s, 0)); if (a <= 0) return
  const wd = 1320, pad = 52, sz = 50, lh = 74; const ph = o.hl ? String(o.hl).replace(/ /g, NB) : null; const body = ph ? String(o.text).replace(o.hl, ph) : String(o.text ?? '')
  const LN = wrap(body, wd - pad * 2, sz, 700); const hh = pad * 2 + 76 + LN.length * lh; const X = (W - wd) / 2, Y = (H - hh) / 2 - 20 + (1 - a) * 30
  withA(a, () => { rrect(X, Y, wd, hh, 4, { fill: C.paper, sh: 26 }); frameRect(X, Y, wd, hh, C.paperLine, 1)
    txt(o.outlet ?? '', FLIP ? X + pad : X + wd - pad, Y + pad + 30, { s: 34, w: 800, c: C.ink, al: AS }); num(fdate(o.date) ?? '', FLIP ? X + wd - pad : X + pad, Y + pad + 28, { s: 26, w: 500, c: C.inkDim, al: FLIP ? 'right' : undefined }); hair(X + pad, Y + pad + 54, X + wd - pad, Y + pad + 54, C.paperLine, 1)
    LN.forEach((l, i) => { const y = Y + pad + 76 + (i + 1) * lh - 18, xr = X + wd - pad, xl = X + pad
      if (ph && l.includes(ph)) { const pre = l.slice(0, l.indexOf(ph)).trimEnd(); const pw = mw(ph, sz, 700), pr = pre ? mw(pre + ' ', sz, 700) : 0
        if (FLIP) hl(t, beat(s, 1), xl + pr - 8, y - sz * 0.86, pw + 16, sz * 1.12, { rtl: false }); else hl(t, beat(s, 1), xr - pr - pw - 8, y - sz * 0.86, pw + 16, sz * 1.12, { rtl: true }) }
      txt(l, FLIP ? xl : xr, y, { s: sz, w: 700, c: C.ink, al: AS }) }) })
  if (o.tag) tag(o.tag, FLIP ? X : X + wd, Y - 18, { a }) }
// ---------------------------------------------------------------- document: classification, typed rows, redactions, a stamp
export async function document(t, s) { const o = s.opt, rows = o.rows ?? [], red = o.redact ?? [], b0 = beat(s, 0); await groundOf(t, s); const a = enter(t, b0); if (a <= 0) return
  const sb = o.stamp ? beat(s, 1 + red.length) : null; const [jx, jy] = sb != null ? jolt(t, sb + 0.16, 9) : [0, 0]
  const wd = 1060, hh = 220 + rows.length * 82 + 90, X = (W - wd) / 2 + jx, Y = (H - hh) / 2 - 14 + jy + (1 - a) * 30
  g.save(); g.translate(W / 2, H / 2); g.rotate(FLIP ? 0.018 : -0.018); g.translate(-W / 2, -H / 2)
  withA(a, () => { rrect(X, Y, wd, hh, 3, { fill: C.paper, sh: 30 }); frameRect(X, Y, wd, hh, C.paperLine, 1)
    if (o.header) { txt(o.header, X + wd / 2, Y + 70, { s: 38, w: 800, c: C.red, al: 'center', ls: 6 }); hair(X + 60, Y + 92, X + wd - 60, Y + 92, C.red, 2) }
    if (o.title) txt(o.title, FLIP ? X + 70 : X + wd - 70, Y + 170, { s: 56, w: 800, c: C.ink, al: AS })
    rows.forEach((r, i) => { const y = Y + 250 + i * 82, at = b0 + 0.25 + i * 0.18; const vis = typed(r, t, at, 9); txt(vis, FLIP ? X + 70 : X + wd - 70, y, { s: 44, w: 700, c: C.ink, al: AS })
      hair(X + 70, y + 22, X + wd - 70, y + 22, '#D6D0C3', 1)
      const k = red.indexOf(i); if (k >= 0) { const rb = beat(s, 1 + k), u = eo(seg(t, rb, rb + 0.35)); const rw = mw(r, 44, 700) + 24; if (u > 0) fill(FLIP ? X + 58 : X + wd - 58 - rw * u, y - 42, rw * u, 54, '#111') } }) })
  g.restore()
  if (o.stamp && sb != null) stamp(o.stamp, FLIP ? X + wd - 300 : X + 300, Y + hh - 120, t, sb, { s: 76 }) }
// ---------------------------------------------------------------- quote: a statement screen with a red bar
export async function quote(t, s) { const o = s.opt, LN = o.lines ?? []; await groundOf(t, s); const a = enter(t, beat(s, 0)); if (a <= 0) return
  const sz = 72, wd = Math.max(...LN.map((l) => mw(l, sz, 800)), mw(o.lead ?? '', 34, 500)) + 160, hh = 120 + LN.length * 96, X = FLIP ? 190 : W - 190 - wd, Y = (H - hh) / 2 - 30 + (1 - a) * 24
  const xs = FLIP ? X + 60 : X + wd - 60   // the start edge of the text; the red bar is on the start side
  withA(a, () => { fill(X, Y, wd, hh, 'rgba(16,20,26,0.9)'); frameRect(X, Y, wd, hh, '#2b353f', 1); fill(FLIP ? X : X + wd - 8, Y, 8, hh, C.red) })
  if (o.lead) txt(o.lead, xs, Y - 26, { s: 34, w: 500, c: '#D0D7DD', a, sh: 10, al: AS })
  LN.forEach((l, i) => drop(l, xs, Y + 110 + i * 96, t, i === 0 ? beat(s, 0) : beat(s, 1), { s: sz, c: i === LN.length - 1 && LN.length > 1 ? C.amb : C.text, sh: 0, al: AS }))
  if (o.who) txt(o.who, xs, Y + hh + 56, { s: 32, w: 500, c: C.dim, a: inn(t, beat(s, 1), 0.3), sh: 8, al: AS }) }
// ---------------------------------------------------------------- title: a question or a chapter over a picture; the fiction notice
export async function title(t, s) { const o = s.opt, LN = o.lines ?? [], p = prog(t, s)
  if (o.kind === 'notice') { await groundOf(t, s, { b: 0.7 }); const a = enter(t, beat(s, 0))
    txt(LN[0] ?? '', W / 2, 470, { s: 64, w: 800, al: 'center', a, sh: 18 }); (LN.slice(1)).forEach((l, i) => txt(l, W / 2, 560 + i * 60, { s: 40, w: 500, al: 'center', c: '#D8DEE3', a: a * inn(t, beat(s, 1), 0.3), sh: 12 }))
    fill(W / 2 - 60, 380, 120, 4, C.amb, a); return }
  const id = o.bg ?? s.gnd; const img = id ? await srcAt(id, t - s.start, { rate: fitRate(id, s.end - s.start) }) : null
  if (o.bg && img) { cover(img, 0, 0, W, H, 1.02 + 0.05 * ss(p)); fill(0, 0, W, H, '#05080b', 0.2) } else ground(t, img)
  sideShade(fside('right'), 1250, 0.85)
  const sz = o.s ?? (o.kind === 'chapter' ? 104 : 96), y0 = 470 - (LN.length - 1) * sz * 0.6
  LN.forEach((l, i) => drop(l, fx(W - 130), y0 + i * sz * 1.2, t, beat(s, Math.min(i, 1)), { s: sz, c: i === LN.length - 1 && LN.length > 1 ? C.amb : C.text, sh: 24, al: AS }))
  if (o.sub) txt(o.sub, fx(W - 130), y0 + LN.length * sz * 1.2 + 10, { s: 38, w: 500, c: '#D8DEE3', a: inn(t, beat(s, 1) + 0.2, 0.3), sh: 12, al: AS }) }
