// Film builder: script.txt + voice/voice.json (word timings) + shots.json -> data.json, and copies the page (index.html + kit/).
//   node tools/build.mjs <film> [--draft] [--nocopy]
//   --shots f.json --data d.json   another shot list (the device gallery: --shots gallery.json --data gallery_data.json --noscript)
//   --draft   no voice yet: words timed at the film language's narration pace (kit/lang.mjs) so the shot list can be built and checked before voicing.
// The language: shots.json "lang" ("en", "he", ...), else "he" when the script has Hebrew letters, else "en".
// Every shot is cued to the START of a sentence: "at" may quote any words of the sentence; the cue snaps to its first word.
// "@hole" / "@hole+1.5" cue a [real]/[gap] hole; a number cues an absolute time (films with no narration).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, cpSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEV, TRANS, MOODS, MOOD_DEFAULT } from '../kit/registry.mjs'
import { langOf, langKey, detectLang, paceWords, LANGS } from '../kit/lang.mjs'
import { norm, findPhrase, wordLen, endsSentence, endsClause } from './match.mjs'
const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const F = resolve(process.argv[2] ?? '.'); const ARG = process.argv.slice(3); const DRAFT = ARG.includes('--draft')
const J = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ERR = [], WARN = []
const opt = (k, d) => { const i = ARG.indexOf(k); return i >= 0 ? ARG[i + 1] : d }
const S = J(resolve(F, opt('--shots', 'shots.json')))
// ---------------------------------------------------------------- footage
const CL = {}; const FD = join(F, 'footage')
if (existsSync(FD)) for (const d of readdirSync(FD, { withFileTypes: true })) if (d.isDirectory() && existsSync(join(FD, d.name, 'clip.json'))) { const c = J(join(FD, d.name, 'clip.json'))
  CL[d.name] = { n: c.n, fps: c.fps, w: c.w, h: c.h, audio_dur: c.audio_dur ?? null, kind: c.kind ?? 'real', source: c.source ?? null, date: c.date ?? null } }
const srcExists = (id) => CL[id] || existsSync(join(FD, /\.(jpe?g|png|webp)$/i.test(id) ? id : id + '.jpg'))
// ---------------------------------------------------------------- script -> items
const items = []; let SCRIPT = ''
if (!ARG.includes('--noscript') && existsSync(join(F, 'script.txt'))) { let buf = []; const flush = () => { if (buf.length) items.push({ type: 'seg', text: buf.join(' ') }); buf = [] }
  SCRIPT = readFileSync(join(F, 'script.txt'), 'utf8')
  for (const raw of SCRIPT.split(/\r?\n/)) { const l = raw.trim(); if (!l || l.startsWith('#')) continue
    let m; if ((m = /^\[real\s+(\S+)\s*\]$/i.exec(l))) { flush(); items.push({ type: 'real', id: m[1] }); continue }
    if ((m = /^\[gap\s+(\S+)\s+([\d.]+)\s*\]$/i.exec(l))) { flush(); items.push({ type: 'gap', id: m[1], dur: +m[2] }); continue }
    if (l.startsWith('[')) { ERR.push('script: unknown hole line ' + l); continue } buf.push(l) } flush() }
const segs = items.filter((x) => x.type === 'seg')
const LANG = detectLang(S, segs.map((x) => x.text).join(' ')), L = langOf(LANG)
if (!LANGS[langKey(LANG)]) WARN.push(`lang "${LANG}" has no entry in kit/lang.mjs: English words and a left-to-right layout are used`)
let V = null; if (!DRAFT && segs.length) { if (!existsSync(join(F, 'voice/voice.json'))) { console.error('no voice/voice.json: run tools/voice.mjs first, or build with --draft'); process.exit(2) } V = J(join(F, 'voice/voice.json')) }
const draftWords = (text) => paceWords(text.split(/\s+/).filter(Boolean), L, wordLen, endsSentence, endsClause)
// ---------------------------------------------------------------- timeline
let t = 0; const VOICE = [], WD = [], HOLES = [], REALS = []; let k = 0
for (const it of items) {
  if (it.type === 'real') { const c = CL[it.id]; if (!c) { ERR.push(`[real ${it.id}]: no footage/${it.id}/clip.json`); continue } const dur = c.audio_dur || c.n / c.fps
    HOLES.push({ id: it.id, kind: 'real', at: +t.toFixed(3), dur }); if (c.audio_dur) REALS.push({ id: it.id, file: `footage/${it.id}/audio.wav`, at: +t.toFixed(3), dur, gain_db: 0 }); t += dur + 0.15 }
  else if (it.type === 'gap') { HOLES.push({ id: it.id, kind: 'gap', at: +t.toFixed(3), dur: it.dur }); t += it.dur }
  else { let sg = DRAFT ? draftWords(it.text) : V.segs[k]; if (!sg) { ERR.push(`voice.json has no segment ${k}`); break }
    if (!DRAFT && norm(sg.text ?? '') !== norm(it.text)) WARN.push(`segment ${k} text differs from script.txt (re-voice?)`)
    VOICE.push({ file: DRAFT ? null : `voice/${sg.file}`, at: +t.toFixed(3), len: sg.dur }); for (const w of sg.words) WD.push([w.w, +(t + w.s).toFixed(3), +(t + w.e).toFixed(3), k]); t += sg.dur + 0.25; k++ } }
const NARR_END = t; const DUR = +((S.dur ?? (NARR_END + (S.tail ?? 3))).toFixed(2))
const MC = {}; const SST = WD.map((w, i) => i === 0 || WD[i - 1][3] !== w[3] || endsSentence(WD[i - 1][0]))
const SENT = []; WD.forEach((w, i) => { if (SST[i]) SENT.push({ i, s: w[1], text: '' }); SENT.at(-1).text += (SENT.at(-1).text ? ' ' : '') + w[0]; SENT.at(-1).e = w[2] })
const find = (ph, from) => findPhrase(WD.map((w) => w[0]), ph, from, MC)
// a time from a cue: a number (seconds), "@hole[+s]", or words of the narration (their first word)
const cueTime = (c, from = 0) => { if (c == null) return null; if (typeof c === 'number') return c
  if (String(c).startsWith('@')) { const [id, off] = String(c).slice(1).split('+'); const h = HOLES.find((x) => x.id === id); return h ? h.at + (+off || 0) : null }
  const i = find(c, from); return i < 0 ? null : WD[i][1] }
// ---------------------------------------------------------------- shots
const SH = []; let ptr = 0
for (const r of S.shots ?? []) { if (!DEV[r.dev]) { ERR.push(`${r.id}: unknown device "${r.dev}"`); continue }
  let start = null, wi = -1
  if (typeof r.at === 'number') start = r.at
  else if (typeof r.at === 'string' && r.at.startsWith('@')) { const [id, off] = r.at.slice(1).split('+'); const h = HOLES.find((x) => x.id === id); if (!h) { ERR.push(`${r.id}: no hole ${id}`); continue } start = h.at + (+off || 0) }
  else if (typeof r.at === 'string') { let i = find(r.at, ptr); if (i < 0) i = find(r.at, 0); if (i < 0) { ERR.push(`${r.id}: words not in the narration: "${r.at}"`); continue }
    let j = i; while (!SST[j]) j--; if (j !== i) WARN.push(`${r.id}: cue "${r.at}" is mid-sentence: snapped to the sentence start "${WD.slice(j, j + 4).map((w) => w[0]).join(' ')}..."`)
    wi = j; start = WD[j][1] - 0.08; ptr = j + 1 }
  else { ERR.push(`${r.id}: no "at"`); continue }
  start += r.o ?? 0
  SH.push({ id: r.id, dev: r.dev, kind: DEV[r.dev].kind, start: +Math.max(0, start).toFixed(3), wi, r }) }
SH.sort((a, b) => a.start - b.start); if (SH.length) SH[0].start = 0
SH.forEach((s, i) => { s.end = +(SH[i + 1]?.start ?? DUR).toFixed(3); if (i && s.start === SH[i - 1].start) ERR.push(`${SH[i - 1].id} and ${s.id} cue the same moment (one shot per sentence: use marks inside the shot)`) })
// the primary sources of a shot (the asset rule counts these; bg is a ground and is not counted)
const srcsOf = (dev, o) => (DEV[dev].src ?? []).flatMap((k) => (Array.isArray(o[k]) ? o[k] : o[k] ? [o[k]] : []))
let place = S.place ?? null, date = S.date ?? null, lastPic = null
const firstPic = () => { for (const s of SH) { const o = s.r.opt ?? {}; const p = srcsOf(s.dev, o)[0] ?? o.bg; if (p) return p } return null }
for (const s of SH) { const r = s.r, d = s.end - s.start; const mk = []
  let p2 = s.wi >= 0 ? s.wi : WD.findIndex((w) => w[1] >= s.start - 0.05)
  for (const m of r.marks ?? []) { if (typeof m === 'number' || m == null) { mk.push(m); continue } const q = find(m, Math.max(0, p2)); if (q < 0 || WD[q][1] > s.end + 0.05) { WARN.push(`${s.id}: mark not found inside the shot: "${m}"`); mk.push(null); continue } mk.push(+(WD[q][1] - s.start).toFixed(3)); p2 = q + 1 }
  const o = { ...(r.opt ?? {}) }; const pl = DEV[s.dev].plan(o, d, mk); const abs = (a) => a.filter((x) => x != null).map((x) => +(s.start + x).toFixed(3))
  s.plan = { land: abs(pl.land) }; s.beats = [...new Set(s.plan.land)].filter((x) => x > s.start + 0.01 && x < s.end).sort((a, b) => a - b)
  const tin = typeof r.in === 'string' ? { type: r.in, dur: TRANS[r.in] } : r.in ? { type: r.in.type, dur: r.in.dur ?? TRANS[r.in.type] } : { type: 'cut', dur: 0 }
  if (!(tin.type in TRANS)) ERR.push(`${s.id}: unknown transition "${tin.type}" (cut, whip, flash, dip)`)
  s.tin = tin; s.music = r.music ?? S.music?.[s.kind] ?? MOOD_DEFAULT[s.kind]; if (!MOODS.includes(s.music)) ERR.push(`${s.id}: unknown music "${s.music}" (${MOODS.join(', ')})`)
  s.hit = r.hit ?? (s.dev === 'title' && o.kind === 'question'); s.opt = o
  const srcs = srcsOf(s.dev, o); s.srcs = srcs
  for (const src of [...srcs, o.bg, ...(o.people ?? []).map((p) => p.photo)].filter(Boolean)) if (!srcExists(src)) ERR.push(`${s.id}: footage "${src}" not found`)
  if (s.dev === 'map' && !existsSync(join(F, o.geo ?? 'map.json'))) ERR.push(`${s.id}: map file "${o.geo ?? 'map.json'}" not found in the film dir`)
  // the ground of a text layout: its bg, else the last picture before it (else the first picture of the film)
  if (srcs.length && s.kind === 'picture') lastPic = srcs[0]; if (!o.bg && s.kind !== 'picture') s.gnd = lastPic ?? firstPic()
  // the rail: reconstruction mark (from the source's kind unless the shot says), source line, place and date (both carry forward; the tile flips on a change)
  const kinds = srcs.map((x) => CL[x]?.kind).filter(Boolean); const auto = kinds.includes('3d') ? L.t.recon : kinds.includes('generated') ? L.t.illus : null
  const mark = r.mark === false ? null : r.mark ?? auto; if (r.place !== undefined) place = r.place; const nd = r.date !== undefined ? r.date : date; const flip = nd !== date && nd != null; date = nd
  s.rail = { off: r.rail === false, mark, source: r.credit ?? null, src: r.src ?? null, place, date, dateAt: flip ? +(s.start + 0.15).toFixed(3) : -1, kinds } }
SH[0] && SH[0].tin.type !== 'cut' && (SH[0].tin = { type: 'cut', dur: 0 })
// ---------------------------------------------------------------- the spine (shots.json "spine": {label, items: [{name, named, active?, met?}]}; cues as above)
let SPINE = null
if (S.spine) { SPINE = { label: S.spine.label ?? L.t.spine, items: (S.spine.items ?? []).map((it) => { const o2 = { name: it.name }; for (const k2 of ['named', 'active', 'met']) { o2[k2] = cueTime(it[k2]); if (it[k2] != null && o2[k2] == null) ERR.push(`spine "${it.name}": ${k2} cue not found: "${it[k2]}"`) } return o2 }) } }
for (const s of SH) { s.rail.top = !!s.rail.src || !!(SPINE && SPINE.items.some((it) => it.named != null && it.named < s.end))
  if (s.dev === 'spine' && SPINE) { const ev = SPINE.items.flatMap((it) => [it.named, it.active, it.met]).filter((x) => x != null && x > s.start && x < s.end); s.plan.land = [...new Set([...s.plan.land, ...ev.map((x) => +x.toFixed(3))])].sort((a, b) => a - b); s.beats = s.plan.land.filter((x) => x > s.start + 0.01 && x < s.end) } }
const MUSIC = []; for (const s of SH) { if (MUSIC.length && MUSIC.at(-1).mood === s.music) MUSIC.at(-1).b = s.end; else MUSIC.push({ a: s.start, b: s.end, mood: s.music }) }
const REVEAL = SH.filter((s) => s.hit && s.start > 0.5).map((s) => s.start)
const TRANSW = SH.filter((s) => s.tin.type !== 'cut').map((s) => { const d = s.tin.dur; return { t: s.start, type: s.tin.type, a: +(s.start - d / 2).toFixed(3), b: +(s.start + d / 2).toFixed(3) } })
// ---------------------------------------------------------------- sound effects on visible causes, each trimmed to its scene; soft flashes the QA must not call glitches
const SFX = [], FLASH = []; const fx = (t2, k2, end, db) => { if (t2 >= 0 && t2 < DUR) SFX.push({ t: +t2.toFixed(3), k: k2, end: +Math.min(end, DUR).toFixed(3), ...(db ? { db } : {}) }) }
for (const s of SH) { const L = s.plan.land, e = s.end, o = s.opt, live = (x) => x > s.start + 0.05
  switch (s.dev) {
    case 'feed': L.slice(0, (o.boxes ?? []).length).filter(live).forEach((x) => fx(x, 'click', e)); fx(s.start + 0.05, 'beep', Math.min(e, s.start + 0.6), -4); break
    case 'evidence': L.slice(1).filter(live).forEach((x) => fx(x, 'paper', e, -3)); break
    case 'map': L.filter(live).forEach((x, i) => fx(x, i < (o.pins ?? []).length ? 'tick' : 'whoosh', e, i < (o.pins ?? []).length ? 0 : -6)); break
    case 'wall': if (o.hot != null && live(L[1])) fx(L[1], 'click', e); break
    case 'timeline': case 'versions': L.filter(live).forEach((x) => fx(x, s.dev === 'versions' ? 'thud' : 'tick', e)); break
    case 'clock': fx(L[1] ?? s.start, 'flip', e); break
    case 'orgchart': L.filter(live).forEach((x) => fx(x, 'thud', e)); break
    case 'citation': case 'quote': fx(Math.max(s.start, L[0]) + 0.02, 'paper', e); break
    case 'document': { fx(Math.max(s.start, L[0]) + 0.02, 'paper', e); const nr = (o.redact ?? []).length; L.slice(1, 1 + nr).forEach((x) => fx(x, 'tick', e)); if (o.stamp && L[1 + nr] != null) { fx(L[1 + nr] + 0.14, 'stamp', e); FLASH.push(+(L[1 + nr] + 0.16).toFixed(3)) } break }
    default: break } }
if (SPINE) for (const it of SPINE.items) { const sh = (x) => SH.find((s) => x >= s.start && x < s.end); for (const [k2, kind] of [['named', 'tick'], ['met', 'click']]) { const x = it[k2]; const s = x != null ? sh(x) : null; if (s && (s.rail.top || s.dev === 'spine')) fx(x, kind, s.end) } }
for (const w of TRANSW) { if (w.type === 'whip') fx(w.a, 'whoosh', w.b + 0.2); if (w.type === 'flash') FLASH.push(w.t) }
SFX.sort((a, b) => a.t - b.t)
// ---------------------------------------------------------------- subtitles: always on (shots.json "subs": false turns them off; the checker then fails)
const CUES = []; if (S.subs !== false) { const MAXC = S.subChars ?? L.subChars; const fix = (x) => (S.subfix ?? []).reduce((a, [p, q]) => a.replace(new RegExp(p, 'gi'), q), x)
  // a phrase = words up to a sentence end or a pause; a long phrase is cut into balanced lines (no one-word orphans)
  let ph = []; const len = (ws) => ws.reduce((a, w) => a + w[0].length + 1, -1)
  const push = (line) => CUES.push({ from: line[0][1], to: +(line.at(-1)[2] + 0.3).toFixed(3), text: fix(line.map((w) => w[0]).join(' ')).replace(/[,;:]$/, '') })
  // languages with weak words (kit/lang.mjs subWeak): choose the breaks that balance the lines, prefer a break after a comma and
  // never leave a line ending on "the", "of", "to"... (lines at most MAXC + 4 characters; otherwise the plain balanced split below)
  const smart = (ws, n) => { if (!L.subWeak || n < 2) return false; const N = ws.length, best = new Map()
    const cost = (i, j, target) => { const l = len(ws.slice(i, j)); if (l > MAXC + 4) return Infinity; const last = ws[j - 1][0]
      return (l - target) ** 2 + (j < N && L.subWeak.test(last.replace(/[^\p{L}']/gu, '')) ? 900 : 0) - (j < N && /[,;:]$/.test(last) ? 120 : 0) }
    const go = (i, k) => { if (k === 1) return { c: cost(i, N, len(ws.slice(i)) / 1), cut: [] }; const key = i + ',' + k; if (best.has(key)) return best.get(key)
      let r = { c: Infinity, cut: [] }; const target = len(ws.slice(i)) / k
      for (let j = i + 1; j <= N - (k - 1); j++) { const c0 = cost(i, j, target); if (c0 === Infinity) continue; const q = go(j, k - 1); if (c0 + q.c < r.c) r = { c: c0 + q.c, cut: [j, ...q.cut] } }
      best.set(key, r); return r }
    const r = go(0, n); if (r.c === Infinity) return false; let i = 0; for (const j of [...r.cut, N]) { push(ws.slice(i, j)); i = j } return true }
  const flush = () => { if (!ph.length) return; const n = Math.ceil(len(ph) / MAXC); if (smart(ph, n)) { ph = []; return } let rest = ph.slice()
    for (let k = n; k >= 1; k--) { const target = len(rest) / k; let take = 1; while (take < rest.length && len(rest.slice(0, take + 1)) <= target + 4) take++; if (k === 1) take = rest.length
      const line = rest.slice(0, take); rest = rest.slice(take); if (!line.length) continue; CUES.push({ from: line[0][1], to: +(line.at(-1)[2] + 0.3).toFixed(3), text: fix(line.map((w) => w[0]).join(' ')).replace(/[,;:]$/, '') }) } ph = [] }
  WD.forEach((w, i) => { ph.push(w); const nx = WD[i + 1]; if (/[.?!]$/.test(w[0]) || !nx || nx[1] - w[2] > 0.7 || nx[3] !== w[3]) flush() })
  CUES.forEach((q, i) => { if (CUES[i + 1] && q.to > CUES[i + 1].from - 0.05) q.to = +(CUES[i + 1].from - 0.05).toFixed(3) }) }
// ---------------------------------------------------------------- write
const out = { fps: 30, W: 1920, H: 1080, DUR, NARR_END: +NARR_END.toFixed(3), title: S.title ?? '', lang: LANG, subs: S.subs !== false, fictional: S.fictional ?? false, draft: DRAFT,
  VOICE, WD: WD.map((w) => w.slice(0, 3)), SENT: SENT.map((x) => ({ text: x.text, s: x.s, e: x.e })), HOLES, REALS,
  SHOTS: SH.map(({ r, wi, ...s }) => s), SPINE, SFX, FLASH, MUSIC, REVEAL, CUTS: SH.slice(1).map((s) => s.start), TRANS: TRANSW, CUES, CL }
for (const e of ERR) console.log('ERROR', e); for (const w of WARN) console.log('WARN', w)
if (ERR.length) process.exit(1)
writeFileSync(resolve(F, opt('--data', 'data.json')), JSON.stringify(out))
if (!ARG.includes('--nocopy')) { cpSync(join(KIT, 'kit/index.html'), join(F, 'index.html')); mkdirSync(join(F, 'kit'), { recursive: true })
  for (const n of ['engine.js', 'main.js', 'registry.mjs', 'lang.mjs', 'devices', 'fonts']) cpSync(join(KIT, 'kit', n), join(F, 'kit', n), { recursive: true }) }
const ds = SH.map((s) => s.end - s.start).sort((a, b) => a - b)
console.log(`lang ${LANG}  DUR ${DUR}s  shots ${SH.length}  median ${(ds[ds.length >> 1] ?? 0).toFixed(2)}s  words ${WD.length}  wpm ${WD.length ? Math.round(WD.length / (NARR_END / 60)) : 0}  devices ${[...new Set(SH.map((s) => s.dev))].join(',')}`)
