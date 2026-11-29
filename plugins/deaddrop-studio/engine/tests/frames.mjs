// Device self-test (needs the renderer): a gallery of EVERY device, in English and in Hebrew, built in the temp dir.
//   node tests/frames.mjs [--lang en|he]
//   * frame 0 of every device is a finished frame (not flat: luma std > 6 at 192x108)
//   * frames are deterministic: the same times rendered in two different orders give the same picture (+-6 levels allowed)
//   * every device's text renders in both languages; tests/audit.mjs checks every string drawn: no Hebrew left in the English
//     gallery, nothing off the frame (overlaps are listed for a person to judge)
//   * the stills are kept in <tmp>/tests/frames-<lang> for a human look
// Test footage: two short clips from ffmpeg's own generators (tests only; they never appear in a film), imported with tools/clip.mjs.
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { childEnv, tmpDir, pyCmd, need, CFG, lemo } from '../tools/config.mjs'
import { DEV, demoOf } from '../kit/registry.mjs'
need(['lemo', 'python', 'ffmpeg'])
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), T = tmpDir('tests'), env = childEnv(), PY = pyCmd()
const node = (...a) => spawnSync(process.execPath, a, { env, encoding: 'utf8', cwd: CFG.lemoDir })
const li = process.argv.indexOf('--lang'), LANGS = li > 0 ? [process.argv[li + 1]] : ['en', 'he']
// the gallery's words per language (the devices with a registry demo use it; these need a source or a map)
const W = {
  he: { map: 'films/example-he/map.json', to: 'karsel', tag: 'מקור בדיקה', date: '01.01.2025', head: ['שורה ראשונה', 'שורה שנייה'], name: 'שם בדוי', role: 'תפקיד בדוי', route: 'דרך', area: 'קרסל', mapTitle: 'מפה',
    wall: 'מסך', spine: 'שלושה תנאים', title: 'גלריה', lamps: ['א', 'ב', 'ג'] },
  en: { map: 'films/example/map.json', to: 'vessen', tag: 'TEST SOURCE', date: '2025-01-01', head: ['First line', 'Second line'], name: 'A MADE-UP NAME', role: 'A made-up role', route: 'ROUTE', area: 'VESSEN', mapTitle: 'Map',
    wall: 'SCREEN', spine: 'Three conditions', title: 'Gallery', lamps: ['ONE', 'TWO', 'THREE'] },
}
let bad = 0
for (const lang of LANGS) { const w = W[lang], O = join(T, `frames-${lang}`), EF = join(T, `gallery-${lang}`)
  console.log(`=== ${lang} gallery`)
  rmSync(EF, { recursive: true, force: true }); rmSync(O, { recursive: true, force: true }); mkdirSync(O, { recursive: true }); mkdirSync(EF, { recursive: true })
  cpSync(join(R, w.map), join(EF, 'map.json'))
  for (const [id, src] of [['g_a', 'gradients=s=1280x720:c0=0x2a3a4a:c1=0x8a7a5a:c2=0x1a2026:nb_colors=3:speed=0.02:seed=3:r=30'], ['g_b', 'gradients=s=1280x720:c0=0x4a5a40:c1=0x202830:c2=0xb0a890:nb_colors=3:speed=0.03:seed=9:r=30']]) {
    const mp4 = join(T, `${id}.mp4`); const f = spawnSync(CFG.ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', src, '-t', '3', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', mp4], { env }); if (f.status) { console.error('ffmpeg failed'); process.exit(1) }
    const c = node(join(R, 'tools/clip.mjs'), EF, id, mp4, '0', '3', '--kind', '3d', '--source', w.tag, '--date', w.date); if (c.status) { console.error(c.stderr); process.exit(1) } }
  const OPTS = {
    feed: { ...demoOf('feed', lang), src: 'g_a', head: w.head },
    evidence: { src: 'g_b', name: w.name, role: w.role },
    map: { geo: 'map.json', from: { c: [40, 0], km: 900 }, to: { c: [80, 10], km: 760 }, pins: [{ place: 'port' }], routes: [{ from: 'port', to: w.to, dash: true, label: w.route }], area: { place: w.to, km: 22, label: w.area }, title: w.mapTitle },
    wall: { srcs: ['g_a', 'g_b', 'g_a', 'g_b'], cols: 2, hot: 1, clock: '02:42:00', label: w.wall },
    spine: { bg: 'g_a', title: w.spine }, clock: { ...demoOf('clock', lang), bg: 'g_b', sharp: true },
    title: { ...demoOf('title', lang), bg: 'g_b' },
  }
  const ids = Object.keys(DEV), step = 3.2
  const gal = { title: w.title, lang, dur: +(ids.length * step).toFixed(1), rules: { maxUses: 99 }, spine: { items: w.lamps.map((name) => ({ name, named: 0.1 })) },
    shots: ids.map((d, i) => ({ id: d, dev: d, at: +(i * step).toFixed(1), opt: OPTS[d] ?? demoOf(d, lang) ?? {} })) }
  writeFileSync(join(EF, 'gallery.json'), JSON.stringify(gal, null, 1))
  let r = node(join(R, 'tools/build.mjs'), EF, '--noscript', '--shots', 'gallery.json', '--data', 'gallery_data.json'); if (r.status) { console.error(r.stdout, r.stderr); process.exit(1) }
  const D = JSON.parse(readFileSync(join(EF, 'gallery_data.json'), 'utf8')), starts = D.SHOTS.map((s) => s.start.toFixed(3)), mids = D.SHOTS.map((s) => (s.start + 2.4).toFixed(3))
  const still = (times, q, out) => { const x = node(lemo('core/render/still.mjs'), EF, ...times, '--q', q, '--out', out); if (x.status) { console.error('still render failed:', (x.stderr || x.stdout).slice(-600)); process.exit(1) } }
  still(starts, 'data=gallery_data.json&nograin=1', join(O, 'f0'))
  still(mids, 'data=gallery_data.json&nograin=1', join(O, 'look'))
  const det = [mids[1], mids[3], mids[6], mids[9], mids[12]]; still(det, 'data=gallery_data.json', join(O, 'a')); still([...det].reverse(), 'data=gallery_data.json', join(O, 'b'))
  const c = spawnSync(PY[0], [...PY.slice(1), join(R, 'tests/frames_check.py'), O, join(EF, 'gallery_data.json')], { env, stdio: 'inherit' }); if (c.status) bad++
  const au = spawnSync(process.execPath, [join(R, 'tests/audit.mjs'), EF, '--data', 'gallery_data.json', '--step', '0.4'], { env, stdio: 'inherit' }); if (au.status) bad++
  console.log(`Stills for a human look (every device at 2.4 s): ${join(O, 'look')}`) }
console.log(bad ? 'FRAMES FAILED' : 'FRAMES PASSED (all galleries)'); process.exit(bad ? 1 : 0)
