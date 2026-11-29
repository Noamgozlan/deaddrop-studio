// Import footage: frames + the clip's sound, ready for deterministic seeking. Use only clips you have the right to use.
//   node tools/clip.mjs <film> <id> <source.mp4> [start] [dur] [--vertical] [--kind real|3d|generated] [--source "name"] [--date "dd.mm.yyyy"]
// --kind 3d / generated marks a reconstruction or an illustration (the checker then requires a שחזור / המחשה mark on its shots);
// --source and --date fill the evidence frame's source tag (they can also be set per shot).
// -> <film>/footage/<id>/f_0001.jpg ... (the source fps capped at 30, JPEG q 3, at most 1920 wide; with --vertical at most 1920 tall)
//    <film>/footage/<id>/audio.wav (48 kHz stereo, only if the source has audio)
//    <film>/footage/<id>/clip.json  { n, fps, w, h, src, in, audio_dur, kind, source, date }
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, need } from './config.mjs'
const all = process.argv.slice(2), VERT = all.includes('--vertical'), val = (k) => { const i = all.indexOf(k); return i >= 0 ? all[i + 1] : null }
const KIND = val('--kind') ?? 'real', SOURCE = val('--source'), DATE = val('--date')
const a = all.filter((x, i) => x !== '--vertical' && !['--kind', '--source', '--date'].includes(x) && !['--kind', '--source', '--date'].includes(all[i - 1]))
if (a.length < 3 || !['real', '3d', 'generated'].includes(KIND)) { console.error('usage: node tools/clip.mjs <film> <id> <source.mp4> [start] [dur] [--vertical] [--kind real|3d|generated] [--source name] [--date d]'); process.exit(2) }
need(['ffmpeg'])
const [film, id, src0, start = '0', dura] = a, SRC = resolve(src0)
if (!existsSync(SRC)) { console.error('no source: ' + SRC); process.exit(1) }
const OUT = join(resolve(film), 'footage', id); mkdirSync(OUT, { recursive: true })
for (const f of readdirSync(OUT)) if (/^f_\d+\.jpg$/.test(f) || f === 'audio.wav') rmSync(join(OUT, f))
const env = childEnv(), run = (bin, args) => spawnSync(bin, args, { env, encoding: 'utf8', maxBuffer: 1 << 26 })
const probe = (sel, ent, f = SRC) => run(CFG.ffprobe, ['-v', 'error', '-select_streams', sel, '-show_entries', ent, '-of', 'csv=p=0', f]).stdout.trim().split('\n')[0] ?? ''
const [fa, fb] = (probe('v:0', 'stream=r_frame_rate') || '30/1').split('/').map(Number); const f0 = fa / (fb || 1); const FPS = Math.min(30, f0 > 0 ? +f0.toFixed(3) : 30)
const TT = dura && +dura > 0 ? ['-t', String(dura)] : [], SC = VERT ? "scale=-2:'min(1920,ih)'" : "scale='min(1920,iw)':-2"
let r = run(CFG.ffmpeg, ['-y', '-v', 'error', '-ss', String(start), '-i', SRC, ...TT, '-an', '-vf', `fps=${FPS},${SC}`, '-q:v', '3', '-start_number', '1', join(OUT, 'f_%04d.jpg')])
if (r.status !== 0) { console.error(r.stderr); process.exit(1) }
const N = readdirSync(OUT).filter((f) => /^f_\d+\.jpg$/.test(f)).length
let AD = 0
if (probe('a:0', 'stream=codec_type')) {
  r = run(CFG.ffmpeg, ['-y', '-v', 'error', '-ss', String(start), '-i', SRC, ...TT, '-vn', '-ac', '2', '-ar', '48000', join(OUT, 'audio.wav')])
  if (r.status === 0) AD = +probe('a:0', 'format=duration', join(OUT, 'audio.wav')) || 0
}
const [w, h] = probe('v:0', 'stream=width,height', join(OUT, 'f_0001.jpg')).split(',').map(Number)
writeFileSync(join(OUT, 'clip.json'), JSON.stringify({ n: N, fps: FPS, w, h, src: basename(SRC), in: Number(start), audio_dur: AD, kind: KIND, ...(SOURCE ? { source: SOURCE } : {}), ...(DATE ? { date: DATE } : {}) }))
console.log(`clip ${id}: ${N} frames @ ${FPS} fps, ${w}x${h}, audio ${AD}s, kind ${KIND} -> ${OUT}`)
