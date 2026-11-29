// Renders shots of a 3D scene (the plugin's 3d/ toolkit) and imports them into a film as footage, marked as reconstructions.
//   node tools/make3d.mjs <film> --scene <name> --shots id1,id2,...  [--3d <dir>] [--pr 1.5] [--workers N] [--prefix k_] [--force]
// For each shot: <3d>/examples/<scene>/shots.js SHOTS[id] is rendered at 30 fps by the renderer (lemo-opuscar's video.mjs), then
// tools/clip.mjs imports it as <film>/footage/<prefix><id>/ with "kind": "3d" in clip.json (the checker then asks for a שחזור/המחשה mark).
// The 3d folder is never modified: it is copied to DDS_TMP/3d (sources only), `npm install` (three r186) and tools/lut.py run there once.
// Where the 3d folder is: --3d, else DDS_3D_DIR, else <project>/3d (init.mjs copies the plugin's 3d/ there), else ../3d (inside the plugin).
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, resolve, relative, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, ROOT, get, childEnv, tmpDir, lemo, need, pyCmd } from './config.mjs'
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d }
const film = a[0] && !a[0].startsWith('--') ? resolve(a[0]) : null, scene = opt('--scene'), shots = (opt('--shots') ?? '').split(',').filter(Boolean)
if (!film || !existsSync(film) || !scene || !shots.length) { console.error('usage: node tools/make3d.mjs <film> --scene <name> --shots id1,id2 [--3d <dir>] [--pr 1.5] [--workers N] [--prefix k_] [--force]'); process.exit(2) }
need(['ffmpeg', 'lemo', 'python'])
const SRC = resolve(opt('--3d', get('DDS_3D_DIR', [join(ROOT, '3d'), join(ROOT, '..', '3d')].find((p) => existsSync(join(p, 'main.js'))) ?? join(ROOT, '3d'))))
if (!existsSync(join(SRC, 'main.js')) || !existsSync(join(SRC, 'examples', scene, 'shots.js'))) { console.error(`no 3d toolkit with examples/${scene}/shots.js at ${SRC} (pass --3d <plugin>/3d or set DDS_3D_DIR)`); process.exit(2) }
const env = childEnv(), WIN = process.platform === 'win32'
const run = (bin, args, o = {}) => spawnSync(bin, args, { env, encoding: 'utf8', maxBuffer: 1 << 28, shell: WIN && bin === 'npm', ...o })
// 1. a working copy of the toolkit in the temp dir (sources refreshed every run; node_modules and grades kept)
const T3 = tmpDir('3d')
cpSync(SRC, T3, { recursive: true, force: true, filter: (s) => { const r = relative(SRC, s); return !r.split(sep).some((p) => ['node_modules', 'stills', '.git'].includes(p)) } })
const threeOk = () => { try { return JSON.parse(readFileSync(join(T3, 'node_modules/three/package.json'), 'utf8')).version.startsWith('0.186') } catch { return false } }
if (!threeOk()) { console.log('npm install in ' + T3 + ' (three r186) ...'); const r = run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: T3, stdio: 'inherit' }); if (r.status !== 0 || !threeOk()) { console.error('npm install failed in ' + T3); process.exit(1) } }
if (!existsSync(join(T3, 'grade', 'night.cube'))) { const PY = pyCmd(); const r = run(PY[0], [...PY.slice(1), join(T3, 'tools', 'lut.py')], { cwd: T3, stdio: 'inherit' }); if (r.status !== 0) { console.error('tools/lut.py failed'); process.exit(1) } }
// 2. render each shot, 3. import it
const OUT = tmpDir('3d-renders'), prefix = opt('--prefix', 'k_'), PR = opt('--pr', '1.5'), WK = opt('--workers', String(Math.min(2, CFG.workers)))
for (const id of shots) {
  const mp4 = join(OUT, `${scene}_${id}.mp4`), cid = prefix + id
  if (a.includes('--force') || !existsSync(mp4) || !statSync(mp4).size) {
    const s0 = Date.now(); console.log(`render ${scene}/${id} ...`)
    const r = run(process.execPath, [lemo('core/render/video.mjs'), T3, '--fps', '30', '--workers', WK, '--q', `scene=${scene}&shot=${id}&pr=${PR}`, '--out', mp4], { cwd: CFG.lemoDir })
    if (r.status !== 0 || !existsSync(mp4)) { console.error((r.stdout ?? '') + (r.stderr ?? '')); console.error(`render failed: ${scene}/${id}`); process.exit(1) }
    const log = (r.stdout ?? '') + (r.stderr ?? ''); if (/LUT missing|r186 expected/.test(log)) console.log('WARN ' + log.split('\n').filter((l) => /LUT missing|r186 expected/.test(l)).join(' | '))
    console.log(`  ${id}: ${Math.round((Date.now() - s0) / 1000)} s -> ${mp4}`)
  }
  const r = run(process.execPath, [join(ROOT, 'tools', 'clip.mjs'), film, cid, mp4, '0', '', '--kind', '3d'], { stdio: 'inherit' })
  if (r.status !== 0) process.exit(1)
}
console.log(`3d: ${shots.length} shot(s) imported into ${join(film, 'footage')} as ${shots.map((s) => prefix + s).join(', ')}`)
