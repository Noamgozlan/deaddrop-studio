// Example scene: a fictional residential car park at night (or by day), built entirely in code on lib/pipeline.js.
// Rows of beige ten-storey slab blocks with balconies, shutters, AC boxes and roof tanks round a car park of about eighty cars,
// a pale paved pavement with young staked trees, a low stone garden wall with black railings, a cypress line, bare winter trees,
// sodium lamps with soft cones in the haze, a far city of instanced blocks with lit windows out to 700 m.
// It carries no real names, addresses or plates and is presented as a fictional car park. Every frame is a function of state and time only.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makePipeline, lerp, hash } from '../../lib/pipeline.js'
import { rng, grimeTexture } from '../../lib/tex.js'
import { asphalt, paving, stone, stucco, lotOverlay, paint, foliage, bark } from '../../lib/mtex.js'
import { makeCar } from '../../lib/cars.js'
import { makeFigure } from '../../lib/figures.js'
// ---------------------------------------------------------------- the layout (metres; x east, z south, y up)
export const HERO_BAY = 3 * 2.6           // bay centre x of the hero car, in the north row, nose-in at the kerb
export const KERB_N = -36
export const FOCUS = [7.8, 0.95, -30.75]  // the back of the hero car: the default aim of every camera
export const ENTRANCE = [-1.2, 0, -52]    // the entrance of the block the hero car faces
const BAYW = 2.6, BAYS_X = []; for (let i = -18; i <= 18; i++) BAYS_X.push(i * BAYW)
// rows: [z of the kerb the noses point at, facing (-1 = nose north), x range]
const ROWS = [[KERB_N, -1, [-47, 47]], [-19, 1, [-31.5, 31.5]], [-19, -1, [-31.5, 31.5]], [-1.5, 1, [-31.5, 31.5]], [-1.5, -1, [-31.5, 31.5]], [15.5, 1, [-21, 21]], [15.5, -1, [-21, 21]], [32, 1, [-47, 47]]]
const ISL = [[-19, 33], [-1.5, 33], [15.5, 22.5]]
// camera positions where a real camera could stand: two windows across the car park, the kerb at eye height
export const CAMS = { window: [-14, 20.6, 46.3], window2: [12, 26.7, 46.3], kerb: [34, 1.62, -23.6] }

export async function makeScene({ canvas, pr = 1.5, W = 1920, H = 1080 }) {
  const P = await makePipeline({ canvas, W, H, pr, envPos: [FOCUS[0] + 6, 2.5, FOCUS[2] + 10], shadowTarget: [0, 0, -20] })
  const { scene, worldUV } = P, AN = P.anisotropy
  // ---------------------------------------------------------------- textures
  const ASP = asphalt(), PAV = paving(), PAV2 = paving(222, [178, 172, 160]), STN = stone(), STU = stucco(), GRIME = grimeTexture(23), PAINT = paint(), FOLD = foliage(808, true), FOLL = foliage(818, false), BARK = bark()
  for (const T of [ASP, PAV, PAV2, STN]) for (const k of ['map', 'normalMap', 'roughnessMap']) T[k].anisotropy = AN
  STU.map.anisotropy = AN; STU.normalMap.anisotropy = AN
  // ---------------------------------------------------------------- ground
  const lot = lotOverlay(505, ROWS.flatMap(([kz, f, xr]) => BAYS_X.filter((x) => x >= xr[0] && x <= xr[1]).map((x) => [x, kz - f * 2.5, f])), [[-50, -27.5, 50, -27.5], [-40, -10.5, 40, -10.5], [-40, 6.5, 40, 6.5], [-40, 23.5, 40, 23.5]])
  const lotMat = new THREE.MeshStandardMaterial({ map: ASP.map, normalMap: ASP.normalMap, roughnessMap: ASP.roughnessMap, roughness: 1, color: 0xffffff })
  lotMat.normalScale.set(0.8, 0.8); lotMat.userData.u = { tLot: { value: lot.tex }, uBox: { value: new THREE.Vector4(...lot.box) }, tGrime: { value: GRIME } }
  lotMat.userData.decl = 'uniform sampler2D tLot, tGrime; uniform vec4 uBox; float gLotR = 0.;'
  worldUV(lotMat, ASP.m, 'xz', `{ vec2 lu = (vWp.xz - uBox.xy)/uBox.zw; vec4 lo = texture2D(tLot, lu); float inb = step(0., lu.x)*step(lu.x, 1.)*step(0., lu.y)*step(lu.y, 1.);
      diffuseColor.rgb *= mix(1., (0.55 + 0.9*lo.r), inb); gLotR = (lo.g - 0.5)*inb; float gr = texture2D(tGrime, vWp.xz*0.021).r; diffuseColor.rgb *= 0.85 + 0.3*gr; }`, 'roughnessFactor = clamp(roughnessFactor + gLotR*0.6, 0.4, 1.);')
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), lotMat); ground.receiveShadow = true; scene.add(ground)
  // pavements: paving slabs on a 0.15 m step, granite-grey kerbs
  const pavMat = new THREE.MeshStandardMaterial({ map: PAV.map, normalMap: PAV.normalMap, roughnessMap: PAV.roughnessMap, roughness: 1 }); pavMat.userData.u = { tGrime: { value: GRIME } }; pavMat.userData.decl = 'uniform sampler2D tGrime;'
  worldUV(pavMat, PAV.m, 'xz', '{ float gr = texture2D(tGrime, vWp.xz*0.05).r; diffuseColor.rgb *= 0.8 + 0.4*gr; }')
  const kerbMat = new THREE.MeshStandardMaterial({ map: PAV2.map, normalMap: PAV2.normalMap, roughness: 0.9, color: 0xb8b4ac }); worldUV(kerbMat, 0.8, 'tri')
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a3128, roughness: 1, map: ASP.map }); worldUV(soilMat, 2, 'xz')
  const pavGeo = [], kerbGeo = [], soilGeo = []
  const slab = (x0, x1, z0, z1, h, arr) => { const g = new THREE.BoxGeometry(x1 - x0, h, z1 - z0); g.translate((x0 + x1) / 2, h / 2, (z0 + z1) / 2); arr.push(g) }
  // north pavement (the entrance side), south pavement (the cypress line), the islands' kerbs, side pavements
  slab(-62, 60, -44, KERB_N - 0.18, 0.15, pavGeo); slab(-62, 60, KERB_N - 0.18, KERB_N, 0.16, kerbGeo)
  slab(-62, 60, 32.18, 37, 0.15, pavGeo); slab(-62, 60, 32, 32.18, 0.16, kerbGeo)
  for (const [kz, hx] of ISL) { slab(-hx, hx, kz - 0.5, kz + 0.5, 0.16, kerbGeo); slab(-hx, -hx + 1, kz - 5, kz + 5, 0.16, kerbGeo); slab(hx - 1, hx, kz - 5, kz + 5, 0.16, kerbGeo) }
  slab(-62, -55, -36, 32, 0.15, pavGeo); slab(-55, -54.82, -36, 32, 0.16, kerbGeo); slab(53, 60, -36, 32, 0.15, pavGeo); slab(52.82, 53, -36, 32, 0.16, kerbGeo)
  // tree pits on the north pavement (soil, a thin edging)
  const PITS = []; for (let x = -52; x <= 52; x += 7.8) { if (Math.abs(x - ENTRANCE[0]) < 3) continue; PITS.push([x + 1.3, -38.6]) }
  for (const [x, z] of PITS) { slab(x - 0.6, x + 0.6, z - 0.6, z + 0.6, 0.155, soilGeo) }
  // gardens behind the walls (soil and low growth)
  slab(-62, 60, -52, -44, 0.3, soilGeo); slab(-62, 60, 37, 48, 0.3, soilGeo)
  const pavM = new THREE.Mesh(mergeGeometries(pavGeo), pavMat), kerbM = new THREE.Mesh(mergeGeometries(kerbGeo), kerbMat), soilM = new THREE.Mesh(mergeGeometries(soilGeo), soilMat)
  for (const m of [pavM, kerbM, soilM]) { m.receiveShadow = true; m.castShadow = true; scene.add(m) }
  // bay lines: worn white paint, thin planes 6 mm above the asphalt
  { const lg = []; for (const [kz, f, xr] of ROWS) { const xs = BAYS_X.filter((x) => x >= xr[0] - 1 && x <= xr[1] + 1); for (const x of xs) { const g = new THREE.PlaneGeometry(0.1, 4.8).rotateX(-Math.PI / 2); g.translate(x - BAYW / 2, 0.006, kz - f * 2.5); lg.push(g) } }
    const lm = new THREE.MeshStandardMaterial({ map: PAINT, transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    const lines = new THREE.Mesh(mergeGeometries(lg), lm); lines.receiveShadow = true; lines.userData.noAO = true; scene.add(lines)
    // the UVs of the planes run along the line; rotate the map so the worn pattern runs lengthways
    PAINT.rotation = Math.PI / 2; PAINT.center.set(0.5, 0.5) }
  // ---------------------------------------------------------------- the blocks (beige render, balconies, shutters, AC boxes, tanks, dishes)
  const FH = 3.05
  const wallMat = new THREE.MeshStandardMaterial({ map: STU.map, normalMap: STU.normalMap, vertexColors: true, roughness: 0.93 }); wallMat.normalScale.set(0.7, 0.7)
  wallMat.userData.u = { tGrime: { value: GRIME } }; wallMat.userData.decl = 'uniform sampler2D tGrime;'
  worldUV(wallMat, STU.m, 'tri', `{ vec2 gp = (abs(vWn.x) > 0.5 ? vWp.zy : vWp.xy); float gr = texture2D(tGrime, vec2(gp.x*0.03, gp.y*0.012)).r; float g2 = texture2D(tGrime, gp*vec2(0.09, 0.02) + 0.31).r;
      float runs = smoothstep(0.55, 0.85, g2) * (1. - smoothstep(2., 30., vWp.y)) ; diffuseColor.rgb *= (0.78 + 0.4*gr) * (1. - 0.28*runs); diffuseColor.rgb *= 1. - 0.18*(1.-smoothstep(0., 1.4, vWp.y)); }`)
  const concMat = new THREE.MeshStandardMaterial({ map: STU.map, vertexColors: true, roughness: 0.9 }); concMat.userData.u = { tGrime: { value: GRIME } }; concMat.userData.decl = 'uniform sampler2D tGrime;'
  worldUV(concMat, 1.5, 'tri', '{ float gr = texture2D(tGrime, vWp.xz*0.07 + vWp.y*0.05).r; diffuseColor.rgb *= 0.75 + 0.45*gr; }')
  const stoneMat = new THREE.MeshStandardMaterial({ map: STN.map, normalMap: STN.normalMap, roughness: 0.92, color: 0xffffff }); worldUV(stoneMat, STN.m, 'tri')
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.45, metalness: 0.4 })
  const acMat = new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.55 }), tankMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), railMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.55, metalness: 0.6 })
  // window glass: dark reflective, or a lit room behind curtains; roller shutters closed by a seeded amount; switched on by uLit
  const winU = { uLit: { value: 0.4 }, uWinI: { value: 2 }, uDay: { value: 0 } }
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.06, metalness: 0.0 })
  winMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, winU)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; attribute vec2 aUv; varying vec4 vW; varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW; vU = aUv;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uLit, uWinI, uDay; varying vec4 vW; varying vec2 vU; vec3 gWin = vec3(0.); float gShut = 0.;
      float h1(float n){ return fract(sin(n*91.7)*43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float sd = vW.x; float shut = vW.y; gShut = step(1. - shut, vU.y);
        float on = smoothstep(sd, sd + 0.06, uLit) * (1. - gShut);
        float curt = h1(sd*13.1); float folds = 0.75 + 0.25*sin(vU.x*60. + sd*40.); float cov = smoothstep(0.1, 0.0, abs(vU.x - 0.5) - (0.5 - 0.42*curt));
        vec3 warm = mix(vec3(1., 0.42, 0.12), vec3(1., 0.66, 0.36), h1(sd*7.3)); if (h1(sd*3.7) > 0.88) warm = vec3(0.32, 0.48, 1.)*0.7;
        vec3 room = warm * (0.35 + 0.65*smoothstep(0., 0.9, vU.y)) * mix(1., folds*0.8, cov) * (0.55 + 0.45*h1(sd*5.1));
        gWin = room * on * uWinI;
        vec3 inter = mix(vec3(0.012, 0.012, 0.014), vec3(0.03, 0.029, 0.028), uDay) * (0.6 + 0.4*vU.y) * mix(1., 1.6, cov*curt*uDay);
        diffuseColor.rgb = mix(inter, vec3(0.72, 0.7, 0.66)*(0.8 + 0.2*step(0.5, fract(vU.y*28.))), gShut); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.05, 0.65, gShut);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gWin;') }
  const withCol = (g, color) => { const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) c.set(color, i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g }
  // a block: centre (x, z), length along its facade, depth, floors, facing (radians: 0 = front faces +z), colour, seed; o.entrance = u of a front door
  function block(cx, cz, len, dep, floors, rot, col, seed, o = {}) {
    const R = rng(seed); const W0 = [], CON = [], STO = [], FR = [], AC = [], TK = [], RA = []; const GL = { p: [], uv: [], aw: [], idx: [] }
    const add = (arr, w, h, d, x, y, z, color) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); if (color) withCol(g, color); arr.push(g) }
    const top = floors * FH + 0.4, hl = len / 2, hd = dep / 2
    add(W0, len, top, dep, 0, top / 2, 0, col)
    add(W0, len + 0.3, 1.0, dep + 0.3, 0, top + 0.5, 0, col.map((v) => v * 0.97)) // parapet band
    add(STO, len + 0.06, 1.1, dep + 0.06, 0, 0.55, 0) // stone plinth
    // a window or balcony grid on each of the four faces (local frame: u along the face, n outward)
    const faces = [[0, hd, len], [Math.PI, hd, len], [Math.PI / 2, hl, dep], [-Math.PI / 2, hl, dep]]
    const glass = (cxu, y0, w, h, ang, off, sd, shut) => { const c = Math.cos(ang), s = Math.sin(ang); const v0 = GL.p.length / 3
      const Pq = (u, y) => [c * u + s * off, y, -s * u + c * off]
      for (const [u, y, a, b] of [[cxu - w / 2, y0, 0, 0], [cxu + w / 2, y0, 1, 0], [cxu + w / 2, y0 + h, 1, 1], [cxu - w / 2, y0 + h, 0, 1]]) { GL.p.push(...Pq(u, y)); GL.uv.push(a, b); GL.aw.push(sd, shut, 0, 0) }
      GL.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3) }
    const boxF = (arr, ang, off, u, y, w, h, d, color) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(u, y, off + d / 2); g.rotateY(ang); if (color) withCol(g, color); arr.push(g) }
    for (const [ang, off, flen] of faces) {
      const BW = 3.5, nb = Math.max(2, Math.floor(flen / BW)); const bw = flen / nb
      const colType = []; for (let i = 0; i < nb; i++) colType.push(R() < (flen > 20 ? 0.45 : 0.25) ? 'bal' : 'win')
      for (let f = 0; f < floors; f++) for (let i = 0; i < nb; i++) { const u = -flen / 2 + bw * (i + 0.5); const y = f * FH; const sd = R(); const shut = R() < 0.35 ? 0.2 + R() * 0.7 : (R() < 0.15 ? 1 : R() * 0.15)
        if (f === 0) { // ground floor: the entrance (on the front of the block that has one) or small barred windows
          if (o.entrance != null && ang === 0 && Math.abs(u - o.entrance) < bw / 2) continue
          glass(u, 1.35, bw * 0.4, 1.2, ang, off + 0.005, sd, shut); boxF(FR, ang, off, u, 1.3, bw * 0.4 + 0.16, 0.08, 0.12); continue }
        if (colType[i] === 'bal' && flen > 20) { // balcony: slab, solid parapet, a rail; door and window behind
          boxF(CON, ang, off, u, y + 0.08, bw - 0.12, 0.16, 1.35, col.map((v) => v * 0.95)); boxF(CON, ang, off + 1.28, u, y + 0.62, bw - 0.12, 1.0, 0.1, col)
          boxF(CON, ang, off, u - bw / 2 + 0.11, y + 0.62, 0.1, 1.0, 1.35, col); boxF(CON, ang, off, u + bw / 2 - 0.11, y + 0.62, 0.1, 1.0, 1.35, col)
          boxF(RA, ang, off + 1.29, u, y + 1.16, bw - 0.12, 0.04, 0.06)
          glass(u - bw * 0.18, y + 0.18, bw * 0.3, 2.2, ang, off + 0.005, sd, shut * 0.6); glass(u + bw * 0.16, y + 0.95, bw * 0.38, 1.4, ang, off + 0.005, hash(sd * 77), shut)
          boxF(FR, ang, off, u - bw * 0.18, y + 2.42, bw * 0.3 + 0.1, 0.26, 0.2); boxF(FR, ang, off, u + bw * 0.16, y + 2.42, bw * 0.38 + 0.1, 0.26, 0.2)
          if (R() < 0.3) boxF(AC, ang, off + 0.9, u + bw * 0.3, y + 1.4, 0.75, 0.5, 0.28)
          if (R() < 0.12) { const g = new THREE.CylinderGeometry(0.4, 0.4, 1.05, 14); g.translate(u - bw * 0.3, y + 0.7, 0); g.translate(0, 0, off + 0.6); g.rotateY(ang); TK.push(withCol(g, [0.12, 0.12, 0.13])) }
          if (R() < 0.15) { const d = new THREE.CylinderGeometry(0.32, 0.32, 0.04, 18); d.rotateX(Math.PI / 2.4); d.translate(u + bw * 0.38, y + 1.5, off + 1.25); d.rotateY(ang); AC.push(d) }
        } else { // window with a surround, a sill and a shutter box
          const ww = Math.min(1.45, bw * 0.5), wh = 1.45; glass(u, y + 0.95, ww, wh, ang, off + 0.005, sd, shut)
          boxF(CON, ang, off, u, y + 0.9, ww + 0.3, 0.07, 0.16, col.map((v) => v * 0.9)); boxF(FR, ang, off, u, y + 2.52, ww + 0.12, 0.24, 0.18)
          boxF(CON, ang, off, u - ww / 2 - 0.07, y + 1.67, 0.1, wh + 0.1, 0.07, col); boxF(CON, ang, off, u + ww / 2 + 0.07, y + 1.67, 0.1, wh + 0.1, 0.07, col)
          if (R() < 0.18) boxF(AC, ang, off, u + ww / 2 + 0.55, y + 1.1, 0.78, 0.52, 0.3)
        }
        // floor band
        if (i === 0) boxF(CON, ang, off, 0, y + 0.02, flen + 0.02, 0.12, 0.05, col.map((v) => v * 0.93))
      }
    }
    // the entrance: a canopy, stone-clad pillars, a glass door
    if (o.entrance != null) { const u = o.entrance; boxF(CON, 0, hd, u, 3.2, 3.6, 0.2, 1.8, col.map((v) => v * 0.9)); boxF(STO, 0, hd, u - 1.55, 1.6, 0.42, 3.2, 1.7); boxF(STO, 0, hd, u + 1.55, 1.6, 0.42, 3.2, 1.7)
      glass(u, 0.15, 2.2, 2.6, 0, hd + 0.01, 0.02, 0); boxF(FR, 0, hd, u, 1.45, 0.06, 2.7, 0.05); boxF(CON, 0, hd, u, 0.08, 3.8, 0.16, 2.2, [0.7, 0.68, 0.64]) }
    // the roof: water tanks, a stair house, dishes
    { const n = 5 + Math.floor(R() * 8); for (let k = 0; k < n; k++) { const g = new THREE.CylinderGeometry(0.55, 0.55, 1.2, 14); g.translate((R() - 0.5) * (len - 4), top + 0.6, (R() - 0.5) * (dep - 3)); TK.push(withCol(g, R() < 0.5 ? [0.1, 0.1, 0.11] : [0.62, 0.6, 0.55])) }
      add(W0, 3.2, 2.6, 4.2, (R() - 0.5) * len * 0.5, top + 1.3, 0, col); for (let k = 0; k < 4; k++) { const d = new THREE.CylinderGeometry(0.45, 0.45, 0.05, 18); d.rotateX(Math.PI / 2.6); d.translate((R() - 0.5) * (len - 4), top + 1.1, (R() - 0.5) * (dep - 3)); AC.push(d) } }
    const grp = new THREE.Group(); const mk = (arr, mat, cast = true) => { if (!arr.length) return; const m = new THREE.Mesh(mergeGeometries(arr.map((g) => g.index ? g.toNonIndexed() : g)), mat); m.castShadow = cast; m.receiveShadow = true; grp.add(m) }
    // make all color attributes present where the material needs them
    const fix = (arr, cc) => arr.map((g) => g.attributes.color ? g : withCol(g, cc))
    mk(fix(W0, col), wallMat); mk(fix(CON, col), concMat); mk(STO, stoneMat); mk(FR, frameMat); mk(AC, acMat); mk(fix(TK, [0.3, 0.3, 0.3]), tankMat); mk(RA, railMat)
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(GL.p, 3)); gg.setAttribute('aUv', new THREE.Float32BufferAttribute(GL.uv, 2)); gg.setAttribute('aW', new THREE.Float32BufferAttribute(GL.aw, 4)); gg.setIndex(GL.idx); gg.computeVertexNormals()
    const gm = new THREE.Mesh(gg, winMat); gm.receiveShadow = true; grp.add(gm)
    grp.position.set(cx, 0.15, cz); grp.rotation.y = rot; scene.add(grp); return grp
  }
  const BEIGE = [[0.86, 0.79, 0.68], [0.83, 0.78, 0.7], [0.88, 0.83, 0.74], [0.8, 0.74, 0.65], [0.85, 0.8, 0.73]]
  // north row (the long block with the entrance, the one the hero car faces), south row, east and west rows
  block(-2, -58.5, 62, 13, 10, 0, BEIGE[0], 11, { entrance: ENTRANCE[0] + 2 }); block(52, -58.5, 34, 13, 9, 0, BEIGE[3], 12)
  block(-56, -60, 22, 13, 11, 0, BEIGE[2], 13)
  block(-8, 54.5, 64, 13, 10, Math.PI, BEIGE[1], 14); block(50, 54.5, 30, 13, 9, Math.PI, BEIGE[4], 15)
  block(-74, -18, 40, 13, 10, Math.PI / 2, BEIGE[2], 16); block(-74, 26, 36, 13, 9, Math.PI / 2, BEIGE[0], 17)
  block(74, -14, 44, 13, 11, -Math.PI / 2, BEIGE[4], 18); block(74, 30, 28, 13, 10, -Math.PI / 2, BEIGE[3], 19)
  // a second ring behind (seen over roofs and through gaps on the wider lenses)
  { let k = 30; for (const [x, z, l, f, rt] of [[-30, -100, 60, 11, 0], [40, -104, 50, 10, 0], [-110, -60, 40, 10, Math.PI / 2], [112, -70, 40, 9, -Math.PI / 2], [-40, 96, 60, 10, Math.PI], [40, 100, 50, 11, Math.PI], [-112, 60, 50, 10, Math.PI / 2], [114, 66, 40, 10, -Math.PI / 2], [-100, -130, 40, 9, 0], [90, -140, 50, 10, 0]]) block(x, z, l, 13, f, rt, BEIGE[k % 5], k++) }
  // ---------------------------------------------------------------- the far city: instanced blocks with lit windows, out to 700 m
  { const genU = { uLit: winU.uLit, uWinI: winU.uWinI, uDay: winU.uDay, tGrime: { value: GRIME } }
    const genMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 })
    genMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, genU)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCol; attribute float aSeed; varying vec3 vCol; varying float vSeed; varying vec3 vWp; varying vec3 vWn;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wq = modelMatrix * instanceMatrix * vec4(transformed, 1.); vWp = wq.xyz; vCol = aCol; vSeed = aSeed; vWn = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vCol; varying float vSeed; varying vec3 vWp; varying vec3 vWn; uniform float uLit, uWinI, uDay; uniform sampler2D tGrime; vec3 gE = vec3(0.);
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }`)
        .replace('#include <map_fragment>', `{ float g = texture2D(tGrime, vWp.xz*0.01 + vWp.y*0.02).r; vec3 base = vCol*(0.65 + 0.4*g);
          if (abs(vWn.y) > 0.6) diffuseColor.rgb *= base*0.75; else { float al = abs(vWn.x) > 0.6 ? vWp.z : vWp.x; vec2 cell = vec2(al/3.4 + vSeed*17., vWp.y/3.05); vec2 f = fract(cell); vec2 id = floor(cell);
            float win = step(0.3, f.x)*step(f.x, 0.7)*step(0.3, f.y)*step(f.y, 0.78); float bal = step(0.6, fract(vSeed*11. + floor(cell.x)*0.37))*step(f.y, 0.25);
            vec3 cc = mix(base*(1. - 0.25*bal), vec3(0.03), win); diffuseColor.rgb *= cc; float on = step(hh(id + vSeed*13.), uLit*0.7)*win;
            vec3 warm = mix(vec3(1., 0.5, 0.2), vec3(1., 0.72, 0.5), hh(id*1.7)); gE = warm*on*uWinI*0.8*(0.5 + 0.5*hh(id*3.1)); } }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gE;') }
    const PB = []; const R = rng(4242); for (let k = 0; k < 900; k++) { const a = R() * Math.PI * 2, d = 160 + Math.pow(R(), 0.7) * 560; const x = Math.cos(a) * d, z = Math.sin(a) * d; const l = 22 + R() * 40, dp = 12 + R() * 4, h = (6 + Math.floor(R() * 6)) * 3.05 + 1; PB.push([x, z, l, dp, h, Math.round(a / (Math.PI / 2)) * Math.PI / 2 + (R() - 0.5) * 0.1, R()]) }
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); const inst = new THREE.InstancedMesh(box, genMat, PB.length); const ac = new Float32Array(PB.length * 3), as = new Float32Array(PB.length)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); PB.forEach(([x, z, l, dp, h, rt, sd], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rt); m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(l, h, dp)); inst.setMatrixAt(i, m); ac.set(BEIGE[i % 5].map((v) => v * (0.9 + R() * 0.12)), i * 3); as[i] = sd })
    box.setAttribute('aCol', new THREE.InstancedBufferAttribute(ac, 3)); box.setAttribute('aSeed', new THREE.InstancedBufferAttribute(as, 1)); inst.castShadow = false; inst.receiveShadow = true; inst.frustumCulled = false; scene.add(inst) }
  // ---------------------------------------------------------------- the garden wall with black railings and gate pillars
  { const wg = [], rg = []; const wz = -44.15
    for (let x = -60; x < 58; x += 0.01) { const x1 = Math.min(58, x + 9.6); if (x < ENTRANCE[0] + 1.6 && x1 > ENTRANCE[0] - 1.6) { x = ENTRANCE[0] + 1.6; continue } const g = new THREE.BoxGeometry(x1 - x, 0.72, 0.38); g.translate((x + x1) / 2, 0.15 + 0.36, wz); wg.push(g)
      const cap = new THREE.BoxGeometry(x1 - x + 0.04, 0.07, 0.44); cap.translate((x + x1) / 2, 0.15 + 0.755, wz); wg.push(cap)
      for (let b = x + 0.08; b < x1 - 0.05; b += 0.13) { const r = new THREE.BoxGeometry(0.018, 1.05, 0.018); r.translate(b, 0.15 + 0.79 + 0.52, wz); rg.push(r) }
      for (const yy of [0.15 + 0.86, 0.15 + 1.78]) { const r = new THREE.BoxGeometry(x1 - x - 0.1, 0.035, 0.03); r.translate((x + x1) / 2, yy, wz); rg.push(r) }
      const p = new THREE.BoxGeometry(0.5, 1.95, 0.5); p.translate(x1, 0.15 + 0.97, wz); wg.push(p); x = x1 - 0.01 }
    for (const sx of [-1, 1]) { const p = new THREE.BoxGeometry(0.6, 2.3, 0.6); p.translate(ENTRANCE[0] + sx * 1.6, 0.15 + 1.15, wz); wg.push(p) }
    const wm = new THREE.Mesh(mergeGeometries(wg.map((g) => g.toNonIndexed())), stoneMat); wm.castShadow = wm.receiveShadow = true; scene.add(wm)
    const rm = new THREE.Mesh(mergeGeometries(rg.map((g) => g.toNonIndexed())), railMat); rm.castShadow = true; rm.receiveShadow = true; scene.add(rm)
    // the south garden: a plain low wall
    const s = new THREE.Mesh(new THREE.BoxGeometry(122, 0.6, 0.3).translate(-1, 0.45, 37.2), stoneMat); s.castShadow = s.receiveShadow = true; scene.add(s) }
  // ---------------------------------------------------------------- trees: cypress line (south), bare winter trees, young staked trees in the pits, shrubs
  const barkMat = new THREE.MeshStandardMaterial({ map: BARK, roughness: 0.95, color: 0x9a9088 })
  const leafD = new THREE.MeshStandardMaterial({ map: FOLD, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 })
  { const tg = [], lg = [], sg = []; const R = rng(77)
    const branch = (x, y, z, dx, dy, dz, len, rad, depth, arr) => { const g = new THREE.CylinderGeometry(rad * 0.62, rad, len, 5, 1); g.translate(0, len / 2, 0); const dir = new THREE.Vector3(dx, dy, dz).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); g.translate(x, y, z); arr.push(g)
      if (depth <= 0 || rad < 0.012) return; const ex = x + dir.x * len, ey = y + dir.y * len, ez = z + dir.z * len; const n = 2 + (R() < 0.5 ? 1 : 0)
      for (let k = 0; k < n; k++) { const a = R() * Math.PI * 2, sp = 0.45 + R() * 0.5; branch(ex, ey, ez, dir.x + Math.cos(a) * sp, dir.y + 0.25, dir.z + Math.sin(a) * sp, len * (0.62 + R() * 0.2), rad * 0.62, depth - 1, arr) } }
    // cypress: a lumpy spindle of foliage cards around a trunk
    const cypress = (x, z, h) => { const r = 0.9 + R() * 0.4; for (let k = 0; k < 26; k++) { const y = 0.6 + (k / 26) * h; const rr = r * Math.sin(Math.PI * Math.min(1, (y / h) * 1.05)) * (0.75 + 0.5 * R()); if (rr < 0.05) continue
        const g = new THREE.PlaneGeometry(rr * 2.6, h / 26 * 3.2); g.rotateY(R() * Math.PI); g.translate(x + (R() - 0.5) * 0.2, y, z + (R() - 0.5) * 0.2); lg.push(g); const g2 = g.clone(); lg.push(g2.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(x, 0, z)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z)))) } }
    for (let x = -60; x < 60; x += 3.1 + R() * 1.2) cypress(x, 35.6 + (R() - 0.5) * 0.4, 7.5 + R() * 4)
    // bare deciduous trees along the side pavements and in the gardens
    for (let z = -34; z < 30; z += 7 + R() * 3) for (const x of [-58, 56.5]) { const h = 2.2 + R(); branch(x + (R() - 0.5), 0.15, z, (R() - 0.5) * 0.1, 1, (R() - 0.5) * 0.1, h, 0.13, 4, tg) }
    for (let x = -58; x < 56; x += 9 + R() * 6) { branch(x, 0.3, -48 + (R() - 0.5) * 3, 0, 1, 0, 2.4, 0.15, 4, tg); for (let k = 0; k < 3; k++) { const s = new THREE.IcosahedronGeometry(0.7 + R() * 0.5, 1); s.scale(1.3, 0.8, 1); s.translate(x + 3 + R() * 3, 0.6, -47 + R() * 4); sg.push(s) } }
    // young staked trees in the pits: a thin trunk, a few bare twigs, two stakes and a tie
    for (const [x, z] of PITS) { branch(x, 0.15, z, 0.02, 1, 0.01, 1.7, 0.045, 3, tg); for (const s of [-1, 1]) { const st = new THREE.CylinderGeometry(0.025, 0.025, 1.6, 5); st.translate(x + s * 0.28, 0.95, z); tg.push(st) } const tie = new THREE.BoxGeometry(0.58, 0.03, 0.03); tie.translate(x, 1.45, z); tg.push(tie) }
    const tm = new THREE.Mesh(mergeGeometries(tg.map((g) => g.toNonIndexed())), barkMat); tm.castShadow = tm.receiveShadow = true; scene.add(tm)
    const lm = new THREE.Mesh(mergeGeometries(lg.map((g) => g.index ? g.toNonIndexed() : g)), leafD); lm.castShadow = lm.receiveShadow = true; scene.add(lm)
    const sm = new THREE.Mesh(mergeGeometries(sg.map((g) => g.index ? g.toNonIndexed() : g)), new THREE.MeshStandardMaterial({ map: FOLL, roughness: 0.95, color: 0x8a9478 })); sm.castShadow = sm.receiveShadow = true; scene.add(sm) }
  // ---------------------------------------------------------------- lamps: galvanised poles with sodium heads; the near ones are real shadow-casting spot lights
  const lampPos = []; for (const x of [-46, -30, -14, 2.6 - 7.5, 18, 34, 50]) lampPos.push([x, -36.9]); for (const x of [-40, -12, 16, 44]) lampPos.push([x, 34.5]); for (const [z, hx] of ISL) for (const x of [-hx + 0.5, hx - 0.5]) lampPos.push([x, z])
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6d6f70, roughness: 0.5, metalness: 0.7 })
  const headMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(1, 0.6, 0.26), emissiveIntensity: 0 })
  const lampH = 8.2; { const pg = [], hg = []; for (const [x, z] of lampPos) { const p = new THREE.CylinderGeometry(0.06, 0.1, lampH, 8); p.translate(x, lampH / 2, z); pg.push(p); const a = new THREE.BoxGeometry(0.06, 0.06, 1.2); a.translate(x, lampH - 0.1, z + (z < 0 ? 0.6 : -0.6)); pg.push(a)
      const h = new THREE.BoxGeometry(0.34, 0.12, 0.6); h.translate(x, lampH - 0.18, z + (z < 0 ? 1.15 : -1.15)); hg.push(h) }
    const pm = new THREE.Mesh(mergeGeometries(pg.map((g) => g.toNonIndexed())), poleMat); pm.castShadow = true; scene.add(pm); const hm = new THREE.Mesh(mergeGeometries(hg.map((g) => g.toNonIndexed())), headMat); scene.add(hm) }
  const spots = lampPos.map(([x, z]) => { const near = Math.abs(z + 36.9) < 1 && Math.abs(x) < 26; const s = new THREE.SpotLight(0xffb366, 0, 30, 1.05, 0.7, 2); s.position.set(x, lampH - 0.3, z + (z < 0 ? 1.15 : -1.15)); s.target.position.set(x, 0, z + (z < 0 ? 4 : -4)); s.castShadow = near
      if (near) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 2; s.shadow.camera.near = 1; s.shadow.camera.far = 30 } scene.add(s, s.target); return s })
  // the lamps' cones in the haze: additive, soft at the edges, no AO (built, off by default: st.cones = true shows them)
  const coneMat = new THREE.ShaderMaterial({ uniforms: { uI: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float uI; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(vec3(1., 0.62, 0.3)*uI*0.05*e*pow(vY, 1.6), 1.); }' })
  const cg = []; for (const [x, z] of lampPos) { const g = new THREE.ConeGeometry(3.2, lampH - 2.4, 24, 1, true); g.translate(x, 2.0 + (lampH - 2.4) / 2, z + (z < 0 ? 1.15 : -1.15)); cg.push(g) }
  const coneMesh = new THREE.Mesh(mergeGeometries(cg), coneMat); coneMesh.userData.noAO = true; coneMesh.renderOrder = 4; coneMesh.visible = false; scene.add(coneMesh); P.hideFromEnv(coneMesh)
  // the scene's own reaction to a light preset: lit windows, lamp intensity
  P.onLight((L) => { winU.uLit.value = L.lit; winU.uWinI.value = L.winI; winU.uDay.value = L.day
    for (const s of spots) s.intensity = L.lamps * 620; headMat.emissiveIntensity = L.lamps * 30; coneMat.uniforms.uI.value = L.lamps })
  // ---------------------------------------------------------------- cars: the hero car and about eighty others, laid out by a seeded variant
  const PALETTE = [[0x9fa3a6, 0.65, 0.36], [0xb9bcbe, 0.6, 0.34], [0xd9d9d6, 0.1, 0.32], [0x1d1f22, 0.3, 0.3], [0x2b3a55, 0.45, 0.34], [0xd8b21c, 0.05, 0.38], [0xd8b21c, 0.05, 0.38], [0x5a1e22, 0.4, 0.34], [0x6f7a80, 0.55, 0.36], [0xe6e3dc, 0.05, 0.3], [0x3d4a3e, 0.3, 0.4], [0x8a8f93, 0.6, 0.36]]
  const pool = []; const kinds = ['saloon', 'hatch', 'hatch', 'saloon', 'suv']
  for (let i = 0; i < 124; i++) { const k = kinds[i % kinds.length]; const [c, metal, rough] = PALETTE[Math.floor(hash(i * 7.31) * PALETTE.length)]; const car = makeCar(k, c, { metal, rough, dirt: 0.3 + 0.5 * hash(i * 3.3), seed: i }); car.visible = false; scene.add(car); pool.push(car) }
  const hero = makeCar('saloon', 0x2b3a55, { metal: 0.45, rough: 0.34, dirt: 0.4, seed: 41 }); scene.add(hero)
  const SLOTS = []; for (const [kz, f, xr] of ROWS) for (const x of BAYS_X) if (x >= xr[0] && x <= xr[1]) SLOTS.push({ x, kz, f })
  // place a car nose-in to a kerb: f = -1 (nose north, kerb at kz) or +1 (nose south)
  const park = (car, x, kz, f, dx = 0, dz = 0) => { const T = car.userData.T; car.rotation.set(0, f < 0 ? Math.PI / 2 : -Math.PI / 2, 0); const front = kz - f * 0.35; const rear = front - f * T.L; car.position.set(x + dx, 0, rear + dz) }
  // the parked cars for a variant v (a seed): which bays are full (o.fill share), the hero car (o.hero = 0 hides it), a bay left free (o.free = x)
  let lastVar = null
  function layout(v, o = {}) { const key = v + '|' + (o.hero ?? 1) + '|' + (o.free ?? '') + '|' + (o.occupyHeroBay ?? '') + '|' + (o.fill ?? ''); if (key === lastVar && !o.anim) return; lastVar = key
    pool.forEach((c) => { c.visible = false; c.userData.inHeroBay = false }); let k = 0; const poolV = pool.map((c, i) => [hash(i * 5.17 + v * 2.9), c]).sort((a, b) => a[0] - b[0]).map((q) => q[1])
    SLOTS.forEach((sl, i) => { const isH = sl.kz === KERB_N && sl.x === HERO_BAY; if (isH && !o.occupyHeroBay) return; if (o.free != null && sl.kz === KERB_N && Math.abs(sl.x - o.free) < 0.1) return
      const full = isH ? true : hash(i * 1.37 + v * 31.1) < (o.fill ?? 0.6); if (!full) return; if (k >= pool.length) return
      const c = poolV[k]; k++; c.visible = true; park(c, sl.x, sl.kz, sl.f, (hash(i + v) - 0.5) * 0.3, (hash(i * 2 + v) - 0.5) * 0.25)
      if (isH) c.userData.inHeroBay = true })
    // the hero car's two neighbours are always there
    for (const dx of [-BAYW, BAYW]) { const sl = SLOTS.find((s) => s.kz === KERB_N && s.x === HERO_BAY + dx); if (!sl) continue; const used = pool.find((c) => c.visible && Math.abs(c.position.x - sl.x) < 0.5 && c.position.z < -28); if (used) continue; const c = pool.find((q) => !q.visible); if (!c) continue; c.visible = true; park(c, sl.x, sl.kz, sl.f) }
    hero.visible = (o.hero ?? 1) > 0; if (hero.visible) park(hero, HERO_BAY, KERB_N, -1) }
  // a car along a path: cubic bezier p0..p3 in xz, u 0..1, the nose following the tangent (rev: reversing)
  function drive(car, pts, u, rev = false) { const [p0, p1, p2, p3] = pts; const b = (a, b2, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b2 + 3 * (1 - t) * t * t * c + t ** 3 * d
    const x = b(p0[0], p1[0], p2[0], p3[0], u), z = b(p0[1], p1[1], p2[1], p3[1], u); const e = 0.001; const x2 = b(p0[0], p1[0], p2[0], p3[0], Math.min(1, u + e)), z2 = b(p0[1], p1[1], p2[1], p3[1], Math.min(1, u + e))
    let dx = x2 - x, dz = z2 - z; if (u >= 1 - e) { const x0 = b(p0[0], p1[0], p2[0], p3[0], u - e), z0 = b(p0[1], p1[1], p2[1], p3[1], u - e); dx = x - x0; dz = z - z0 } if (rev) { dx = -dx; dz = -dz }
    const ang = Math.atan2(-dz, dx); car.rotation.set(0, ang, 0); const T = car.userData.T; const mid = T.L / 2; car.position.set(x - Math.cos(ang) * mid, 0, z + Math.sin(ang) * mid); car.visible = true }

  // people: a small pool of articulated figures, posed per frame from st.people = [{ x, z, head, walk | stand | work, carry }]
  const people = Array.from({ length: 8 }, () => { const f = makeFigure(); f.visible = false; scene.add(f); return f })
  function pose(list = []) { people.forEach((f, i) => { const p = list[i]; f.visible = !!p; if (!p) return
    f.position.set(p.x, p.y ?? 0.15, p.z); f.rotation.y = p.head ?? 0; f.userData.carry(!!p.carry)
    if (p.walk != null) f.userData.walk(p.walk, p.speed ?? 1); else if (p.work != null) f.userData.work(p.work, p.crouch ?? 0); else f.userData.stand(p.stand ?? 0) }) }

  // ---------------------------------------------------------------- render one frame
  // st: the pipeline's state (light, pos | cam, look, fov, t, frame, focus, aperture, maxBlur, ...) plus this scene's own keys:
  //   cam: a key of CAMS (used when pos is not given); var: parked-car variant; fill, free, hero, occupyHeroBay: see layout();
  //   people: figures to pose (see pose()); cones: lamp cones in the haze; anim: ({ pool, hero, drive, park }) => moves cars for this frame (called after layout)
  function render(st) {
    layout(st.var ?? 0, { hero: st.hero ?? 1, free: st.free, occupyHeroBay: st.occupyHeroBay, fill: st.fill, anim: !!st.anim })
    if (st.anim) st.anim({ pool, hero, drive, park })
    coneMesh.visible = !!st.cones; pose(st.people)
    return P.frame({ ...st, pos: st.pos ?? CAMS[st.cam ?? 'window'], look: st.look ?? FOCUS, fov: st.fov ?? 5 })
  }
  return { render, project: P.project, pipeline: P, scene, camera: P.camera, CAMS, FOCUS, ENTRANCE, KERB_N, BAYW, HERO_BAY, hero, pool, lerp }
}
