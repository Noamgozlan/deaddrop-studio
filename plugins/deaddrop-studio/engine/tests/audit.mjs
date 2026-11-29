// Text audit (needs the renderer): renders frames with ?audit=1, where the page logs every string it draws with its box in frame
// pixels (kit/engine.js), and checks them:
//   FAIL  a string in a script the film's language does not use (Hebrew letters in a left-to-right film: a leftover label)
//   FAIL  a string that runs off the frame (more than 2 px outside 0..1920 x 0..1080); map geography labels may scroll off
//   WARN  two strings that overlap on screen (both clearly visible); some overlaps are by design, so a person decides
//   node tests/audit.mjs <film> [--data data.json] [--step 0.5 | --times 1.2,3.4] [--q "nograin=1"]
// Exit code 1 on any FAIL.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CFG, need } from '../tools/config.mjs'
import { langOf, HEB } from '../kit/lang.mjs'
need(['lemo'])
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d }
const F = resolve(a[0] ?? '.'), DATA = opt('--data', 'data.json'), D = JSON.parse(readFileSync(join(F, DATA), 'utf8')), L = langOf(D.lang)
if (CFG.chrome) process.env.PLAYWRIGHT_CHROME = CFG.chrome
const step = +opt('--step', 0.5), times = opt('--times') ? opt('--times').split(',').map(Number) : Array.from({ length: Math.floor((D.DUR - 0.05) / step) + 1 }, (_, i) => +(i * step + 0.02).toFixed(3))
const { openDemo, closeServer } = await import(pathToFileURL(join(CFG.lemoDir, 'core/render/page.mjs')).href)
const { browser, page } = await openDemo(F, { q: `data=${DATA}&audit=1&${opt('--q', 'nograin=1')}` })
const fails = [], over = new Map(); let n = 0
for (const t of times) {
  const A = await page.evaluate(async (tt) => { window.AUDIT.length = 0; await window.render(tt); return window.AUDIT.slice() }, t)
  for (const x of A) { n++
    if (L.dir === 'ltr' && HEB.test(x.s)) fails.push(`${t.toFixed(2)}s Hebrew text in a ${L.name} film: "${x.s}"`)
    const [x0, y0, x1, y1] = x.box; if (!x.geo && (x0 < -2 || y0 < -2 || x1 > 1922 || y1 > 1082)) fails.push(`${t.toFixed(2)}s off the frame [${x.box.join(', ')}]: "${x.s}"`) }
  const vis = A.filter((x) => x.main && x.a >= 0.5 && x.s.trim())
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const p = vis[i].box, q = vis[j].box
    const w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]); if (w <= 2 || h <= 2) continue
    const small = Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1])); if (w * h < 0.12 * small) continue
    const k = `"${vis[i].s}" / "${vis[j].s}"`; if (!over.has(k)) over.set(k, []); over.get(k).push(t.toFixed(2)) } }
await browser.close(); closeServer()
for (const f of fails) console.log('FAIL ' + f)
for (const [k, ts] of over) console.log(`WARN overlap ${k} at ${ts.slice(0, 6).join(', ')}${ts.length > 6 ? ` (+${ts.length - 6})` : ''}`)
console.log(`AUDIT ${fails.length ? 'FAILED' : 'PASSED'}: ${times.length} frames, ${n} strings, ${fails.length} failures, ${over.size} overlapping pairs (${L.name})`)
process.exit(fails.length ? 1 : 0)
