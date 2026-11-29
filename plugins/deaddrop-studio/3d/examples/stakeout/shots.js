// Shots for the film engine's example ("stakeout"): five short moves over the fictional car park, rendered at 30 fps and
// imported into a film with the engine's tools/clip.mjs. Same contract as examples/carpark/shots.js:
//   at(u, t, q) -> world state (u = 0..1 through the shot), overlay(g, W, u, t, q) -> 2D marks placed with W.project().
// No text is drawn here: the film engine adds its own Hebrew labels (the reconstruction mark, the operator's screen).
// The one overlay is a tracking bracket that turns amber when it locks: smooth, no per-frame jitter (it must pass the flicker test).
import { lerp, clamp, ss } from '../../lib/pipeline.js'
import { FOCUS, CAMS, ENTRANCE } from './scene.js'
const mix3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u))
const eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
const eo = (u) => 1 - Math.pow(1 - u, 3)
const AMBER = '#FFB020'

// corner brackets around a world point (rx, ry: half size in metres); white while searching, amber after `lock` (u), scaling 1.5 -> 1 on the lock
function bracket(g, W, p3, rx, ry, u, a, lock) {
  if (a <= 0.001) return
  const c = W.project(p3), e = W.project([p3[0] + rx, p3[1] + ry, p3[2]]); if (c[2] > 1 || e[2] > 1) return
  const locked = u >= lock, k = locked ? eo(clamp((u - lock) / 0.06)) : 0, sc = locked ? lerp(1.5, 1, k) : 1
  const w = Math.max(Math.abs(e[0] - c[0]) * 2, 40) * sc, h = Math.max(Math.abs(e[1] - c[1]) * 2, 30) * sc, L = Math.max(12, Math.min(30, h * 0.25))
  g.save(); g.globalAlpha = a; g.strokeStyle = locked ? AMBER : 'rgba(237,241,244,0.92)'; g.lineWidth = locked ? 3 : 2; g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 5
  const x0 = Math.round(c[0] - w / 2) + 0.5, x1 = Math.round(c[0] + w / 2) + 0.5, y0 = Math.round(c[1] - h / 2) + 0.5, y1 = Math.round(c[1] + h / 2) + 0.5
  g.beginPath(); for (const [px, py, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(px + dx * L, py); g.lineTo(px, py); g.lineTo(px, py + dy * L) }
  g.stroke(); g.restore()
}
const HERO = [FOCUS[0], FOCUS[1], FOCUS[2] - 2.3]

export const SHOTS = {
  // the lock: night, from the far block, a long lens pushing in on the hero car; the bracket finds it and locks amber at u = 0.55
  s_lock: { dur: 6,
    at: (u) => { const k = eio(u); return { light: 'night', pos: mix3(CAMS.window2, [10, 21, 30], k), look: mix3([FOCUS[0] - 2, FOCUS[1] + 0.8, FOCUS[2]], FOCUS, k), fov: lerp(13, 8.5, k), breath: 0.35, var: 0 } },
    overlay: (g, W, u) => bracket(g, W, HERO, 1.25, 1.1, u, ss(clamp((u - 0.12) / 0.15)), 0.55) },
  // the arrival: night, high and wide; one car comes down the aisle from the east and leaves to the west
  s_arrive: { dur: 5,
    at: (u) => { const k = eio(u); return { light: 'night', pos: mix3([-6, 24, 44], [-2, 19, 36], k), look: mix3([4, 0.6, -24], [-2, 0.6, -27], k), fov: lerp(30, 22, k), breath: 0.5, var: 3, fill: 0.5,
      anim: ({ pool, drive }) => { const c = pool.find((p) => !p.visible); if (c) drive(c, [[34, -27.5], [14, -27.5], [-6, -27.5], [-30, -27.5]], clamp((u - 0.02) / 0.9)) } } } },
  // by day: the same car park from the first window, a slow sideways move (a light beat between the night shots)
  s_day: { dur: 4,
    at: (u) => { const k = eio(u); return { light: 'day', pos: mix3(CAMS.window, [-9, 20.6, 46.3], k), look: mix3([FOCUS[0] - 3, FOCUS[1], FOCUS[2]], FOCUS, k), fov: 19, breath: 0.3, var: 1 } } },
  // dusk at the entrance: eye height from the kerb, one small figure crossing the far pavement (kept far: up close they read as mannequins)
  s_dusk: { dur: 5,
    at: (u, t) => { const k = eio(u), d = 1.3 * t; return { light: 'dusk', pos: mix3(CAMS.kerb, [32, 1.62, -25], k), look: [ENTRANCE[0], 1.6, ENTRANCE[2] + 8], fov: lerp(22, 17, k), breath: 0.4, var: 2,
      people: [{ x: 12 - d, z: -40.2, head: -Math.PI / 2, walk: d / 1.45 }] } } },
  // morning, the whole car park from high up, drifting sideways
  s_wide: { dur: 5,
    at: (u) => { const k = eio(u); return { light: 'morning', pos: mix3([34, 42, 62], [12, 40, 62], k), look: mix3([4, 0, -14], [0, 0, -16], k), fov: 34, breath: 0.25, var: 4 } } },
}
export { CAMS }
