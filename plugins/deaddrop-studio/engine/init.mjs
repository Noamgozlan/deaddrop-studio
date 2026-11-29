// Copies the film engine into your own project folder, so films, renders and settings live there and nothing is ever
// written inside the installed plugin.
//   node <plugin>/engine/init.mjs <project-dir> [--force]
// Copies: kit/ tools/ tests/ films/_template films/example (English) films/example-he (Hebrew) (sources only) setup.mjs README.md SPEC.md shots.schema.json
// .env.example THIRD_PARTY.md docs/ (the README's stills), the plugin's 3D toolkit (../3d -> <project>/3d, sources only), and writes a .gitignore. --force overwrites engine files in an existing project
// (your films/<name> folders, other than _template, example and example-he, and your .env are never touched).
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const SRC = dirname(fileURLToPath(import.meta.url))
const a = process.argv.slice(2), FORCE = a.includes('--force'), dst0 = a.find((x) => !x.startsWith('--'))
if (!dst0) { console.error('usage: node init.mjs <project-dir> [--force]'); process.exit(2) }
const DST = resolve(dst0)
const rel = relative(SRC, DST); if (!rel || (!rel.startsWith('..') && !rel.includes(':'))) { console.error('the project dir must be outside the engine folder'); process.exit(2) }
if (existsSync(join(DST, 'kit', 'engine.js')) && !FORCE) { console.error(`${DST} already has an engine (kit/engine.js). Re-run with --force to update the engine files.`); process.exit(1) }
mkdirSync(DST, { recursive: true })
// never copied: renders, build products, caches, generated footage, secrets
const SKIP = new Set(['node_modules', '__pycache__', '.env']), FILMSKIP = new Set(['out', 'qa', 'stills', 'voice', 'footage', 'kit'])
const SKIPFILE = /^(data\.json|gallery_data\.json|index\.html)$/
const filter = (src) => { const r = relative(SRC, src); if (!r) return true; const parts = r.split(sep), base = parts.at(-1)
  if (parts.some((p) => SKIP.has(p))) return false
  if ((parts[0] === 'films' || parts[0] === 'tests') && parts.slice(1).some((p) => FILMSKIP.has(p))) return false   // a film's renders and copies
  if (parts[0] === 'films' && parts.length >= 3 && SKIPFILE.test(base)) return false           // a film's build products
  return true }
const items = ['kit', 'tools', 'tests', 'films/_template', 'films/example', 'films/example-he', 'setup.mjs', 'init.mjs', 'README.md', 'SPEC.md', 'shots.schema.json', '.env.example', 'THIRD_PARTY.md', 'docs']
for (const it of items) { const s = join(SRC, it); if (!existsSync(s)) continue; cpSync(s, join(DST, it), { recursive: true, filter, force: true }) }
// the 3D toolkit next to the engine in the plugin (tools/make3d.mjs renders from <project>/3d; node_modules and renders stay out)
const T3 = join(SRC, '..', '3d'); if (existsSync(join(T3, 'main.js'))) cpSync(T3, join(DST, '3d'), { recursive: true, force: true, filter: (s) => !relative(T3, s).split(sep).some((p) => ['node_modules', 'stills', 'grade', '.git'].includes(p)) })
const gi = join(DST, '.gitignore')
if (!existsSync(gi)) writeFileSync(gi, ['# film engine: build products, renders, generated footage, secrets', '.env', 'films/*/out/', 'films/*/qa/', 'films/*/stills/', 'films/*/voice/', 'films/*/data.json', 'films/*/gallery_data.json',
  'films/*/index.html', 'films/*/kit/', 'films/*/footage/', '3d/node_modules/', '3d/grade/', '__pycache__/', ''].join('\n'))
const n = (d) => readdirSync(d, { recursive: true }).filter((f) => statSync(join(d, f)).isFile()).length
console.log(`engine copied to ${DST} (${n(DST)} files)`)
console.log(`next:\n  cd "${DST}"\n  cp .env.example .env        (optional: edit paths / keys)\n  node setup.mjs              (checks tools, fetches the renderer)\n  node films/example/make_footage.mjs   (renders the example's 3D shots, a few minutes)\n  node tools/make.mjs films/example`)
