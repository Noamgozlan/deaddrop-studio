// The one place that knows where things are. Every tool reads its paths from here (node) or from the environment this
// module exports to child processes (python: tools/config.py reads the same keys).
//
// Order for every key: the process environment, then the project's .env file (KEY=value lines), then auto-detection.
// The project root is the folder that holds tools/ (the copy made by init.mjs). Nothing is ever written inside the plugin.
//
//   node tools/config.mjs          print the resolved values (no secrets: keys show as set/unset)
//   node tools/config.mjs --json   the same as JSON
import { existsSync, readFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve, delimiter } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir, tmpdir, platform } from 'node:os'
import { spawnSync } from 'node:child_process'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const LEMO_REPO_DEFAULT = 'https://github.com/lemomo-ai/lemo-opuscar.git'
export const LEMO_COMMIT_DEFAULT = 'bebbbe1aa92a3cb4bb6f83500e61b23a17d1aa00'
const WIN = platform() === 'win32', MAC = platform() === 'darwin'

// ---------------------------------------------------------------- .env
function readEnvFile(p) {
  const out = {}; if (!p || !existsSync(p)) return out
  for (const raw of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l.startsWith('#')) continue
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(l); if (!m) continue
    let v = m[2].trim(); if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    out[m[1]] = v
  }
  return out
}
const ENVFILE = process.env.DDS_ENV_FILE || [join(ROOT, '.env'), join(process.cwd(), '.env')].find((p) => existsSync(p))
const FILE = readEnvFile(ENVFILE)
export const get = (k, d = undefined) => (process.env[k] != null && process.env[k] !== '' ? process.env[k] : FILE[k] != null && FILE[k] !== '' ? FILE[k] : d)

// ---------------------------------------------------------------- detection helpers
export function which(cmd) {
  const exts = WIN ? (process.env.PATHEXT || '.EXE;.CMD;.BAT').split(';').map((e) => e.toLowerCase()) : ['']
  const names = WIN && !/\.[a-z0-9]+$/i.test(cmd) ? exts.map((e) => cmd + e) : [cmd]
  for (const d of (process.env.PATH || '').split(delimiter)) { if (!d) continue; for (const n of names) { const p = join(d, n); if (existsSync(p)) return p } }
  return null
}
function detectChrome() {
  const c = []
  if (WIN) { const pf = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
    for (const b of pf) c.push(join(b, 'Google/Chrome/Application/chrome.exe'), join(b, 'Chromium/Application/chrome.exe'), join(b, 'Microsoft/Edge/Application/msedge.exe')) }
  else if (MAC) c.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', join(homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge')
  else for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) { const p = which(n); if (p) c.push(p) }
  return c.find((p) => existsSync(p)) || null
}
function detectPython() {
  const cands = WIN ? ['python', 'py', 'python3'] : ['python3', 'python']
  for (const n of cands) { const p = which(n); if (!p) continue
    if (WIN && /WindowsApps/i.test(p)) continue                    // the Microsoft Store stub that opens the store instead of running
    const r = spawnSync(p, [...(n === 'py' ? ['-3'] : []), '-c', 'import sys; print(sys.version_info[0])'], { encoding: 'utf8' })
    if (r.status === 0 && r.stdout.trim() === '3') return p }
  return null
}

// ---------------------------------------------------------------- the resolved config
const home = (p) => (p && /^~([\/]|$)/.test(p) ? join(homedir(), p.slice(1)) : p)
const lemoDir = resolve(home(get('DDS_LEMO_DIR', join(homedir(), '.deaddrop-studio', 'lemo-opuscar'))))
export const CFG = {
  root: ROOT,
  envFile: ENVFILE ?? null,
  lemoDir,
  lemoRepo: get('DDS_LEMO_REPO', LEMO_REPO_DEFAULT),
  lemoCommit: get('DDS_LEMO_COMMIT', LEMO_COMMIT_DEFAULT),
  chrome: get('PLAYWRIGHT_CHROME') || get('DDS_CHROME') || detectChrome(),   // null = playwright's own headless shell (setup installs it)
  tmp: resolve(home(get('DDS_TMP', join(tmpdir(), 'deaddrop-studio')))),
  python: get('DDS_PYTHON') || detectPython(),
  ffmpeg: get('DDS_FFMPEG', which('ffmpeg') ? 'ffmpeg' : null),
  ffprobe: get('DDS_FFPROBE', which('ffprobe') ? 'ffprobe' : null),
  workers: +get('DDS_WORKERS', 4),
  eleven: { keySet: !!(get('ELEVENLABS_API_KEY') || get('ELEVENLABS_KEY_FILE')), voiceId: get('ELEVENLABS_VOICE_ID') || null, model: get('ELEVENLABS_MODEL', 'eleven_v4') },
}
// the ElevenLabs key: read only when a tool is about to spend credits; never printed
export function elevenKey() {
  const k = get('ELEVENLABS_API_KEY'); if (k) return k.trim()
  const f = get('ELEVENLABS_KEY_FILE'); if (f && existsSync(f)) return readFileSync(f, 'utf8').trim()
  return null
}
export const lemo = (...p) => join(CFG.lemoDir, ...p)
export const lemoReady = () => existsSync(lemo('core/render/video.mjs')) && existsSync(lemo('node_modules/playwright-core'))
export function tmpDir(...p) { const d = join(CFG.tmp, ...p); mkdirSync(d, { recursive: true }); return d }
// the environment every child process gets (python tools read DDS_* from here; TEMP/TMP keep temp files in one place)
export function childEnv(extra = {}, { keepKey = false } = {}) {
  const t = tmpDir(); const e = { ...process.env, ...FILE, DDS_ROOT: ROOT, DDS_LEMO_DIR: CFG.lemoDir, DDS_TMP: t, TEMP: t, TMP: t, TMPDIR: t, PYTHONIOENCODING: 'utf-8', ...extra }
  if (CFG.chrome) e.PLAYWRIGHT_CHROME = CFG.chrome; else delete e.PLAYWRIGHT_CHROME
  if (!keepKey) delete e.ELEVENLABS_API_KEY                        // only the voice step gets the key (make.mjs passes keepKey)
  return e
}
export function pyCmd() { if (!CFG.python) return null; return /(^|[\\/])py(\.exe)?$/i.test(CFG.python) ? [CFG.python, '-3'] : [CFG.python] }
export function need(what) {
  const miss = []
  if (what.includes('ffmpeg') && (!CFG.ffmpeg || !CFG.ffprobe)) miss.push('ffmpeg/ffprobe on PATH (or DDS_FFMPEG / DDS_FFPROBE)')
  if (what.includes('python') && !CFG.python) miss.push('Python 3 (or DDS_PYTHON)')
  if (what.includes('lemo') && !lemoReady()) miss.push(`the renderer at ${CFG.lemoDir} (run: node setup.mjs)`)
  if (miss.length) { console.error('missing: ' + miss.join('; ')); process.exit(2) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const show = { ...CFG, eleven: { key: CFG.eleven.keySet ? 'set' : 'unset', voiceId: CFG.eleven.voiceId ? 'set' : 'unset', model: CFG.eleven.model }, lemoReady: lemoReady() }
  if (process.argv.includes('--json')) console.log(JSON.stringify(show, null, 1))
  else for (const [k, v] of Object.entries(show)) console.log(k.padEnd(11), typeof v === 'object' && v ? JSON.stringify(v) : String(v))
}
