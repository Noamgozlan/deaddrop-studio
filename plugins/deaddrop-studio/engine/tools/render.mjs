// Full render in chunks (?from=&to=), so a stall loses one chunk only; then one lossless concat.
//   node tools/render.mjs <film> [--workers N] [--chunk 30]      -> <film>/out/chunks/cNN.mp4 + <film>/out/video.mp4
// Re-running skips finished chunks (delete out/chunks/cNN.mp4 to redo one). Three tries per chunk. DUR comes from <film>/data.json.
// The renderer is lemo-opuscar's core/render/video.mjs (installed by setup.mjs at CFG.lemoDir); the browser is CFG.chrome
// (PLAYWRIGHT_CHROME) or, when unset, playwright's own headless shell.
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, lemo, need } from './config.mjs'
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d }
const F = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null
if (!F || !existsSync(join(F, 'data.json'))) { console.error('usage: node tools/render.mjs <film> [--workers N] [--chunk 30]   (needs <film>/data.json from tools/build.mjs)'); process.exit(2) }
need(['ffmpeg', 'lemo'])
const WK = +opt('--workers', CFG.workers), CH = +opt('--chunk', 30), O = join(F, 'out', 'chunks'); mkdirSync(O, { recursive: true })
const DUR = JSON.parse(readFileSync(join(F, 'data.json'), 'utf8')).DUR
const env = childEnv()
console.log(`render: ${F}  DUR ${DUR}s  chunks of ${CH}s  workers ${WK}  browser ${CFG.chrome ?? "playwright's headless shell"}`)
const list = []
for (let k = 0; k * CH < DUR - 1e-6; k++) {
  const a = k * CH, to = Math.min((k + 1) * CH, DUR), c = `c${String(k).padStart(2, '0')}`, out = join(O, `${c}.mp4`)
  for (let tr = 1; tr <= 3; tr++) {
    if (existsSync(out) && statSync(out).size > 0) break
    console.log(`${c} ${a}-${to} try ${tr} ${new Date().toTimeString().slice(0, 8)}`)
    const r = spawnSync(process.execPath, [lemo('core/render/video.mjs'), F, '--fps', '30', '--workers', String(WK), '--q', `from=${a}&to=${to}`, '--out', out], { env, cwd: CFG.lemoDir, encoding: 'utf8', maxBuffer: 1 << 28 })
    writeFileSync(join(O, `${c}.log`), (r.stdout ?? '') + (r.stderr ?? ''))
    if (r.status !== 0) { console.log(`${c} failed: ${String(r.stderr ?? '').split('\n').filter((l) => l && !/webgl/i.test(l)).slice(-3).join(' | ')}`); rmSync(out, { force: true }) }
  }
  if (!existsSync(out) || !statSync(out).size) { console.error(`GIVEUP ${c} (log: ${join(O, c + '.log')})`); process.exit(1) }
  list.push(`file '${c}.mp4'`); console.log(`${c} done (${Math.round(statSync(out).size / 1024)} KB)`)
}
writeFileSync(join(O, 'list.txt'), list.join('\n') + '\n')
const r = spawnSync(CFG.ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', join(F, 'out', 'video.mp4')], { cwd: O, env, stdio: 'inherit' })
if (r.status !== 0) process.exit(1)
console.log(`ALLDONE ${new Date().toTimeString().slice(0, 8)} -> ${join(F, 'out', 'video.mp4')}`)
