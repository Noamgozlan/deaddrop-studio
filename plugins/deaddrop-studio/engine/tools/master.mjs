// master: <film>/out/video.mp4 + <film>/out/mix.wav -> <film>/out/<filmname>.mp4
// Two-pass loudnorm to -14 LUFS, true-peak target -2.0 (the AAC file then sits at or under -1.5 dBTP), BT.709, H.264 CRF 18, AAC 256k.
// No mix.wav: the picture gets a silent stereo track (no loudnorm). Prints the measured I / LRA / Peak of the result.
//   node tools/master.mjs <film> [out.mp4]
import { existsSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, need } from './config.mjs'
const a = process.argv.slice(2); if (!a[0] || !existsSync(a[0])) { console.error('usage: node tools/master.mjs <film> [out.mp4]'); process.exit(2) }
need(['ffmpeg'])
const F = resolve(a[0]), NAME = basename(F), V = join(F, 'out', 'video.mp4'), A = join(F, 'out', 'mix.wav'), O = a[1] ? resolve(a[1]) : join(F, 'out', `${NAME}.mp4`)
if (!existsSync(V)) { console.error('no video: ' + V); process.exit(1) }
const env = childEnv(), run = (bin, args, o = {}) => spawnSync(bin, args, { env, encoding: 'utf8', maxBuffer: 1 << 26, ...o })
let RG = run(CFG.ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=color_range', '-of', 'csv=p=0', V]).stdout.replace(/[^a-z]/g, ''); if (RG !== 'pc') RG = 'tv'
const VF = `[0:v]trim=start_frame=1,setpts=PTS-STARTPTS,tpad=start=1:start_mode=clone,fps=30,scale=in_range=${RG}:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709[v]`
const ENC = ['-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-r', '30', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', O]
let r
if (existsSync(A)) {
  const m = run(CFG.ffmpeg, ['-hide_banner', '-nostats', '-i', A, '-af', 'loudnorm=I=-14:TP=-2.0:LRA=11:print_format=json', '-f', 'null', '-']).stderr
  const J = JSON.parse(m.slice(m.lastIndexOf('{'), m.lastIndexOf('}') + 1))
  const LN = `loudnorm=I=-14:TP=-2.0:LRA=11:measured_I=${J.input_i}:measured_TP=${J.input_tp}:measured_LRA=${J.input_lra}:measured_thresh=${J.input_thresh}:offset=${J.target_offset}:linear=true`
  r = run(CFG.ffmpeg, ['-y', '-loglevel', 'error', '-i', V, '-i', A, '-filter_complex', `${VF};[1:a]${LN},aresample=48000[a]`, ...ENC], { stdio: 'inherit' })
} else {
  console.log('no mix.wav: muxing a silent track')
  r = run(CFG.ffmpeg, ['-y', '-loglevel', 'error', '-i', V, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-filter_complex', `${VF};[1:a]aresample=48000[a]`, ...ENC], { stdio: 'inherit' })
}
if (r.status !== 0) process.exit(1)
console.log('mastered: ' + O)
const e = run(CFG.ffmpeg, ['-hide_banner', '-nostats', '-i', O, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
console.log(e.slice(e.lastIndexOf('Summary:')).split('\n').filter((l) => /^\s+(I|LRA|Peak):/.test(l)).slice(0, 3).join('\n'))
