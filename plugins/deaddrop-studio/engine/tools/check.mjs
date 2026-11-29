// Film checker: the variety rules of the documentary guides, on <film>/data.json (run tools/build.mjs first) and <film>/shots.json.
//   node tools/check.mjs <film> [--json]       exit 1 if any rule FAILs (WARN and INFO lines never fail)
// Every rule comes from skills/documentary-studio/references/visual-style.md (section numbers in brackets):
//   R1 repeat    never the same device twice in a row                                                         [1]
//   R2 reuse     no asset (a clip, a still, a 3D render) as the main picture of more than 2 shots             [1]
//   R3 accents   never two document cards in a row, never two stills in a row: cards and stills are accents  [1]
//   R4 ground    never more than 2 shots running without a picture: text stands on moving pictures           [1, 4]
//   R5 change    something moves in every shot: on boards, documents and cards a new element lands at least
//                every 7 s (pictures move by themselves) [1, 8]
//   R6 label     every reconstruction (3D) or illustration (generated) carries its mark for its whole shot (the
//                language table's word: RECONSTRUCTION / ILLUSTRATION, שחזור / המחשה)                       [4]
//   R7 share     no single real clip carries more than 5% of the film                                         [1]
//   R8 subs      subtitles are burned in, always on                                                           [4]
//   W1 source    a sentence that attributes ("according to", "reportedly", "לפי": kit/lang.mjs attrib) gets a
//                source line or a citation card (WARN)                                                         [2]
//   W2 reading   a subtitle faster than the language's reading speed (kit/lang.mjs cps, characters per second) (WARN)
// Screen-time shares and the median shot length are printed as INFO (the guides give targets, not limits).
// Limits can be loosened per film in shots.json "rules": { maxUses: 2, maxText: 2, maxHold: 7, realShare: 0.05 }.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { langOf, MARKS } from '../kit/lang.mjs'
const F = resolve(process.argv[2] ?? '.'); const JS = process.argv.includes('--json')
const oa = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d }
const D = JSON.parse(readFileSync(resolve(F, oa('--data', 'data.json')), 'utf8')), S = JSON.parse(readFileSync(resolve(F, oa('--shots', 'shots.json')), 'utf8'))
const L = langOf(D.lang ?? 'he')
const RU = { maxUses: 2, maxText: 2, maxHold: 7, realShare: 0.05, ...(S.rules ?? {}) }
const SH = D.SHOTS, CL = D.CL ?? {}; const res = [], warn = [], info = []; const rule = (id, name, fails, inf = '') => res.push({ id, name, ok: !fails.length, fails, info: inf })
const isStill = (id) => id && !CL[id]
const pictured = (s) => s.kind === 'picture' || (s.dev === 'title' && s.opt?.bg) || (s.dev === 'clock' && s.opt?.sharp)
// R1
rule('R1', 'no device twice in a row', SH.slice(1).map((s, i) => [SH[i], s]).filter(([a, b]) => a.dev === b.dev).map(([a, b]) => `${a.id} -> ${b.id} both "${b.dev}" at ${b.start.toFixed(2)}s`))
// R2
const uses = {}; for (const s of SH) for (const x of new Set(s.srcs ?? [])) (uses[x] ??= []).push(s.id)
rule('R2', `no asset in more than ${RU.maxUses} shots`, Object.entries(uses).filter(([, v]) => v.length > RU.maxUses).map(([k, v]) => `"${k}" is the picture of ${v.length} shots (${v.join(', ')}): use another source or a different crop`), `${Object.keys(uses).length} assets`)
// R3
const f3 = []; SH.slice(1).forEach((b, i) => { const a = SH[i]
  if (a.kind === 'doc' && b.kind === 'doc') f3.push(`${a.id} (${a.dev}) -> ${b.id} (${b.dev}): two document cards in a row`)
  if (a.dev === 'evidence' && b.dev === 'evidence' && isStill(a.opt?.src) && isStill(b.opt?.src)) f3.push(`${a.id} -> ${b.id}: two stills in a row`) })
rule('R3', 'never two document cards or two stills in a row', f3)
// R4
const f4 = []; let run = []; for (const s of [...SH, null]) { if (s && !pictured(s)) { run.push(s); continue } if (run.length > RU.maxText) f4.push(`${run.map((x) => x.id).join(', ')}: ${run.length} shots running without a picture (max ${RU.maxText})`); run = [] }
rule('R4', `at most ${RU.maxText} shots running without a picture`, f4)
// R5
const f5 = []; let worst = 0
for (const s of SH.filter((x) => x.kind !== 'picture')) { const ev = [s.start, ...(s.plan?.land ?? []).filter((b) => b > s.start && b < s.end), s.end].sort((a, b) => a - b)
  for (let i = 1; i < ev.length; i++) { const gp = ev[i] - ev[i - 1]; worst = Math.max(worst, gp); if (gp > RU.maxHold + 1e-6) f5.push(`${s.id} (${s.dev}) holds ${gp.toFixed(1)}s with nothing new at ${ev[i - 1].toFixed(1)}-${ev[i].toFixed(1)}s: add an element or split the shot`) } }
rule('R5', `something new at least every ${RU.maxHold}s on boards, documents and cards`, f5, `longest hold ${worst.toFixed(1)}s`)
// R6
const f6 = SH.filter((s) => (s.rail?.kinds ?? []).some((k) => k === '3d' || k === 'generated') && !MARKS.includes(s.rail?.mark) && !s.rail?.off).map((s) => `${s.id} shows a ${s.rail.kinds.includes('3d') ? 'reconstruction' : 'generated picture'} without the ${L.t.recon} / ${L.t.illus} mark`)
SH.filter((s) => s.rail?.off && (s.rail?.kinds ?? []).some((k) => k === '3d' || k === 'generated')).forEach((s) => f6.push(`${s.id}: the rail (and with it the reconstruction mark) is switched off`))
rule('R6', 'every reconstruction and illustration is labelled', f6)
// R7
const share = {}; for (const s of SH) for (const x of new Set(s.srcs ?? [])) if (CL[x]?.kind === 'real') share[x] = (share[x] ?? 0) + (s.end - s.start)
rule('R7', `no real clip over ${Math.round(RU.realShare * 100)}% of the film`, Object.entries(share).filter(([, v]) => v / D.DUR > RU.realShare + 1e-9).map(([k, v]) => `"${k}" carries ${(100 * v / D.DUR).toFixed(1)}% of the film`))
// R8
rule('R8', 'subtitles always on', D.subs === false || S.subs === false ? ['shots.json sets "subs": false'] : (D.WD?.length && !D.CUES?.length ? ['no subtitle cues were built'] : []))
// W1
for (const se of D.SENT ?? []) { if (!L.attrib.test(se.text)) continue; const s = SH.find((x) => se.s >= x.start - 0.1 && se.s < x.end); if (!s) continue
  if (!s.rail?.src && !['citation', 'quote'].includes(s.dev)) warn.push(`W1 ${s.id}: "${se.text.slice(0, 50)}..." names a source: give the shot a "src" line or cue a citation card`) }
// W2 reading speed (silent films are read, not heard)
const cps = (D.CUES ?? []).map((q) => ({ q, v: q.text.length / Math.max(0.3, q.to - q.from) })); const fast = cps.filter((x) => x.v > L.cps + 1e-9)
for (const x of fast) warn.push(`W2 subtitle at ${x.q.from.toFixed(2)}s reads at ${x.v.toFixed(1)} characters a second (over ${L.cps}): "${x.q.text.slice(0, 50)}" (slow the narration or shorten the line)`)
// INFO
const tot = {}; for (const s of SH) { const k = s.kind === 'picture' && (s.rail?.kinds ?? []).includes('3d') ? '3D' : s.kind; tot[k] = (tot[k] ?? 0) + (s.end - s.start) }
info.push('screen time: ' + Object.entries(tot).map(([k, v]) => `${k} ${(100 * v / D.DUR).toFixed(0)}%`).join(', ') + '  (visual-style.md 1: 3D 25-30%, diagrams and text up to 25%)')
const ds = SH.map((s) => s.end - s.start).sort((a, b) => a - b); info.push(`median shot ${(ds[ds.length >> 1] ?? 0).toFixed(1)}s (a target of about 4 to 7 s)`)
info.push(`devices: ${[...new Set(SH.map((s) => s.dev))].join(', ')}`)
if (cps.length) { const v = cps.map((x) => x.v).sort((a, b) => a - b); info.push(`subtitles: ${cps.length} cues, median ${v[v.length >> 1].toFixed(1)} and fastest ${v.at(-1).toFixed(1)} characters a second (${L.name}: up to ${L.cps})`) }
// report
const bad = res.filter((r) => !r.ok)
if (JS) console.log(JSON.stringify({ ok: !bad.length, failed: bad.map((r) => r.id), rules: res, warn, info }))
else { for (const r of res) { console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.name}${r.info ? '  [' + r.info + ']' : ''}`); for (const f of r.fails) console.log('     - ' + f) }
  for (const w of warn) console.log('WARN ' + w); for (const i of info) console.log('INFO ' + i)
  console.log(bad.length ? `CHECK FAILED (${bad.map((r) => r.id).join(', ')})` : 'CHECK PASSED') }
process.exit(bad.length ? 1 : 0)
