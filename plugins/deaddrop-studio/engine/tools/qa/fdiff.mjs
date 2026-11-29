// The consecutive-frame flicker test: 18 consecutive frames (at 30 fps) from the middle of each named shot, then the
// frame-to-frame differences (tools/qa/fdiff.py). A steady shot shows small, even numbers; a flicker shows one pair that jumps.
//   node tools/qa/fdiff.mjs <film> <shotId> [<shotId> ...] [--n 18]
// -> <film>/qa/fd/<shotId>/t_*.jpg, a line of mean|diff| / share-of-pixels-changed per pair, and <shotId>_worstdiff.jpg
import { readFileSync, rmSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, lemo, pyCmd, need } from '../config.mjs'
const a = process.argv.slice(2), ni = a.indexOf('--n'), N = ni >= 0 ? +a.splice(ni, 2)[1] : 18
if (a.length < 2) { console.error('usage: node tools/qa/fdiff.mjs <film> <shotId> [<shotId> ...] [--n 18]'); process.exit(2) }
need(['lemo', 'python'])
const F = resolve(a[0]), D = JSON.parse(readFileSync(join(F, 'data.json'), 'utf8')), SH = D.SHOTS ?? D.SCENES ?? [], env = childEnv(), PY = pyCmd()
const HERE = dirname(fileURLToPath(import.meta.url))
for (const id of a.slice(1)) {
  const s = SH.find((x) => x.id === id); if (!s) { console.error('no shot ' + id); continue }
  const m = Math.max(s.start, (s.start + s.end) / 2 - N / 60), ts = Array.from({ length: N }, (_, i) => (m + i / 30).toFixed(4))
  const out = join(F, 'qa', 'fd', id); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
  const r = spawnSync(process.execPath, [lemo('core/render/still.mjs'), F, ...ts, '--out', out], { env, cwd: CFG.lemoDir, encoding: 'utf8' })
  if (r.status) { console.error(r.stderr.slice(-400)); process.exit(1) }
  spawnSync(PY[0], [...PY.slice(1), join(HERE, 'fdiff.py'), out], { env, stdio: 'inherit' })
}
