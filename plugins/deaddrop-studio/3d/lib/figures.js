// Articulated figures: capsule limbs with hip, knee, shoulder and elbow joints and a real walk cycle. Small in frame, seen through a
// long lens, a thermal look or a night grade, they read as people moving; up close they are deliberately abstract (no faces).
// Every pose is a function of a phase or a time, so a figure can be posed for any frame on its own.
//
//   const f = makeFigure({ look: 'plain' })    // or look: 'thermal' (unlit greys: hot head and hands, cooler clothes)
//   scene.add(f)
//   f.position.set(x, 0, z); f.rotation.y = heading
//   f.userData.walk(distance / 1.45)           // gait phase from distance walked: no sliding feet (1.45 m per cycle)
//   f.userData.stand(t); f.userData.work(t, crouch 0..1); f.userData.carry(true)
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function makeFigure({ look = 'plain', scale = 1, pack = false, colors = {} } = {}) {
  const mat = look === 'thermal'
    ? (v) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v) })
    : (v, c) => new THREE.MeshStandardMaterial({ color: c ?? new THREE.Color(v, v, v), roughness: 0.85 })
  const hot = mat(0.92, colors.skin), warm = mat(0.78, colors.clothes), cool = mat(0.55, colors.bag), cold = mat(0.34, colors.load)
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body)
  const cap = (r, l, m) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m); x.castShadow = true; return x }
  const torso = cap(0.19, 0.42, warm); torso.position.y = 1.22; torso.scale.set(1.15, 1, 0.75); body.add(torso)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), hot); head.position.y = 1.66; head.scale.set(0.92, 1.08, 1); head.castShadow = true; body.add(head)
  const neck = cap(0.05, 0.06, hot); neck.position.y = 1.53; body.add(neck)
  const bag = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.42, 0.2, 2, 0.05), cool); bag.position.set(0, 1.25, -0.2); bag.visible = pack; body.add(bag)
  // a limb: a joint group at (x, y) holding the upper segment and a second joint (knee or elbow) holding the lower one
  const limb = (x, y, upper, lower, m) => { const j = new THREE.Group(); j.position.set(x, y, 0); const a = cap(upper[0], upper[1], m); a.position.y = -upper[1] / 2 - upper[0]; j.add(a); const k = new THREE.Group(); k.position.y = -upper[1] - upper[0] * 2; j.add(k); const b = cap(lower[0], lower[1], m); b.position.y = -lower[1] / 2 - lower[0]; k.add(b); body.add(j); return [j, k] }
  const [hl, kl] = limb(-0.1, 0.95, [0.075, 0.32], [0.06, 0.32], warm), [hr, kr] = limb(0.1, 0.95, [0.075, 0.32], [0.06, 0.32], warm)
  const [sl, el] = limb(-0.24, 1.42, [0.05, 0.24], [0.045, 0.22], warm), [sr, er] = limb(0.24, 1.42, [0.05, 0.24], [0.045, 0.22], warm)
  // a holdall carried in one hand
  const duffel = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.32, 0.3, 2, 0.1), cold); duffel.position.set(0.3, 0.62, 0); duffel.visible = false; body.add(duffel)
  root.scale.setScalar(scale)
  const P = root.userData
  // walking: ph = gait phase in cycles (use distance / stride length), speed scales the swing
  P.walk = (ph, speed = 1) => { const a = ph * Math.PI * 2; const s = 0.42 * speed
    hl.rotation.x = Math.sin(a) * s; hr.rotation.x = -Math.sin(a) * s
    kl.rotation.x = -Math.max(0, Math.sin(a + 1.1)) * 0.9 * speed; kr.rotation.x = -Math.max(0, Math.sin(a + Math.PI + 1.1)) * 0.9 * speed
    sl.rotation.x = -Math.sin(a) * 0.5 * speed; sr.rotation.x = duffel.visible ? 0.05 : Math.sin(a) * 0.5 * speed; el.rotation.x = -0.35 - 0.15 * speed; er.rotation.x = duffel.visible ? -0.05 : -0.35 - 0.15 * speed
    body.position.y = Math.abs(Math.cos(a)) * 0.045 * speed; body.rotation.x = 0.06 * speed; body.rotation.z = Math.sin(a) * 0.025 + (duffel.visible ? -0.06 : 0); body.rotation.y = 0 }
  // working at something in front: arms forward and nearly still, a slight weight shift; crouch 0..1
  P.work = (t, crouch = 0) => { hl.rotation.x = -0.15 - crouch * 1.1; hr.rotation.x = 0.1 - crouch * 0.9; kl.rotation.x = crouch * 2.0; kr.rotation.x = crouch * 1.6; sl.rotation.x = -1.15 + Math.sin(t * 1.3) * 0.04; sr.rotation.x = -1.0 + Math.sin(t * 1.1 + 1) * 0.05; el.rotation.x = -0.6; er.rotation.x = -0.7; body.position.y = -crouch * 0.42; body.rotation.x = 0.25 + crouch * 0.2; body.rotation.z = Math.sin(t * 0.7) * 0.02; body.rotation.y = 0 }
  // standing: a slow look around
  P.stand = (t) => { hl.rotation.x = hr.rotation.x = 0; kl.rotation.x = kr.rotation.x = 0; sl.rotation.x = 0.05; sr.rotation.x = -0.05; el.rotation.x = er.rotation.x = -0.15; body.position.y = 0; body.rotation.x = 0.02; body.rotation.z = Math.sin(t * 0.6) * 0.012; body.rotation.y = Math.sin(t * 0.4) * 0.3 }
  P.carry = (on) => { duffel.visible = on }
  return root
}
