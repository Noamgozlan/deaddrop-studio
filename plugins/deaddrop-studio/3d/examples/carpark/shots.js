// The example's shots, written the way the films write them: each shot is a duration plus a pure function
//   at(u, t, q) -> the world state for this frame      (u = 0..1 progress through the shot, t = seconds, q = URL query)
// and an optional overlay(g, W, u, t, q) that draws marks on the 2D frame over the 3D picture, placed with W.project().
// Nothing is remembered between frames, so the renderer can split a shot across workers and render frames in any order.
import { lerp, clamp, ss } from '../../lib/pipeline.js'
import { FOCUS, CAMS } from './scene.js'
const mix3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u))
const eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)   // ease in-out cubic
const num = (q, k, d) => (q.get(k) != null ? +q.get(k) : d)

// white corner brackets around a point in the world (rx, ry: half size in metres), fading in with a
function bracketAround(g, W, p3, rx, ry, a) {
  if (a <= 0.001) return
  const c = W.project(p3), e = W.project([p3[0] + rx, p3[1] + ry, p3[2]]); if (c[2] > 1 || e[2] > 1) return   // behind the camera
  const w = Math.max(Math.abs(e[0] - c[0]) * 2, 40), h = Math.max(Math.abs(e[1] - c[1]) * 2, 30), L = Math.max(12, Math.min(36, h * 0.25))
  g.save(); g.globalAlpha = a; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 6
  for (const [px, py, dx, dy] of [[c[0] - w / 2, c[1] - h / 2, 1, 1], [c[0] + w / 2, c[1] - h / 2, -1, 1], [c[0] - w / 2, c[1] + h / 2, 1, -1], [c[0] + w / 2, c[1] + h / 2, -1, -1]]) { g.beginPath(); g.moveTo(px + dx * L, py); g.lineTo(px, py); g.lineTo(px, py + dy * L); g.stroke() }
  g.restore()
}
// a small label bottom-left: every reconstruction should say on screen that it is one
function tag(g, text, a = 1) { g.save(); g.globalAlpha = a; g.font = '600 26px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 8; g.fillText(text, 64, 1080 - 64); g.restore() }

export const SHOTS = {
  // one frame, the look test: ?v=night|day|dusk|morning &cam=window|window2|kerb &fov=20 &var=0 &cones=1
  still: { dur: 2,
    at: (u, t, q) => ({ light: q.get('v') ?? 'night', cam: q.get('cam') ?? 'window', fov: num(q, 'fov', 20), var: num(q, 'var', 0), cones: q.get('cones') === '1' }) },
  // the camera move: a slow crane down and push in on the hero car while one car drives through the aisle in front of it;
  // brackets lock onto the hero car in the second half. 4 s; every value is an eased function of u.
  move: { dur: 4,
    at: (u, t, q) => {
      const k = eio(u)
      return { light: q.get('v') ?? 'night', pos: mix3([-20, 23, 46.4], [-8, 13, 34], k), look: mix3([FOCUS[0], FOCUS[1] + 1.2, FOCUS[2]], FOCUS, k), fov: lerp(22, 12.5, k), breath: 0.6, fill: 0.5,   // fill 0.5 leaves pool cars free for the passing car
        // the passing car: enters from the east along the aisle, leaves to the west; it is a pool car the layout left unused
        anim: ({ pool, drive }) => { const c = pool.find((p) => !p.visible); if (c) drive(c, [[30, -27.5], [12, -27.5], [-6, -27.5], [-30, -27.5]], clamp((u - 0.05) / 0.85)) } }
    },
    overlay: (g, W, u) => { bracketAround(g, W, [FOCUS[0], FOCUS[1], FOCUS[2] - 2.3], 1.2, 1.1, ss(clamp((u - 0.55) / 0.2))); tag(g, 'EXAMPLE SCENE · FICTIONAL PLACE', 0.9) } },
  // people on the pavement from the kerb camera at eye height: two walkers (gait phase from distance, no sliding feet), one standing
  walkers: { dur: 4,
    at: (u, t, q) => { const d = 1.3 * t   // metres walked at 1.3 m/s
      return { light: q.get('v') ?? 'night', pos: [16, 1.62, -30.5], look: [2, 1.2, -39.5], fov: 28, breath: 0.4, var: 2,
        people: [{ x: 8 - d, z: -39.8, head: -Math.PI / 2, walk: d / 1.45 }, { x: -6 + d * 0.9, z: -40.6, head: Math.PI / 2, walk: d * 0.9 / 1.45 + 0.3, carry: true }, { x: 3.5, z: -42.3, head: Math.PI, stand: t }] } } },
}
export { CAMS }
