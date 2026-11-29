// The Hebrew example film's pictures: five shots of the fictional car park, rendered from the plugin's 3D toolkit (3d/examples/stakeout)
// and imported as footage marked "3d" (reconstructions). No third-party footage, photos, map tiles or assets.
//   node films/example-he/make_footage.mjs [film-dir] [--3d <plugin>/3d] [--pr 1.5] [--force]
// It runs tools/make3d.mjs (see there: the toolkit is copied to the temp dir, `npm install` and tools/lut.py run there once).
// Time: about 1 to 2 minutes per shot on a desktop GPU at --pr 1.5 (software WebGL is much slower).
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
const HERE = dirname(fileURLToPath(import.meta.url)), a = process.argv.slice(2)
const film = resolve(a[0] && !a[0].startsWith('--') ? a[0] : HERE), pass = a.filter((x, i) => x.startsWith('--') || (i > 0 && a[i - 1].startsWith('--') && !['--force'].includes(a[i - 1])))
const r = spawnSync(process.execPath, [join(HERE, '../../tools/make3d.mjs'), film, '--scene', 'stakeout', '--shots', 's_lock,s_arrive,s_day,s_dusk,s_wide', ...pass], { stdio: 'inherit' })
process.exit(r.status ?? 1)
