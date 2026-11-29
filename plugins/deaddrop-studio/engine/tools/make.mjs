// The one-command pipeline. Stops on the first failure, prints a timing line per step.
//   node tools/make.mjs <film> [--voice silent|sapi|say|espeak|eleven|keep] [--workers N] [--synth] [--no-qa]
// voice -> build -> check -> render -> score -> mix -> master -> qa (+ mixcheck)
// --voice keep reuses voice/voice.json (the default when it exists; otherwise silent, which needs no voice engine at all).
// --synth makes the score use the built-in synth even when the sample library is installed.
import { existsSync } from 'node:fs'
import { basename, join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, pyCmd, need } from './config.mjs'
const T = dirname(fileURLToPath(import.meta.url))
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d }
if (!a[0] || !existsSync(a[0])) { console.error('usage: node tools/make.mjs <film> [--voice silent|sapi|say|espeak|eleven|keep] [--workers N] [--synth] [--no-qa]'); process.exit(2) }
const F = resolve(a[0]), NAME = basename(F)
let VOICE = opt('--voice', existsSync(join(F, 'voice', 'voice.json')) ? 'keep' : 'silent'); const WK = opt('--workers', String(CFG.workers))
need(['ffmpeg', 'python', 'lemo'])
const env = childEnv(), PY = pyCmd()
function step(name, bin, args) {
  const s = Date.now(); console.log(`=== ${name}`)
  const r = spawnSync(bin, args, { env: name === 'voice' ? childEnv({}, { keepKey: true }) : env, stdio: 'inherit' })
  if (r.status !== 0) { console.error(`FAILED: ${name}`); process.exit(1) }
  console.log(`--- ${name}: ${Math.round((Date.now() - s) / 1000)} s`)
}
const node = (f, ...x) => step(f.replace(/\.mjs$/, ''), process.execPath, [join(T, f), ...x])
const py = (f, ...x) => step(f.replace(/\.py$/, ''), PY[0], [...PY.slice(1), join(T, f), ...x])
const T0 = Date.now()
if (VOICE === 'keep') { if (!existsSync(join(F, 'voice', 'voice.json'))) { console.error('no voice/voice.json to keep (use --voice silent|sapi|say|espeak|eleven)'); process.exit(1) } console.log(`=== voice: keep (${join(F, 'voice', 'voice.json')})`) }
else node('voice.mjs', F, '--' + VOICE)
node('build.mjs', F)
node('check.mjs', F)
node('render.mjs', F, '--workers', WK)
py('score.py', F, ...(a.includes('--synth') ? ['--synth'] : []))
py('mix.py', F)
node('master.mjs', F)
if (!a.includes('--no-qa')) { py('qa_video.py', F, '--video', join(F, 'out', `${NAME}.mp4`)); py('mixcheck.py', F) }
console.log(`=== make: done in ${Math.round((Date.now() - T0) / 1000)} s -> ${join(F, 'out', NAME + '.mp4')}`)
