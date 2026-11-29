// Stills of one or more moments without rendering the film (the renderer's still.mjs with this project's config).
//   node tools/still.mjs <film> <t> [<t> ...] [--q "shot=s07&nograin=1"] [--out dir] [--range a:b:step]
// Default out: <film>/stills/t_<t>.jpg
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { CFG, childEnv, lemo, need } from './config.mjs'
const a = process.argv.slice(2); if (!a[0]) { console.error('usage: node tools/still.mjs <film> <t> [<t> ...] [--q k=v] [--out dir] [--range a:b:step]'); process.exit(2) }
need(['lemo'])
const io = a.indexOf('--out'); if (io >= 0) a[io + 1] = resolve(a[io + 1])
const r = spawnSync(process.execPath, [lemo('core/render/still.mjs'), resolve(a[0]), ...a.slice(1)], { env: childEnv(), cwd: CFG.lemoDir, stdio: 'inherit' })
process.exit(r.status ?? 1)
