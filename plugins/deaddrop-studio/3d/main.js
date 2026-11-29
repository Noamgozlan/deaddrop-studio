// The page the renderer drives (lemo-opuscar's core/render/still.mjs and video.mjs): it sets window.DUR, window.render(t) and window.READY.
//   ?scene=carpark   which folder under examples/ (its scene.js exports makeScene, its shots.js exports SHOTS)
//   ?shot=still|move the shot to play; other keys are passed to the shot (v=night, cam=window, fov=20, ...)
//   ?pr=1.5          pixel ratio of the 3D render (1 for drafts); ?overlay=0 hides the 2D marks
// The 3D world renders into an offscreen WebGL canvas; each frame is copied onto the visible 2D canvas and the marks are drawn over it.
import * as THREE from 'three'
const WANT = '186'
if (THREE.REVISION !== WANT) throw new Error(`three r${THREE.REVISION} loaded, r${WANT} expected: run npm install in this folder (the importmap points at ./node_modules/three)`)
const Q = new URLSearchParams(location.search)
const name = Q.get('scene') ?? 'carpark'
if (!/^[a-z0-9_-]+$/i.test(name)) throw new Error('bad scene name')
const { makeScene } = await import(`./examples/${name}/scene.js`)
const { SHOTS } = await import(`./examples/${name}/shots.js`)
const shot = SHOTS[Q.get('shot') ?? 'still']; if (!shot) throw new Error(`no shot "${Q.get('shot')}" in examples/${name}/shots.js`)
const view = document.getElementById('c'), g = view.getContext('2d'), W = view.width, H = view.height
const c3 = document.createElement('canvas'); c3.width = W; c3.height = H
const world = await makeScene({ canvas: c3, W, H, pr: +(Q.get('pr') ?? 1.5) })
const clamp = (x) => Math.min(1, Math.max(0, x))
window.DUR = shot.dur
window.render = async (t) => {
  const u = clamp(t / shot.dur)
  world.render({ ...shot.at(u, t, Q), t, frame: Math.round(t * 30) })
  g.drawImage(c3, 0, 0, W, H)
  if (shot.overlay && Q.get('overlay') !== '0') shot.overlay(g, world, u, t, Q)
}
await window.render(0)
window.READY = true
