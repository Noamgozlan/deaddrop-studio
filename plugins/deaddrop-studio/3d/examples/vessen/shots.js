// Shots for the film engine's English example ("vessen", films/example): six short moves over the fictional car park, rendered
// at 30 fps and imported into a film with the engine's tools/clip.mjs. Same contract as examples/carpark/shots.js:
//   at(u, t, q) -> world state (u = 0..1 through the shot), overlay(g, W, u, t, q) -> 2D marks placed with W.project().
// No text is drawn here: the film engine adds its own labels in the film's language (the reconstruction mark, the operator's screen).
// The one overlay is a tracking bracket that turns amber when it locks: smooth, no per-frame jitter (it must pass the flicker test).
import { lerp, clamp, ss } from '../../lib/pipeline.js'
import { FOCUS, CAMS, ENTRANCE, HERO_BAY } from './scene.js'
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
// the walker of the last shot: leaves the hero car's side and walks east along the aisle (1.3 m/s)
const walker = (t) => { const d = 1.3 * t; return { x: HERO_BAY + 1.6 + d, z: -29.4, head: Math.PI / 2, walk: d / 1.45 } }

export const SHOTS = {
  // the cold open: night, a long lens already close and pushing in; the bracket is on the car from the first frame and locks at 1 s
  e_lock: { dur: 7,
    at: (u) => { const k = eio(u); return { light: 'night', pos: mix3([11, 24.5, 40], [9.5, 19, 27], k), look: mix3([FOCUS[0] - 1, FOCUS[1] + 0.5, FOCUS[2]], FOCUS, k), fov: lerp(10, 7.5, k), breath: 0.35, var: 7 } },
    overlay: (g, W, u) => bracket(g, W, HERO, 1.25, 1.1, u, 1, 0.15) },
  // the arrival: night, high from the east; one car comes up the aisle from the west and passes the hero car's row
  e_arrive: { dur: 5,
    at: (u) => { const k = eio(u); return { light: 'night', pos: mix3([34, 22, 8], [26, 18, 2], k), look: mix3([-2, 0.6, -27], [6, 0.6, -28], k), fov: lerp(30, 24, k), breath: 0.5, var: 5, fill: 0.5,
      anim: ({ pool, drive }) => { const c = pool.find((p) => !p.visible); if (c) drive(c, [[-34, -27.5], [-14, -27.5], [6, -27.5], [30, -27.5]], clamp((u - 0.02) / 0.92)) } } } },
  // the man: night, from the far window on a long lens; a figure leaves the hero car and the bracket locks on him at u = 0.45
  e_walk: { dur: 6,
    at: (u, t) => { const k = eio(u), p = walker(t); return { light: 'night', pos: mix3([-12, 21, 45], [-10, 19.5, 42], k), look: [p.x, 1.0, p.z], fov: lerp(8.5, 7, k), breath: 0.3, var: 7, people: [p] } },
    overlay: (g, W, u, t) => { const p = walker(t); bracket(g, W, [p.x, 0.95, p.z], 0.45, 0.95, u, ss(clamp((u - 0.08) / 0.12)), 0.45) } },
  // dusk at the entrance: eye height from the kerb, one small figure crossing the far pavement the other way
  e_dusk: { dur: 5,
    at: (u, t) => { const k = eio(u), d = 1.3 * t; return { light: 'dusk', pos: mix3([32, 1.62, -22], [30, 1.62, -26], k), look: [ENTRANCE[0] + 4, 1.6, ENTRANCE[2] + 8], fov: lerp(20, 16, k), breath: 0.4, var: 6,
      people: [{ x: -2 + d, z: -40.4, head: Math.PI / 2, walk: d / 1.45 }] } } },
  // by day: the car park from the second window, a slow sideways move (a light beat between the night shots)
  e_day: { dur: 4,
    at: (u) => { const k = eio(u); return { light: 'day', pos: mix3(CAMS.window2, [18, 25, 44], k), look: mix3([FOCUS[0] + 3, FOCUS[1], FOCUS[2]], FOCUS, k), fov: 17, breath: 0.3, var: 8 } } },
  // morning, the whole car park from high in the west, drifting
  e_wide: { dur: 5,
    at: (u) => { const k = eio(u); return { light: 'morning', pos: mix3([-34, 44, 58], [-14, 42, 62], k), look: mix3([-2, 0, -16], [2, 0, -18], k), fov: 34, breath: 0.25, var: 9 } } },
}
export { CAMS }
