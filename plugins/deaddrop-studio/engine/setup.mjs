// Checks what the film engine needs, fetches the renderer at its pinned commit, and says plainly what is missing.
//   node setup.mjs                 check everything; clone + install the renderer if it is not there yet
//   node setup.mjs --check         only report, change nothing
//   node setup.mjs --pip           also pip-install the missing Python packages into the Python it found
//   node setup.mjs --samples       also fetch the renderer's CC0 orchestral sample library (vsco2ce + vcsl, large download; needs sh)
//   node setup.mjs --headless-shell   install playwright's headless Chromium even when a system Chrome exists
// The renderer is lemo-opuscar (MIT, LemoLab): cloned from DDS_LEMO_REPO at DDS_LEMO_COMMIT into DDS_LEMO_DIR
// (default ~/.deaddrop-studio/lemo-opuscar; see .env.example). Nothing is written inside the installed plugin.
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, which, lemo, pyCmd } from './tools/config.mjs'
const A = process.argv.slice(2), has = (f) => A.includes(f), CHECK = has('--check'), WIN = process.platform === 'win32'
const rows = []; let bad = 0
const row = (state, what, info = '', fix = '') => { rows.push([state, what, info, fix]); if (state === 'MISSING') bad++ }
const run = (bin, args, o = {}) => spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 1 << 26, shell: WIN && /\.(cmd|bat)$|^npm$/i.test(bin), ...o })
const say = (s) => console.log(s)

// ---------------------------------------------------------------- node, git, ffmpeg
const nv = +process.versions.node.split('.')[0]
row(nv >= 20 ? 'OK' : 'MISSING', 'Node.js >= 20', process.version, 'install Node 20 or newer from https://nodejs.org')
const git = which('git'); row(git ? 'OK' : 'MISSING', 'git', git ?? '', 'install git (needed once, to fetch the renderer)')
if (CFG.ffmpeg && CFG.ffprobe) {
  const v = run(CFG.ffmpeg, ['-version']).stdout.split('\n')[0], enc = run(CFG.ffmpeg, ['-hide_banner', '-encoders']).stdout
  row(/libx264/.test(enc) ? 'OK' : 'MISSING', 'ffmpeg + ffprobe (with libx264)', v.slice(0, 60), 'install an ffmpeg build with libx264 (e.g. gyan.dev full build on Windows, brew install ffmpeg, apt install ffmpeg)')
} else row('MISSING', 'ffmpeg + ffprobe', 'not on PATH', 'install ffmpeg and put ffmpeg/ffprobe on PATH (or set DDS_FFMPEG / DDS_FFPROBE)')

// ---------------------------------------------------------------- python
const PY = pyCmd(); const PKG = [['numpy', 'numpy'], ['scipy', 'scipy'], ['soundfile', 'soundfile'], ['PIL', 'pillow']]
if (!PY) row('MISSING', 'Python 3', 'not found', 'install Python 3.9+ (or set DDS_PYTHON to its path)')
else {
  const probe = () => { const r = run(PY[0], [...PY.slice(1), '-c', `import importlib.util as u, sys; print(sys.version.split()[0]); print(' '.join(m for m in ${JSON.stringify(PKG.map((p) => p[0]).concat(['soxr']))} if u.find_spec(m) is None))`]); return r.status === 0 ? r.stdout.trim().split(/\r?\n/) : null }
  let pr = probe()
  if (!pr) row('MISSING', 'Python 3', PY.join(' ') + ' does not run', 'set DDS_PYTHON to a working python')
  else {
    let miss = (pr[1] ?? '').split(' ').filter(Boolean)
    const need = PKG.filter(([m]) => miss.includes(m)).map((p) => p[1])
    if (need.length && has('--pip') && !CHECK) { say(`pip install ${need.join(' ')} ...`); run(PY[0], [...PY.slice(1), '-m', 'pip', 'install', ...need], { stdio: 'inherit' }); pr = probe(); miss = (pr?.[1] ?? '').split(' ').filter(Boolean) }
    row('OK', 'Python 3', `${PY.join(' ')} (${pr[0]})`)
    const still = PKG.filter(([m]) => miss.includes(m)).map((p) => p[1])
    row(still.length ? 'MISSING' : 'OK', 'Python packages numpy scipy soundfile pillow', still.length ? 'missing: ' + still.join(' ') : 'all present', `${PY.join(' ')} -m pip install ${still.join(' ')}   (or: node setup.mjs --pip)`)
    row(miss.includes('soxr') ? 'OPTIONAL' : 'OK', 'Python soxr (only for the sample library)', miss.includes('soxr') ? 'absent: the score uses the built-in synth' : 'present', `${PY.join(' ')} -m pip install soxr`)
  }
}

// ---------------------------------------------------------------- the renderer (lemo-opuscar at the pinned commit)
let lemoOk = false
if (!existsSync(lemo('core/render/video.mjs'))) {
  if (CHECK || !git) row('MISSING', 'renderer (lemo-opuscar)', `not at ${CFG.lemoDir}`, 'node setup.mjs   (clones ' + CFG.lemoRepo + ')')
  else {
    mkdirSync(dirname(CFG.lemoDir), { recursive: true })
    say(`cloning ${CFG.lemoRepo} -> ${CFG.lemoDir}`)
    let r = run(git, ['clone', '--filter=blob:none', '--no-checkout', CFG.lemoRepo, CFG.lemoDir], { stdio: 'inherit' })
    if (r.status === 0) r = run(git, ['-C', CFG.lemoDir, 'checkout', '--detach', CFG.lemoCommit], { stdio: 'inherit' })
    if (r.status !== 0) row('MISSING', 'renderer (lemo-opuscar)', 'clone or checkout failed (see above)', `check the network, or clone ${CFG.lemoRepo} yourself into DDS_LEMO_DIR and check out ${CFG.lemoCommit}`)
  }
}
if (existsSync(lemo('core/render/video.mjs'))) {
  const head = git ? run(git, ['-C', CFG.lemoDir, 'rev-parse', 'HEAD']).stdout.trim() : '?'
  const pinned = head.startsWith(CFG.lemoCommit) || CFG.lemoCommit.startsWith(head)
  if (!pinned && !CHECK && git && has('--repin')) run(git, ['-C', CFG.lemoDir, 'checkout', '--detach', CFG.lemoCommit], { stdio: 'inherit' })
  row(pinned ? 'OK' : 'WARN', 'renderer commit', `${head.slice(0, 12)} (pinned ${CFG.lemoCommit.slice(0, 12)})`, pinned ? '' : 'node setup.mjs --repin   (checks out the pinned commit)')
  if (!existsSync(lemo('node_modules/playwright-core'))) {
    if (CHECK) row('MISSING', 'renderer node packages', 'not installed', 'node setup.mjs')
    else { say('npm install in the renderer ...'); const r = run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: CFG.lemoDir, stdio: 'inherit' })
      if (r.status !== 0) row('MISSING', 'renderer node packages', 'npm install failed', `cd "${CFG.lemoDir}" && npm install`) }
  }
  lemoOk = existsSync(lemo('node_modules/playwright-core'))
  if (lemoOk) row('OK', 'renderer (lemo-opuscar, MIT)', CFG.lemoDir)
}

// ---------------------------------------------------------------- browser
const shellDir = () => { const r = lemoOk ? run(process.execPath, [lemo('node_modules/playwright-core/cli.js'), 'install', '--dry-run', 'chromium-headless-shell'], { cwd: CFG.lemoDir }) : null; return r?.stdout ?? '' }
if (CFG.chrome && !has('--headless-shell')) row('OK', 'browser for rendering', CFG.chrome)
else if (!lemoOk) row('MISSING', 'browser for rendering', 'no Chrome/Chromium/Edge found and the renderer is not installed yet', 'install Chrome, or run node setup.mjs (it installs a headless Chromium)')
else {
  const info = shellDir(), m = /Install location:\s*(.+)/.exec(info), loc = m?.[1]?.trim()
  if (loc && existsSync(loc)) row('OK', 'browser for rendering', `playwright headless shell (${loc})`)
  else if (CHECK) row('MISSING', 'browser for rendering', CFG.chrome ? 'playwright headless shell not installed (--headless-shell)' : 'no system Chrome and no headless shell', 'node setup.mjs' + (CFG.chrome ? ' --headless-shell' : '   (or install Chrome, or set PLAYWRIGHT_CHROME)'))
  else { say('installing playwright chromium-headless-shell ...'); const r = run(process.execPath, [lemo('node_modules/playwright-core/cli.js'), 'install', 'chromium-headless-shell'], { cwd: CFG.lemoDir, stdio: 'inherit' })
    row(r.status === 0 ? 'OK' : 'MISSING', 'browser for rendering', r.status === 0 ? 'playwright headless shell installed' : 'install failed', 'install Chrome and set PLAYWRIGHT_CHROME in .env') }
}

// ---------------------------------------------------------------- optional: the sample library, voices
const idx = lemo('core/audio/instruments/index.json')
if (has('--samples') && !CHECK && lemoOk && !existsSync(idx)) {
  const sh = which('sh') || which('bash')
  if (!sh) row('WARN', 'sample library', 'needs sh (Git Bash on Windows) to run the renderer\'s tools/fetch.sh', '')
  else for (const lib of ['vsco2ce', 'vcsl']) run(sh, ['tools/fetch.sh', 'instruments', lib], { cwd: CFG.lemoDir, stdio: 'inherit' })
}
row(existsSync(idx) ? 'OK' : 'OPTIONAL', 'orchestral sample library (CC0)', existsSync(idx) ? 'installed' : 'absent: the score uses the built-in synth', 'node setup.mjs --samples')
row('OK', 'free voice: --voice silent', 'always available')
row(WIN ? 'OK' : 'OPTIONAL', 'free voice: --voice sapi', WIN ? 'Windows System.Speech' : 'Windows only')
if (process.platform === 'darwin') row(which('say') ? 'OK' : 'OPTIONAL', 'free voice: --voice say', which('say') ?? '')
row(which('espeak-ng') || which('espeak') ? 'OK' : 'OPTIONAL', 'free voice: --voice espeak', which('espeak-ng') || which('espeak') || 'espeak-ng not on PATH', 'install espeak-ng')
row(CFG.eleven.keySet && CFG.eleven.voiceId ? 'OK' : 'OPTIONAL', 'paid voice: --voice eleven', `key ${CFG.eleven.keySet ? 'set' : 'unset'}, voice id ${CFG.eleven.voiceId ? 'set' : 'unset'}`, 'set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env')

// ---------------------------------------------------------------- report
say('\ndeaddrop-studio engine setup' + (CHECK ? ' (check only)' : ''))
for (const [s, w, i, f] of rows) { say(`  ${s.padEnd(8)} ${w}${i ? '  -  ' + i : ''}`); if (s !== 'OK' && f) say(`           fix: ${f}`) }
say(`\n  temp dir  ${CFG.tmp}\n  config    ${CFG.envFile ?? '(no .env; defaults and environment only)'}`)
say(bad ? `\n${bad} required item(s) missing.` : '\nReady. Next: node films/example/make_footage.mjs && node tools/make.mjs films/example')
process.exit(bad ? 1 : 0)
