// Voices the narration of a film dir. Never prints, logs or echoes a key.
//   node tools/voice.mjs <film> --silent              no audio: silent segments on the language's narration clock (kit/lang.mjs; any OS; the default)
//   node tools/voice.mjs <film> --sapi                free placeholder voice, Windows only (System.Speech), word timings from SpeakProgress;
//                                                     picks an installed voice of the film's language (shots.json "lang")
//   node tools/voice.mjs <film> --say                 free placeholder voice, macOS only (say), word times spread over the speech
//   node tools/voice.mjs <film> --espeak              free placeholder voice, espeak-ng / espeak on PATH (Linux, or any OS with it)
//   node tools/voice.mjs <film> --eleven [--dry] [--budget N]   ElevenLabs (spends credits; --dry spends nothing and never reads the key)
//        key: ELEVENLABS_API_KEY or ELEVENLABS_KEY_FILE; voice: ELEVENLABS_VOICE_ID or <film>/voice.cfg.json {"voice_id"}; no default voice
//   --skip-existing   do nothing when voice/voice.json already matches every segment text
//   --rate N          SAPI rate (-10..10, default 1) / say and espeak words per minute     --voice "Name"   voice name
// Reads <film>/script.txt (segments = consecutive narration lines between [real ..] / [gap ..] lines), writes
// <film>/voice/segNN.wav + voice.json (SPEC). Eleven: segNN_<hash>_pJ.mp3/.json are kept, a segment whose text hash already
// has its mp3 is never voiced again; ledger voice/ledger.jsonl; budget cap default 5500 credits at 0.4 credits/char.
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { CFG, tmpDir, childEnv, elevenKey, which } from './config.mjs'
import { wordLen, endsSentence, endsClause } from './match.mjs'
import { langOf, detectLang, paceWords } from '../kit/lang.mjs'
const args = process.argv.slice(2)
const VALUE_FLAGS = ['--budget', '--rate', '--voice']
const flag = (n) => args.includes(n), opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const filmArg = args.find((a, i) => !a.startsWith('--') && !VALUE_FLAGS.includes(args[i - 1]))
const film = filmArg ? resolve(filmArg) : ''
const TMP = tmpDir('voice')
const ENVT = childEnv()
const FF = CFG.ffmpeg || 'ffmpeg'
if (!film || !existsSync(`${film}/script.txt`)) { console.error('usage: node tools/voice.mjs <film> --silent | --sapi | --say | --espeak | --eleven [--dry] [--budget N]  (needs <film>/script.txt)'); process.exit(2) }
const MODES = ['silent', 'sapi', 'say', 'espeak', 'eleven']
const mode = MODES.find((m) => flag('--' + m)) ?? null
if (!mode) { console.error('choose one of: ' + MODES.map((m) => '--' + m).join(' ')); process.exit(2) }
const VD = `${film}/voice`; mkdirSync(VD, { recursive: true })
const nn = (k) => String(k).padStart(2, '0')

// ---------- script -> segments
const segs = []; let cur = []
const flush = () => { if (cur.length) segs.push(cur.join(' ')); cur = [] }
for (const raw of readFileSync(`${film}/script.txt`, 'utf8').split(/\r?\n/)) {
  const t = raw.trim()
  if (!t || t.startsWith('#')) continue
  if (/^\[(real|gap)\b/i.test(t)) { flush(); continue }
  cur.push(t)
}
flush()
let SHOTS = {}; try { SHOTS = JSON.parse(readFileSync(`${film}/shots.json`, 'utf8')) } catch {}
const FLANG = detectLang(SHOTS, segs.join(' ')), FL = langOf(FLANG)
console.log(`${segs.length} segments, ${segs.reduce((a, s) => a + s.length, 0)} chars, lang ${FLANG}`)

if (flag('--skip-existing') && existsSync(`${VD}/voice.json`)) {
  try {
    const v = JSON.parse(readFileSync(`${VD}/voice.json`, 'utf8'))
    if (v.segs.length === segs.length && v.segs.every((s, k) => s.text === segs[k] && existsSync(`${VD}/${s.file}`))) { console.log('voice.json already matches the script: nothing to do'); process.exit(0) }
  } catch {}
}

// ---------- helpers
function wavInfo(path) {   // PCM16: { sr, ch, x (Int16Array, interleaved), dur }
  const b = readFileSync(path); let p = 12, fmt = null
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4)
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12) }
    if (id === 'data') {
      const n = Math.min(sz, b.length - p - 8) >> 1
      const x = new Int16Array(n); for (let i = 0; i < n; i++) x[i] = b.readInt16LE(p + 8 + i * 2)
      return { ...fmt, x, dur: n / fmt.ch / fmt.sr }
    }
    p += 8 + sz + (sz & 1)
  }
  throw new Error('no data chunk in ' + path)
}
function activeEnd(path) {   // last time the signal is above -45 dBFS (trailing silence trimmed)
  const w = wavInfo(path), thr = 32768 * Math.pow(10, -45 / 20)
  for (let i = w.x.length - w.ch; i >= 0; i -= w.ch) if (Math.abs(w.x[i]) > thr) return Math.min(w.dur, (i / w.ch) / w.sr + 0.04)
  return w.dur
}
const dur = (p) => wavInfo(p).dur
const wordSpans = (text) => { const r = []; const re = /\S+/g; let m; while ((m = re.exec(text))) r.push({ w: m[0], i: m.index, j: m.index + m[0].length }); return r }
const writeVoice = (provider, out) => { writeFileSync(`${VD}/voice.json`, JSON.stringify({ provider, segs: out }, null, 1)); console.log(`wrote ${VD}/voice.json (${out.length} segments, ${out.reduce((a, s) => a + s.dur, 0).toFixed(1)} s)`) }

// ---------- SAPI
const PS = String.raw`param([string]$inp,[string]$voice,[int]$rate)
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @"
using System; using System.Text; using System.Globalization; using System.Speech.Synthesis; using System.Speech.AudioFormat;
public static class SapiSay {
  public static string Voices() {
    var s = new SpeechSynthesizer(); var sb = new StringBuilder();
    foreach (var v in s.GetInstalledVoices()) { var i = v.VoiceInfo; sb.Append(i.Name + "|" + i.Gender + "|" + i.Culture + "\n"); }
    s.Dispose(); return sb.ToString();
  }
  public static string Run(string voice, int rate, string text, string wav) {
    var s = new SpeechSynthesizer();
    if (voice != "default") s.SelectVoice(voice);
    s.Rate = rate;
    s.SetOutputToWaveFile(wav, new SpeechAudioFormatInfo(22050, AudioBitsPerSample.Sixteen, AudioChannel.Mono));
    var sb = new StringBuilder();
    s.SpeakProgress += delegate(object o, SpeakProgressEventArgs e) {
      sb.Append(e.CharacterPosition.ToString() + "\t" + e.CharacterCount.ToString() + "\t" + e.AudioPosition.TotalSeconds.ToString("F4", CultureInfo.InvariantCulture) + "\n");
    };
    s.Speak(text);
    s.SetOutputToNull(); s.Dispose();
    return sb.ToString();
  }
}
"@
if ($inp -eq "VOICES") { [Console]::Out.Write([SapiSay]::Voices()); exit 0 }
$jobs = Get-Content -Raw -Encoding UTF8 $inp | ConvertFrom-Json
foreach ($j in $jobs) {
  $text = Get-Content -Raw -Encoding UTF8 $j.txt
  $ev = [SapiSay]::Run($voice, $rate, $text.TrimEnd(), $j.wav)
  [IO.File]::WriteAllText($j.ev, $ev)
}
`
if (mode === 'sapi') {
  if (process.platform !== 'win32') { console.error('--sapi is Windows only; use --silent, --say (macOS) or --espeak'); process.exit(2) }
  const ps = `${TMP}/sapi_run.ps1`
  writeFileSync(ps, '\ufeff' + PS, 'utf8')
  const pwsh = (a) => execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, ...a], { env: ENVT, encoding: 'utf8', maxBuffer: 1 << 26 })
  const installed = pwsh(['VOICES', 'default', '0']).split(/\r?\n/).filter(Boolean).map((l) => l.split('|'))
  let voice = opt('--voice', '')
  if (!voice) {
    const own = installed.filter((v) => FL.sapi.test(v[2])), en = installed.filter((v) => /^en/i.test(v[2]))
    if (!own.length) console.log(`WARN no ${FL.name} SAPI voice installed (${installed.map((v) => v[2]).join(', ') || 'none'}): an English voice reads the script, as a timing placeholder only`)
    const L2 = own.length ? own : en
    const pick = L2.find((v) => /^male$/i.test(v[1])) || L2.find((v) => /david/i.test(v[0])) || L2[0] || installed[0]
    voice = pick ? pick[0] : ''
    if (pick && !/^male$/i.test(pick[1])) console.log(`WARN no male ${own.length ? FL.name : 'English'} SAPI voice installed; using ${voice} (${pick[1]})`)
  }
  console.log('SAPI voice:', voice || '(default)')
  const jobs = segs.map((t, k) => { const base = `${TMP}/sapi_seg${nn(k)}`; writeFileSync(`${base}.txt`, t, 'utf8'); return { txt: `${base}.txt`, wav: `${VD}/seg${nn(k)}.wav`, ev: `${base}.ev` } })
  writeFileSync(`${TMP}/sapi_jobs.json`, JSON.stringify(jobs))
  pwsh([`${TMP}/sapi_jobs.json`, voice || 'default', opt('--rate', '1')])
  const out = []
  for (const [k, text] of segs.entries()) {
    const wav = jobs[k].wav, total = dur(wav), end = Math.min(total, activeEnd(wav))
    const sp = wordSpans(text)
    const ev = readFileSync(jobs[k].ev, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => l.split('\t')).map((a) => ({ pos: +a[0], t: +a[2] }))
    const start = new Array(sp.length).fill(null)
    for (const e of ev) { const wi = sp.findIndex((s) => e.pos >= s.i && e.pos < s.j); if (wi >= 0 && start[wi] === null) start[wi] = e.t }
    // words without an event: interpolate by character position between the neighbours that have one
    for (let i = 0; i < sp.length; i++) if (start[i] === null) {
      let a = i - 1; while (a >= 0 && start[a] === null) a--
      let b = i + 1; while (b < sp.length && start[b] === null) b++
      const ta = a >= 0 ? start[a] : 0, tb = b < sp.length ? start[b] : end
      const ca = a >= 0 ? sp[a].i : 0, cb = b < sp.length ? sp[b].i : text.length
      start[i] = ta + (tb - ta) * ((sp[i].i - ca) / Math.max(1, cb - ca))
    }
    for (let i = 1; i < sp.length; i++) if (start[i] < start[i - 1]) start[i] = start[i - 1]
    // SpeakProgress.AudioPosition runs on its own clock when output goes to a file (measured ~1.33x fast):
    // rescale so the last word starts where the speech actually ends minus that word's length
    const lastLen = 0.1 + wordLen(sp[sp.length - 1].w) * 0.065, raw = start[sp.length - 1]
    if (raw > 0.5) { const f = Math.max(0.3, end - lastLen) / raw; if (Math.abs(f - 1) > 0.03) for (let i = 0; i < sp.length; i++) start[i] *= f }
    const words = sp.map((s, i) => {
      const e = i + 1 < sp.length ? Math.max(start[i] + 0.04, start[i + 1] - 0.02) : Math.max(start[i] + 0.1, end)
      return { w: s.w, s: +start[i].toFixed(3), e: +Math.min(e, total).toFixed(3) }
    })
    out.push({ file: `seg${nn(k)}.wav`, text, dur: +total.toFixed(3), words })
    console.log(`seg${nn(k)}  ${sp.length} words  ${total.toFixed(2)} s  ${(sp.length / (end / 60)).toFixed(0)} wpm`)
  }
  writeVoice('sapi', out)
  process.exit(0)
}

// ---------- word times without a timing source: spread the words over the speech, weighted by letters + punctuation pauses
function spread(text, end, t0 = 0.05) {
  const sp = wordSpans(text); const wt = sp.map((x) => 1.2 + wordLen(x.w)), pz = sp.map((x) => (endsSentence(x.w) ? 5 : endsClause(x.w) ? 2.5 : 0))
  const tot = wt.reduce((a, b) => a + b, 0) + pz.slice(0, -1).reduce((a, b) => a + b, 0); const k = Math.max(0.1, end - t0) / Math.max(1, tot); let t = t0
  return sp.map((x, i) => { const s0 = t, e0 = t + wt[i] * k; t = e0 + (i < sp.length - 1 ? pz[i] * k : 0); return { w: x.w, s: +s0.toFixed(3), e: +e0.toFixed(3) } })
}
function silentWav(path, sec) { const sr = 48000, n = Math.max(1, Math.round(sec * sr)), b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); writeFileSync(path, b) }
if (mode === 'silent') {
  const out = []
  for (const [k, text] of segs.entries()) {   // the same clock as build.mjs --draft (the language's narration pace, kit/lang.mjs)
    const { words, dur: total } = paceWords(wordSpans(text).map((x) => x.w), FL, wordLen, endsSentence, endsClause)
    const wav = `seg${nn(k)}.wav`; silentWav(`${VD}/${wav}`, total)
    out.push({ file: wav, text, dur: total, words }); console.log(`seg${nn(k)}  ${words.length} words  ${total.toFixed(2)} s  (silent)`)
  }
  writeVoice('silent', out); process.exit(0)
}
if (mode === 'say' || mode === 'espeak') {
  const bin = mode === 'say' ? (process.platform === 'darwin' ? which('say') : null) : (which('espeak-ng') || which('espeak'))
  if (!bin) { console.error(mode === 'say' ? '--say needs macOS (the say command)' : '--espeak needs espeak-ng or espeak on PATH'); process.exit(2) }
  const out = []
  for (const [k, text] of segs.entries()) {
    const raw = `${TMP}/${mode}_seg${nn(k)}.${mode === 'say' ? 'aiff' : 'wav'}`, txt = `${TMP}/${mode}_seg${nn(k)}.txt`, wav = `${VD}/seg${nn(k)}.wav`; writeFileSync(txt, text, 'utf8')
    const v = opt('--voice', ''), r = opt('--rate', '')
    if (mode === 'say') execFileSync(bin, [...(v ? ['-v', v] : []), ...(r ? ['-r', r] : []), '-o', raw, '-f', txt], { env: ENVT })
    else execFileSync(bin, [...(v ? ['-v', v] : []), ...(r ? ['-s', r] : []), '-w', raw, '-f', txt], { env: ENVT })
    execFileSync(FF, ['-y', '-v', 'error', '-i', raw, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', wav], { env: ENVT })
    const total = dur(wav), end = Math.min(total, activeEnd(wav)), words = spread(text, end)
    out.push({ file: `seg${nn(k)}.wav`, text, dur: +total.toFixed(3), words }); console.log(`seg${nn(k)}  ${words.length} words  ${total.toFixed(2)} s  (${mode}, times spread over the speech)`)
  }
  writeVoice(mode, out); process.exit(0)
}

// ---------- ElevenLabs
// per-film override: <film>/voice.cfg.json { "voice_id": "...", "settings": { ...voice_settings } }
const VCFG = existsSync(`${film}/voice.cfg.json`) ? JSON.parse(readFileSync(`${film}/voice.cfg.json`, 'utf8')) : {}
const VOICE_ID = VCFG.voice_id || CFG.eleven.voiceId || ''
const LANG = VCFG.language || String(FLANG).split(/[-_]/)[0]
if (!VOICE_ID && !flag('--dry')) { console.error('no ElevenLabs voice: set ELEVENLABS_VOICE_ID (.env) or "voice_id" in <film>/voice.cfg.json'); process.exit(2) }
const VSET = VCFG.settings || { stability: 0.5, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true, speed: 1.0 }
const CAP = 1900, CTX = 300, PER_CHAR = 0.4, BUDGET = +opt('--budget', 5500)
const split = (text) => {
  if (text.length <= CAP) return [text]
  const sents = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g), out = []; let buf = ''
  for (const s of sents) { if ((buf + s).length > CAP && buf) { out.push(buf.trim()); buf = '' } buf += s }
  if (buf.trim()) out.push(buf.trim())
  return out
}
const hash = (t) => createHash('sha1').update(t + '|' + VOICE_ID + (VCFG.settings ? '|' + JSON.stringify(VSET) : '')).digest('hex').slice(0, 8)
const allText = segs.join(' ')
const plan = segs.map((text, k) => {
  const parts = split(text).map((p, j) => ({ j, text: p, mp3: `${VD}/seg${nn(k)}_${hash(text)}_p${j}.mp3` }))
  return { k, text, parts, done: parts.every((p) => existsSync(p.mp3) && existsSync(p.mp3.replace(/\.mp3$/, '.json'))) }
})
const todo = plan.filter((s) => !s.done), chars = todo.reduce((a, s) => a + s.parts.reduce((b, p) => b + p.text.length, 0), 0)
const LEDGER = `${VD}/ledger.jsonl`
const spent = existsSync(LEDGER) ? readFileSync(LEDGER, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).reduce((a, x) => a + x.chars, 0) : 0
for (const s of plan) console.log(`seg${nn(s.k)}  parts ${s.parts.length}  chars ${s.text.length}  ${s.done ? 'exists (skipped)' : 'TO VOICE'}`)
console.log(`to voice: ${todo.length} segments, ${chars} chars = ${Math.round(chars * PER_CHAR)} credits; already spent (ledger) ${Math.round(spent * PER_CHAR)}; budget ${BUDGET}`)
if (flag('--dry')) process.exit(0)
if ((spent + chars) * PER_CHAR > BUDGET) { console.error(`budget: ${Math.round(spent * PER_CHAR)} spent + ${Math.round(chars * PER_CHAR)} > ${BUDGET} (raise with --budget N)`); process.exit(1) }

if (todo.length) {
  const key = elevenKey(); if (!key) { console.error('no ElevenLabs key: set ELEVENLABS_API_KEY or ELEVENLABS_KEY_FILE (.env)'); process.exit(2) }
  const H = { 'xi-api-key': key, 'Content-Type': 'application/json' }
  for (const s of todo) for (const p of s.parts) {
    if (existsSync(p.mp3) && existsSync(p.mp3.replace(/\.mp3$/, '.json'))) continue
    const at = allText.indexOf(p.text), prev = at > 0 ? allText.slice(Math.max(0, at - CTX), at) : undefined
    const body = { text: p.text, model_id: CFG.eleven.model, language_code: LANG, voice_settings: VSET }
    if (prev) body.previous_text = prev
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', headers: H, body: JSON.stringify(body) })
    if (!res.ok) { console.error(`voice seg${nn(s.k)} part${p.j}: ${res.status} ${(await res.text()).slice(0, 200)}`); process.exit(1) }
    const j = await res.json()
    writeFileSync(p.mp3, Buffer.from(j.audio_base64, 'base64')); writeFileSync(p.mp3.replace(/\.mp3$/, '.json'), JSON.stringify(j.alignment))
    appendFileSync(LEDGER, JSON.stringify({ t: new Date().toISOString(), seg: s.k, part: p.j, chars: p.text.length }) + '\n')
    console.log(`seg${nn(s.k)} part${p.j} voiced ${p.text.length} chars`)
  }
}
// mp3 parts -> segNN.wav (48 kHz mono), concatenated, word times offset per part
const out = []
for (const s of plan) {
  const wavs = [], words = []; let off = 0
  for (const p of s.parts) {
    const w = p.mp3.replace(/\.mp3$/, '.part.wav')
    execFileSync(FF, ['-y', '-v', 'error', '-i', p.mp3, '-ac', '1', '-ar', '48000', w], { env: ENVT })
    const al = JSON.parse(readFileSync(p.mp3.replace(/\.mp3$/, '.json'), 'utf8')); let cw = null
    al.characters.forEach((ch, i) => {
      if (/\s/.test(ch)) { if (cw) { words.push(cw); cw = null } return }
      if (!cw) cw = { w: '', s: +(off + al.character_start_times_seconds[i]).toFixed(3), e: 0 }
      cw.w += ch; cw.e = +(off + al.character_end_times_seconds[i]).toFixed(3)
    })
    if (cw) words.push(cw)
    wavs.push(w); off += dur(w)
  }
  const dest = `${VD}/seg${nn(s.k)}.wav`
  if (wavs.length === 1) execFileSync(FF, ['-y', '-v', 'error', '-i', wavs[0], '-c', 'copy', dest], { env: ENVT })
  else { const lst = `${TMP}/voice_concat.txt`; writeFileSync(lst, wavs.map((w) => `file '${w}'`).join('\n')); execFileSync(FF, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', dest], { env: ENVT }) }
  for (const w of wavs) rmSync(w, { force: true })
  out.push({ file: `seg${nn(s.k)}.wav`, text: s.text, dur: +dur(dest).toFixed(3), words })
}
writeVoice('eleven', out)
