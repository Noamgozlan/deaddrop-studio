// Procedural cars: saloon, hatchback and SUV, each built from a hand-drawn side profile. The body is one extruded, bevelled profile,
// pinched in plan at the ends and drawn in above the waistline (tumblehome); paint, glass, rubber, lamps, plates and seams are zones
// in object space, so their edges stay sharp at any lens. Glass reflects like glass (F0 0.16 with the scene's own image light).
// Each car stands on a soft contact shadow. No badges; plates are left blank.
import * as THREE from 'three'
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { coverFace } from './mtex.js'
// profiles: top outline from the front bottom, over the roof, to the rear bottom: [x, y, cornerRadius]; x from the rear bumper
export const TYPES = {
  saloon: { L: 4.28, Wd: 1.70, r: 0.29, cl: 0.17, axles: [0.84, 3.42], arch: 0.355, belt: 0.94, tumble: 0.26,
    top: [[4.25, 0.2, 0.04], [4.30, 0.45, 0.1], [4.25, 0.68, 0.08], [3.98, 0.82, 0.3], [3.22, 0.93, 0.08], [2.55, 1.38, 0.25], [1.48, 1.41, 0.3], [0.92, 1.0, 0.06], [0.14, 0.94, 0.08], [0.0, 0.78, 0.12], [0.02, 0.22, 0.04]],
    side: [[1.0, 0.98], [1.52, 1.33], [2.5, 1.33], [3.12, 0.98]], bp: [2.0], zGlass: 0.56, seams: [1.5, 2.04, 3.14], lampY: [0.68, 0.86], headY: [0.56, 0.72], plateY: [0.42, 0.56], bump: 0.5 },
  hatch: { L: 3.75, Wd: 1.62, r: 0.27, cl: 0.16, axles: [0.62, 2.98], arch: 0.335, belt: 0.93, tumble: 0.25,
    top: [[3.72, 0.19, 0.04], [3.77, 0.42, 0.1], [3.72, 0.66, 0.08], [3.48, 0.79, 0.24], [2.86, 0.9, 0.08], [2.22, 1.38, 0.2], [0.48, 1.41, 0.18], [0.1, 1.3, 0.08], [0.05, 0.98, 0.06], [0.0, 0.74, 0.1], [0.02, 0.2, 0.04]],
    side: [[0.36, 0.97], [0.5, 1.33], [2.18, 1.33], [2.76, 0.97]], bp: [1.5, 0.74], zGlass: 0.52, seams: [0.78, 1.55, 2.78], lampY: [0.74, 0.96], headY: [0.56, 0.72], plateY: [0.46, 0.6], hatchWin: [0.99, 1.3], bump: 0.48 },
  suv: { L: 4.62, Wd: 1.87, r: 0.37, cl: 0.25, axles: [0.86, 3.58], arch: 0.46, belt: 1.13, tumble: 0.2, suv: true,
    top: [[4.60, 0.3, 0.05], [4.66, 0.56, 0.1], [4.62, 0.86, 0.08], [4.36, 1.04, 0.24], [3.48, 1.13, 0.08], [2.9, 1.76, 0.2], [0.42, 1.83, 0.16], [0.08, 1.70, 0.1], [0.0, 1.0, 0.05], [0.0, 0.45, 0.05], [0.06, 0.3, 0.04]],
    side: [[0.62, 1.17], [0.66, 1.68], [2.8, 1.68], [3.3, 1.17]], bp: [2.12, 1.3], zGlass: 0.7, seams: [1.34, 2.16, 3.3], lampY: [0.84, 1.28], headY: [0.70, 0.88], plateY: [0.0, 0.0], hatchWin: [1.18, 1.64], rails: true, bump: 0.6 },
}
const F = (x) => x.toFixed(3)
function bodyGeometry(T) {
  const sh = new THREE.Shape(); const [r0, f0] = T.axles; const ar = T.arch, ay = T.r, cl = T.cl
  const k = Math.min(0.999, (ay - cl) / ar), a0 = Math.PI + Math.asin(k), a1 = -Math.asin(k), dx = Math.sqrt(ar * ar - (ay - cl) ** 2)
  const P0 = T.top[T.top.length - 1]; sh.moveTo(P0[0], P0[1]); sh.lineTo(P0[0] + 0.04, cl)
  sh.lineTo(r0 - dx, cl); sh.absarc(r0, ay, ar, a0, a1, true); sh.lineTo(f0 - dx, cl); sh.absarc(f0, ay, ar, a0, a1, true); sh.lineTo(T.top[0][0] - 0.04, cl); sh.lineTo(T.top[0][0], T.top[0][1])
  const pts = T.top
  for (let i = 1; i < pts.length; i++) { const [x, y, rad] = pts[i]; const p = pts[i - 1], n = pts[i + 1] ?? pts[i]
    if (i === pts.length - 1 || !rad) { sh.lineTo(x, y); continue }
    const d1 = Math.hypot(x - p[0], y - p[1]), d2 = Math.hypot(n[0] - x, n[1] - y); const k1 = Math.min(rad, d1 * 0.45) / d1, k2 = Math.min(rad, d2 * 0.45) / d2
    sh.lineTo(x - (x - p[0]) * k1, y - (y - p[1]) * k1); sh.quadraticCurveTo(x, y, x + (n[0] - x) * k2, y + (n[1] - y) * k2) }
  const bev = 0.08, depth = T.Wd - 2 * bev
  let geo = new THREE.ExtrudeGeometry(sh, { depth, steps: 14, curveSegments: 12, bevelEnabled: true, bevelThickness: bev, bevelSize: 0.04, bevelSegments: 5 })
  geo.translate(0, 0, -depth / 2); geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); geo = mergeVertices(geo, 1e-4)
  const p = geo.attributes.position; const hw = T.Wd / 2; const roofY = Math.max(...T.top.map((q) => q[1]))
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (y > T.belt) { const u = (y - T.belt) / (roofY - T.belt); z *= 1 - T.tumble * Math.pow(u, 1.25) } else { const u = Math.max(0, (T.belt - y) / (T.belt - cl)); z *= 1 - 0.035 * u * u }
    const e = Math.pow(Math.min(1, Math.abs(z) / hw), 3.0)
    const fr = Math.max(0, (x - (T.L - 0.8)) / 0.8), rr = Math.max(0, (0.7 - x) / 0.7)
    x -= e * fr * fr * (T.suv ? 0.14 : 0.24); x += e * rr * rr * (T.suv ? 0.07 : 0.16)
    if (x > T.side[3][0] && y > T.belt - 0.25) y -= 0.04 * e
    p.setXYZ(i, x, y, z) }
  geo.computeVertexNormals(); const nn = geo.attributes.normal; for (let i = 0; i < nn.count; i++) { const l = Math.hypot(nn.getX(i), nn.getY(i), nn.getZ(i)); if (!(l > 1e-6)) nn.setXYZ(i, 0, 1, 0) }
  return geo
}
// one material per car (paint colour, lamps), sharing a program per type; zones in object space
function bodyMaterial(T, tn, col, o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: col, metalness: o.metal ?? 0.55, roughness: o.rough ?? 0.4, clearcoat: 1, clearcoatRoughness: 0.06 })
  const sideP = T.side.flatMap((q) => q)
  m.userData.u = { uTail: { value: 0 }, uHead: { value: 0 }, uDirt: { value: o.dirt ?? 0.5 }, uSeed: { value: o.seed ?? 0 } }
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, m.userData.u)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; varying vec3 vObjN; uniform float uTail, uHead, uDirt, uSeed;
      const float L = ${F(T.L)}, HW = ${F(T.Wd / 2)}, BELT = ${F(T.belt)}, ZG = ${F(T.zGlass)}, BUMP = ${F(T.bump)};
      const vec2 S0 = vec2(${F(sideP[0])},${F(sideP[1])}), S1 = vec2(${F(sideP[2])},${F(sideP[3])}), S2 = vec2(${F(sideP[4])},${F(sideP[5])}), S3 = vec2(${F(sideP[6])},${F(sideP[7])});
      float hs3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float sd2(vec2 a, vec2 b, vec2 p){ vec2 d = normalize(b - a); return (p.x-a.x)*d.y - (p.y-a.y)*d.x; }
      float quadD(vec2 p){ return min(min(sd2(S0,S1,p), sd2(S1,S2,p)), min(sd2(S2,S3,p), sd2(S3,S0,p))); }
      float zone = 0.;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = vObj, n = vObjN / max(length(vObjN), 1e-5); float az = abs(p.z);
        bool sideF = abs(n.z) > 0.5, rearF = n.x < -0.55, frontF = n.x > 0.45;
        // side glass with a black frit border and black pillars
        if (sideF && p.y > BELT - 0.02) { float d = quadD(p.xy); bool pil = false; ${T.bp.map((b) => `if (abs(p.x - ${F(b)}) < 0.06) pil = true;`).join(' ')}
          if (d > 0.025 && !pil) zone = 1.; else if (d > -0.012) zone = 2.; }
        // windscreen and rear window
        if (!sideF && p.y > BELT + 0.02 && n.y < 0.92 && az < ZG) { if (n.x > 0.22 && p.x > S2.x - 0.06) zone = (az > ZG - 0.05 || p.y < BELT + 0.06) ? 2. : 1.; if (n.x < -0.22 && p.x < S0.x + 0.3) zone = (az > ZG - 0.05 || p.y < BELT + 0.06) ? 2. : 1.; }
        ${T.hatchWin ? `if (rearF && p.y > ${F(T.hatchWin[0])} && p.y < ${F(T.hatchWin[1])} && az < ZG) zone = (az > ZG - 0.05 || p.y < ${F(T.hatchWin[0] + 0.04)}) ? 2. : 1.;` : ''}
        // bumpers: grey plastic on the SUV with a spare wheel, body colour with a seam on the others; a black grille slot at the front
        ${T.suv ? 'if (p.y < 0.6 && (p.x < 0.32 || p.x > L - 0.42)) zone = 3.; if (sideF && p.y < 0.5) zone = 3.;' : 'if ((rearF || frontF) && abs(p.y - BUMP) < 0.007) zone = 7.; if (p.y < 0.24) zone = 3.;'}
        if (rearF && p.y > ${F(T.lampY[0])} && p.y < ${F(T.lampY[1])} && az > HW - ${T.suv ? '0.21' : '0.44'}) zone = (p.y < ${F(T.lampY[0] + 0.05)} && !${T.suv ? 'true' : 'false'}) ? 8. : 4.;
        if (frontF && p.y > ${F(T.headY[0])} && p.y < ${F(T.headY[1])} && az > HW - 0.42 && az < HW - 0.06) zone = 5.;
        if (frontF && p.y > ${F(T.headY[0] - 0.02)} && p.y < ${F(T.headY[1] - 0.03)} && az < HW - 0.46) zone = 2.;
        if (frontF && p.y > 0.28 && p.y < ${F(T.suv ? 0.5 : 0.4)} && az < HW - 0.3) zone = 2.;
        ${T.suv ? '' : `if ((rearF || frontF) && p.y > ${F(T.plateY[0])} && p.y < ${F(T.plateY[1])} && az < 0.26) zone = 6.;`}
        if (sideF && p.y > 0.3 && p.y < BELT - 0.02) { ${T.seams.map((s) => `if (abs(p.x - ${F(s)}) < 0.005) zone = 7.;`).join(' ')} }
        if (sideF && abs(p.y - (BELT - 0.13)) < 0.02) { ${T.seams.slice(0, -1).map((s) => `if (p.x > ${F(s + 0.08)} && p.x < ${F(s + 0.25)}) zone = 2.;`).join(' ')} }
        vec3 c = diffuseColor.rgb;
        if (zone == 1.) c = vec3(0.01, 0.012, 0.014); else if (zone == 2.) c = vec3(0.016); else if (zone == 3.) c = vec3(0.055, 0.057, 0.06);
        else if (zone == 4.) c = vec3(0.32, 0.015, 0.015) * (0.8 + 0.4*step(0.5, fract(p.y*22.))); else if (zone == 5.) c = vec3(0.5, 0.5, 0.49); else if (zone == 6.) c = vec3(0.8, 0.8, 0.78); else if (zone == 7.) c *= 0.2; else if (zone == 8.) c = vec3(0.6);
        // shading low on the body (the rocker in its own shadow) and road dust
        if (zone == 0. || zone == 3.) c *= mix(0.55, 1., smoothstep(0.12, 0.42, p.y - ${F(T.cl)}));
        float dust = clamp((0.6 - p.y) * 2.2, 0., 1.) * uDirt + (rearF ? 0.2 * uDirt : 0.); dust *= 0.6 + 0.4 * hs3(floor(p * 40.) + uSeed);
        if (zone != 1.) c = mix(c, vec3(0.4, 0.37, 0.32), dust * 0.5);
        diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (zone == 1.) roughnessFactor = 0.03; else if (zone == 2. || zone == 3.) roughnessFactor = 0.65; else if (zone >= 4. && zone < 6.5) roughnessFactor = 0.12; else if (zone == 8.) roughnessFactor = 0.1;
        roughnessFactor = mix(roughnessFactor, 0.85, clamp((0.6 - vObj.y) * 2.2, 0., 1.) * uDirt * 0.6);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n        if (zone > 0.5 && zone != 7.) metalnessFactor = 0.;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if (zone == 1.) { material.specularColor = vec3(0.16); material.specularF90 = 1.; material.clearcoat = 0.; }
        if (zone == 2. || zone == 3.) { material.clearcoat = 0.; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (zone == 4.) totalEmissiveRadiance += vec3(1., 0.03, 0.02) * uTail; if (zone == 5.) totalEmissiveRadiance += vec3(1., 0.95, 0.85) * uHead;`)
  }
  m.customProgramCacheKey = () => 'car3_' + tn
  return m
}
// wheels: rounded tyre (lathe), alloy rim with five spokes drawn in the rim face shader
const tyreGeo = new Map(), rimGeo = new Map()
function tyre(r, w) { const k = r.toFixed(2); if (tyreGeo.has(k)) return tyreGeo.get(k); const ri = r * 0.64, pts = []
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + Math.PI * i / 10; pts.push(new THREE.Vector2(r - 0.045 + Math.cos(a) * 0.045, Math.sin(a) * w / 2 * 0.9)) }
  pts.unshift(new THREE.Vector2(ri, -w / 2 * 0.85)); pts.push(new THREE.Vector2(ri, w / 2 * 0.85))
  const g = new THREE.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2); tyreGeo.set(k, g); return g }
function rim(r) { const k = r.toFixed(2); if (rimGeo.has(k)) return rimGeo.get(k); const g = new THREE.CylinderGeometry(r * 0.64, r * 0.6, 0.06, 32); g.rotateX(Math.PI / 2); rimGeo.set(k, g); return g }
const rubber = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.9 })
const alloy = new THREE.MeshStandardMaterial({ color: 0x8e9194, metalness: 0.8, roughness: 0.38 })
alloy.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;')
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 q = vO.xy - floor(vO.xy*0. ); float a = atan(vO.y, vO.x); float rr = length(vO.xy); float sp = smoothstep(0.5, 0.72, cos(a*5.)); float hub = step(rr, 0.055);
      float open = (1.-sp)*step(0.07, rr)*step(rr, 0.165); diffuseColor.rgb *= mix(1., 0.04, open); diffuseColor.rgb *= 1. - 0.5*hub; }`) }
const plastic = new THREE.MeshStandardMaterial({ color: 0x18191a, roughness: 0.6 })
// a soft contact shadow under each car (multiplied darkening of the ground)
let BLOB = null; function blobTex() { if (BLOB) return BLOB; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); const d = g.createImageData(128, 256)
  for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const u = (x - 63.5) / 64, v = (y - 127.5) / 128; const r = Math.pow(Math.pow(Math.abs(u), 4) + Math.pow(Math.abs(v), 4), 0.25); const a = Math.max(0, Math.min(1, (1.04 - r) / 0.3)); const i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; d.data[i + 3] = a * a * 255 }
  g.putImageData(d, 0, 0); BLOB = new THREE.CanvasTexture(c); return BLOB }
const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, fog: false })
let COVER = null
export function makeCar(type, col, o = {}) {
  const T = TYPES[type]; if (!T.geo) T.geo = bodyGeometry(T)
  const grp = new THREE.Group(); const mat = bodyMaterial(T, type, col, o); const body = new THREE.Mesh(T.geo, mat); body.castShadow = body.receiveShadow = true; grp.add(body)
  const w = T.suv ? 0.26 : 0.19, hw = T.Wd / 2 - w / 2 - 0.03
  if (!T.wheels) { const tg = [], rg = [], mg = []; for (const ax of T.axles) for (const sd of [-1, 1]) { tg.push(tyre(T.r, w).clone().translate(ax, T.r, sd * hw)); const rr = rim(T.r).clone(); if (sd < 0) rr.rotateY(Math.PI); rg.push(rr.translate(ax, T.r, sd * (hw + w * 0.36))) }
    for (const sd of [-1, 1]) { const m = new THREE.BoxGeometry(0.1, 0.11, 0.18).toNonIndexed(); m.deleteAttribute('uv'); m.translate(T.side[3][0] - 0.02, T.belt + 0.04, sd * (T.Wd / 2 + 0.03)); mg.push(m) }
    T.wheels = { t: mergeGeometries(tg), r: mergeGeometries(rg), m: mergeGeometries(mg) }
    const bg = new THREE.PlaneGeometry(T.Wd + 0.35, T.L + 0.5); bg.rotateX(-Math.PI / 2); bg.rotateY(Math.PI / 2); bg.translate(T.L / 2, 0.012, 0); T.blob = bg }
  if (!blobMat.map) blobMat.map = blobTex()
  const ty = new THREE.Mesh(T.wheels.t, rubber); ty.castShadow = ty.receiveShadow = true; grp.add(ty); grp.add(new THREE.Mesh(T.wheels.r, alloy))
  const mi = new THREE.Mesh(T.wheels.m, plastic); mi.castShadow = true; grp.add(mi)
  const bl = new THREE.Mesh(T.blob, blobMat); bl.userData.noAO = true; bl.renderOrder = 2; grp.add(bl)
  if (T.rails) { if (!T.railG) { const a = new THREE.BoxGeometry(2.1, 0.05, 0.05).translate(1.62, 1.86, 0.62), b = a.clone().translate(0, 0, -1.24); T.railG = mergeGeometries([a, b]) } grp.add(new THREE.Mesh(T.railG, plastic)) }
  if (o.spare) { if (!COVER) COVER = coverFace()
    const R = 0.4, D = 0.29; const pts = [new THREE.Vector2(0, D / 2 + 0.012)]; for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector2(R * 0.8 * i / 6, D / 2 + 0.012 * (1 - (i / 6) ** 2))); for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 * i / 12; pts.push(new THREE.Vector2(R - 0.11 + Math.sin(a) * 0.11, D / 2 - 0.11 + Math.cos(a) * 0.11)) } pts.push(new THREE.Vector2(R, -D / 2 + 0.06), new THREE.Vector2(R - 0.03, -D / 2), new THREE.Vector2(R * 0.85, -D / 2))
    const g = new THREE.LatheGeometry(pts, 56); g.rotateX(Math.PI / 2); g.rotateY(-Math.PI / 2)
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / (2 * R), 0.5 + p.getY(i) / (2 * R))
    g.computeVertexNormals()
    const cm = new THREE.MeshStandardMaterial({ map: COVER, roughness: 0.55, color: 0xffffff }); const sw = new THREE.Mesh(g, cm); sw.position.set(-D / 2 + 0.02, 0.9, 0); sw.castShadow = sw.receiveShadow = true; grp.add(sw); grp.userData.spare = sw }
  grp.userData.mat = mat; grp.userData.T = T; return grp
}
