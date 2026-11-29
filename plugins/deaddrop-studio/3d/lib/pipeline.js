// The film look for a three.js scene, as one reusable pipeline: physical renderer (ACES filmic tone mapping, sRGB out, shadows),
// a gradient sky dome with sun/moon, image-based light captured from the scene itself (PMREM, cached per light preset),
// GTAO ambient occlusion, a long-lens depth of field, bloom on lights only, linear exponential haze, one 3D LUT grade,
// and a finish pass (film grain, vignette, slight chromatic aberration, lift/gain).
//
// The rule that makes it a film tool: every frame is a pure function of a state object and the time t.
// Nothing accumulates between frames, so any frame can be rendered alone, in any order, by any number of workers.
//
//   const P = await makePipeline({ canvas, W: 1920, H: 1080, pr: 1.5 })
//   ... add meshes to P.scene, use P.worldUV(material, metresPerRepeat) for seam-free world-space texturing ...
//   P.onLight((L) => { /* scene-specific reaction to a light preset: lamps, lit windows */ })
//   P.frame({ light: 'night', pos: [x, y, z], look: [x, y, z], fov: 20, t })   // renders one frame, returns the canvas
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { LUTPass } from 'three/addons/postprocessing/LUTPass.js'
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js'

// Two global patches, applied once when this module loads:
// 1. objects with userData.noAO = true (decals, additive glows, transparent cards) are left out of the AO depth/normal pass;
// 2. FogExp2 is made linear-exponential (1 - exp(-d * z)) instead of squared, which reads more like real haze on long lenses.
const _ov = GTAOPass.prototype._overrideVisibility
GTAOPass.prototype._overrideVisibility = function () { _ov.call(this); const c = this._visibilityCache; this.scene.traverse((o) => { if (o.userData.noAO && o.visible) { o.visible = false; c.push(o) } }) }
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )', '1.0 - exp( - fogDensity * vFogDepth )')

export const lerp = (a, b, u) => a + (b - a) * u
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const ss = (u) => u * u * (3 - 2 * u)
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

// ---------------------------------------------------------------- light presets
// sunEl/sunAz: degrees (az 0 = north, 90 = east); sunI: directional intensity; envI: image-light intensity; zen/hor/gnd: sky colours;
// fog/fogD: haze colour and density; exp: tone-mapping exposure; lit: share of windows lit (0..1); winI: window brightness;
// lamps: street lamps 0..1; bloomT: bloom threshold; day: 1 = day grade, 0 = night grade; shR: shadow softness; moon: draw a moon disc.
const C = (r, g, b) => [r, g, b]
export const LIGHTS = {
  day: { sunEl: 34, sunAz: 205, sunI: 1.6, sunC: C(1, 0.95, 0.88), envI: 1.1, zen: C(0.5, 0.58, 0.7), hor: C(0.86, 0.86, 0.86), gnd: C(0.45, 0.43, 0.4), fog: C(0.76, 0.77, 0.79), fogD: 0.0011, exp: 0.66, lit: 0.0, winI: 0.4, lamps: 0, bloomT: 6, day: 1, shR: 7, moon: 0 },
  morning: { sunEl: 14, sunAz: 118, sunI: 3.0, sunC: C(1, 0.84, 0.66), envI: 0.85, zen: C(0.3, 0.42, 0.62), hor: C(0.72, 0.68, 0.62), gnd: C(0.3, 0.27, 0.24), fog: C(0.62, 0.6, 0.58), fogD: 0.0014, exp: 0.74, lit: 0.04, winI: 0.6, lamps: 0, bloomT: 5, day: 1, shR: 3, moon: 0 },
  dusk: { sunEl: -2, sunAz: 250, sunI: 0, sunC: C(1, 0.6, 0.4), envI: 1.0, zen: C(0.05, 0.08, 0.17), hor: C(0.42, 0.3, 0.26), gnd: C(0.06, 0.05, 0.05), fog: C(0.16, 0.14, 0.15), fogD: 0.004, exp: 1.6, lit: 0.35, winI: 0.8, lamps: 0.8, bloomT: 1.6, day: 0.3, shR: 3, moon: 0 },
  night: { sunEl: 40, sunAz: 140, sunI: 0.42, sunC: C(0.55, 0.68, 1.0), envI: 0.9, zen: C(0.008, 0.013, 0.03), hor: C(0.05, 0.05, 0.065), gnd: C(0.012, 0.012, 0.014), fog: C(0.035, 0.04, 0.055), fogD: 0.0055, exp: 1.45, lit: 0.36, winI: 0.85, lamps: 1, bloomT: 1.0, day: 0, shR: 2, moon: 1 },
}
// a light between two presets (u 0..1); the image light switches at u = 0.5 (it is cached per preset key)
export function blendLight(a, b, u, lights = LIGHTS) { const A = lights[a], Bb = lights[b]; const o = {}; for (const k in A) o[k] = Array.isArray(A[k]) ? A[k].map((v, i) => lerp(v, Bb[k][i], u)) : lerp(A[k], Bb[k], u); o.key = u < 0.5 ? a : b; return o }

// ---------------------------------------------------------------- the pipeline
// opts: canvas, W, H (CSS pixels of the frame), pr (pixel ratio: 1 for drafts, 1.5-2 for finals), lights (preset table),
//       lutBase (folder URL holding night.cube and day.cube; made by tools/lut.py), envPos (where the image light is captured),
//       shadowBox (half size in metres of the sun's shadow camera), shadowTarget, shadowSize
export async function makePipeline({ canvas, W = 1920, H = 1080, pr = 1.5, lights = LIGHTS, lutBase = new URL('../grade/', import.meta.url).href,
  envPos = [0, 2.5, 0], shadowBox = 75, shadowTarget = [0, 0, 0], shadowSize = 4096 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x222222, 0.003)
  const camera = new THREE.PerspectiveCamera(5, W / H, 1, 4000)
  const anisotropy = renderer.capabilities.getMaxAnisotropy()

  // world-space mapping (no UVs needed, no tiling seams): planar on xz for ground ('xz'), triplanar for walls ('tri').
  // m = metres per texture repeat. extra / rextra: GLSL appended after the map and roughness chunks (vWp = world position,
  // vWn = world normal). mat.userData.u: extra uniforms, mat.userData.decl: their GLSL declarations.
  const worldUV = (mat, m, mode = 'xz', extra = '', rextra = '') => { mat.onBeforeCompile = (sh) => { mat.userData.sh = sh; Object.assign(sh.uniforms, mat.userData.u ?? {})
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vWp = (modelMatrix*vec4(transformed,1.)).xyz; vWn = normalize(mat3(modelMatrix)*objectNormal);`)
      const uvx = mode === 'xz' ? 'vWp.xz' : '(abs(vWn.x) > 0.5 ? vWp.zy : (abs(vWn.y) > 0.5 ? vWp.xz : vWp.xy))'; const UV = `(${uvx}/${m.toFixed(2)})`; const sub = (c) => c.replace(/vMapUv|vNormalMapUv|vRoughnessMapUv/g, UV)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; varying vec3 vWn; ${mat.userData.decl ?? ''}`)
        .replace('#include <map_fragment>', sub(THREE.ShaderChunk.map_fragment) + '\n' + extra)
        .replace('#include <normal_fragment_begin>', sub(THREE.ShaderChunk.normal_fragment_begin))
        .replace('#include <normal_fragment_maps>', sub(THREE.ShaderChunk.normal_fragment_maps))
        .replace('#include <roughnessmap_fragment>', sub(THREE.ShaderChunk.roughnessmap_fragment) + '\n' + rextra) }
    mat.customProgramCacheKey = () => 'wuv' + m + mode + extra.length + rextra.length + (mat.userData.decl ?? '').length }

  // ---------------------------------------------------------------- sky dome (gradient, sun/moon, a thin fbm cloud layer)
  const skyU = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, sunI: { value: 0 }, moon: { value: 0 }, glow: { value: 0 } }
  const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 zen, hor, gnd, sunDir, sunC; uniform float sunI, moon, glow; varying vec3 vD;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.; for (int i = 0; i < 5; i++){ s += a*vn(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, zen, pow(clamp(y,0.,1.), 0.5)); c = mix(c, gnd, smoothstep(0.0, -0.06, y));
        c += vec3(0.5, 0.28, 0.12)*glow*exp(-max(y,0.)*9.);
        float sd = max(dot(d, normalize(sunDir)), 0.); c += sunC*(pow(sd, 8.)*0.2 + pow(sd, 90.)*0.5)*sunI; c += sunC*smoothstep(0.99965, 0.9998, sd)*30.*moon;
        if (y > 0.) { vec2 uv = d.xz/(y+0.1)*1.4; float cl = smoothstep(0.4, 0.85, fbm(uv)); c = mix(c, mix(hor, zen, 0.5)*1.08 + vec3(0.03,0.02,0.015)*glow, cl*0.55*smoothstep(0.,0.2,y)); }
        gl_FragColor = vec4(c, 1.); }` })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; sky.userData.noAO = true; scene.add(sky)
  const pmrem = new THREE.PMREMGenerator(renderer); const envCache = new Map()
  // sun (or moon) and a faint night fill
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -shadowBox, right: shadowBox, top: shadowBox, bottom: -shadowBox, near: 10, far: 600 }); sun.target.position.set(...shadowTarget); scene.add(sun, sun.target)
  const hemi = new THREE.HemisphereLight(0x8899bb, 0x2a2018, 0); scene.add(hemi)

  // ---------------------------------------------------------------- post: render -> GTAO -> DOF -> bloom -> tone map/sRGB -> LUT -> finish
  const rt = new THREE.WebGLRenderTarget(W * pr, H * pr, { type: THREE.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(W, H)
  composer.addPass(new RenderPass(scene, camera))
  const gtao = new GTAOPass(scene, camera, W * pr, H * pr); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = 1
  gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 })
  composer.addPass(gtao)
  // depth of field: circle of confusion from GTAO's depth texture, a 48-tap golden-angle gather that does not bleed sharp pixels
  const dof = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: gtao.depthTexture }, uNear: { value: 1 }, uFar: { value: 4000 }, uFocus: { value: 80 }, uA: { value: 4 }, uMax: { value: 10 }, uRes: { value: new THREE.Vector2(W * pr, H * pr) }, uPR: { value: pr } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform float uNear, uFar, uFocus, uA, uMax, uPR; uniform vec2 uRes; varying vec2 vUv;
      float lin(float d){ float z = d*2.-1.; return (2.*uNear*uFar)/(uFar+uNear - z*(uFar-uNear)); }
      float coc(vec2 uv){ float z = lin(texture2D(tDepth, uv).x); return clamp(uA*abs(1. - uFocus/z), 0., uMax)*uPR; }
      vec3 fin(vec3 c){ return (any(isnan(c)) || any(isinf(c))) ? vec3(0.) : max(c, vec3(0.)); }
      void main(){ float c0 = coc(vUv); vec4 acc = vec4(fin(texture2D(tDiffuse, vUv).rgb), 1.); if (uMax <= 0.01) { gl_FragColor = vec4(acc.rgb,1.); return; }
        const int N = 48; float ga = 2.39996323;
        for (int i = 1; i < N; i++) { float rr = sqrt(float(i)/float(N)); float th = float(i)*ga; vec2 o = vec2(cos(th), sin(th))*rr; vec2 uv = vUv + o*max(c0, 0.)/uRes;
          float cs = coc(uv); float w = smoothstep(rr*c0 - 1.5, rr*c0, cs); acc += vec4(fin(texture2D(tDiffuse, uv).rgb), 1.)*w; }
        gl_FragColor = vec4(acc.rgb/acc.w, 1.); }` })
  dof.uniforms.tDepth.value = gtao.depthTexture   // ShaderPass clones its uniforms (and a texture with them): point it back at the real depth
  composer.addPass(dof)
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.6, 1.0); composer.addPass(bloom)
  composer.addPass(new OutputPass())
  const lutPass = new LUTPass({ intensity: 0.7 }); composer.addPass(lutPass)
  // the grade: night.cube and day.cube from tools/lut.py. A missing file is not fatal (the LUT pass just switches off) but is reported.
  const LUTS = {}; const lutMissing = []
  for (const n of ['night', 'day']) { try { const r = await fetch(new URL(`${n}.cube`, lutBase)); if (!r.ok) throw new Error(r.status); LUTS[n] = new LUTCubeLoader().parse(await r.text()).texture3D } catch (e) { LUTS[n] = null; lutMissing.push(n) } }
  if (lutMissing.length) console.warn(`[pipeline] LUT missing: ${lutMissing.join(', ')} (run tools/lut.py); rendering without that grade`)
  const finish = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uFrame: { value: 0 }, uGrain: { value: 0.05 }, uVig: { value: 0.28 }, uRes: { value: new THREE.Vector2(W * pr, H * pr) }, uDim: { value: 0 }, uPR: { value: pr }, uCA: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uFrame, uGrain, uVig, uDim, uPR, uCA; uniform vec2 uRes; uniform vec3 uLift, uGain; varying vec2 vUv;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 q = vUv - 0.5; float e = dot(q, q); vec2 o = q*e*0.006*uCA;
        vec3 c = vec3(texture2D(tDiffuse, vUv + o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - o).b);
        c = uLift + c*uGain*(1. - uLift);
        vec2 px = floor(vUv*uRes/max(1.,uPR*0.75)); float g = (h(px + vec2(uFrame*17.31, uFrame*9.17)) + h(px*1.37 + vec2(uFrame*3.7, uFrame*11.3)) - 1.);
        float l = dot(c, vec3(0.299,0.587,0.114)); c += g*uGrain*(0.35 + 0.65*(1. - abs(l*2.-1.)));
        c *= 1. - uVig*smoothstep(0.25, 0.85, dot(q*vec2(1.25,1.),q*vec2(1.25,1.))*2.); c *= 1. - uDim; gl_FragColor = vec4(c, 1.); }` })
  composer.addPass(finish)

  // ---------------------------------------------------------------- light
  const lightHooks = [], envHidden = new Set()
  const onLight = (fn) => { lightHooks.push(fn) }            // scene reacts to a light: fn(L)
  const hideFromEnv = (...objs) => { for (const o of objs) envHidden.add(o) }   // not captured into the image light (effects, marks)
  const resolveLight = (st) => { const L = st.lightB ? blendLight(st.light, st.lightB, st.lu ?? 0, lights) : { ...lights[st.light ?? 'night'], key: st.light ?? 'night' }
    if (st.lit != null) L.lit = st.lit; if (st.lamps != null) L.lamps = st.lamps; return L }
  function setLight(L) {
    const el = L.sunEl * Math.PI / 180, az = L.sunAz * Math.PI / 180; const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
    skyU.zen.value.setRGB(...L.zen); skyU.hor.value.setRGB(...L.hor); skyU.gnd.value.setRGB(...L.gnd); skyU.sunDir.value.copy(dir); skyU.sunC.value.setRGB(...L.sunC); skyU.sunI.value = L.day > 0.5 ? 1.0 : 0.5; skyU.moon.value = L.moon; skyU.glow.value = (1 - L.day) * 0.35
    sun.color.setRGB(...L.sunC); sun.intensity = L.sunEl > -1 ? L.sunI : 0; sun.position.copy(sun.target.position).addScaledVector(dir, 300); sun.shadow.radius = L.shR
    hemi.intensity = L.day > 0.5 ? 0 : 0.06
    scene.fog.color.setRGB(...L.fog); scene.fog.density = L.fogD
    renderer.toneMappingExposure = L.exp; bloom.threshold = L.bloomT
    for (const fn of lightHooks) fn(L)
    lutPass.lut = LUTS[L.day > 0.5 ? 'day' : 'night']; lutPass.enabled = !!lutPass.lut
    // the image light: the scene itself rendered into a cube from envPos, once per preset key (deterministic, so cache-safe)
    const key = L.key + (L.envTag ?? ''); if (!envCache.has(key)) { scene.environment = null; const was = [...envHidden].map((o) => [o, o.visible]); for (const o of envHidden) o.visible = false
      envCache.set(key, pmrem.fromScene(scene, 0.02, 0.5, 1900, { size: 256, position: new THREE.Vector3(...envPos) }).texture); for (const [o, v] of was) o.visible = v }
    scene.environment = envCache.get(key); scene.environmentIntensity = L.envI
  }

  // ---------------------------------------------------------------- one frame
  // st: { light | light+lightB+lu, lit, lamps, pos, look, fov, near, far, t, frame, breath, focus, aperture, maxBlur, ao, grain, dim }
  //   pos/look: camera position and aim (metres); fov: vertical degrees (long lenses are small numbers: 5 = about a 270 mm on full frame)
  //   breath: hand-held drift of the aim (1 = default, 0 = locked off); focus: metres (default: the distance to look)
  //   aperture: CoC scale; maxBlur: CoC cap in pixels (0 turns DOF off); ao: false turns GTAO off; dim: 0..1 darkening for cards over it
  function frame(st, L = resolveLight(st)) {
    setLight(L)
    const P = st.pos, look = st.look ?? [0, 0, 0]
    camera.position.set(...P); camera.fov = st.fov ?? 20; camera.near = st.near ?? 1; camera.far = st.far ?? 4000; camera.updateProjectionMatrix()
    const br = st.breath ?? 1, t = st.t ?? 0; const d = Math.hypot(look[0] - P[0], look[1] - P[1], look[2] - P[2])
    camera.lookAt(look[0] + Math.sin(t * 0.41 + 1.3) * 0.0006 * d * br, look[1] + Math.sin(t * 0.33 + 0.4) * 0.0005 * d * br, look[2])
    dof.uniforms.uNear.value = camera.near; dof.uniforms.uFar.value = camera.far
    dof.uniforms.uFocus.value = st.focus ?? d; dof.uniforms.uA.value = st.aperture ?? 6; dof.uniforms.uMax.value = st.maxBlur ?? 10
    gtao.enabled = st.ao !== false
    finish.uniforms.uFrame.value = st.frame ?? Math.round(t * 30); finish.uniforms.uDim.value = st.dim ?? 0; finish.uniforms.uGrain.value = st.grain ?? (L.day > 0.5 ? 0.035 : 0.05)
    finish.uniforms.uLift.value.set(...(L.day > 0.5 ? [0.02, 0.02, 0.022] : [0.008, 0.01, 0.016])); finish.uniforms.uGain.value.set(...(L.day > 0.5 ? [1, 0.99, 0.96] : [0.96, 0.98, 1.04]))
    composer.render(0); return canvas
  }
  // world point -> frame pixels [x, y, depth]; depth > 1 means behind the camera (do not draw a mark there)
  const _pv = new THREE.Vector3()
  const project = (p) => { _pv.set(p[0], p[1], p[2]).project(camera); return [(_pv.x + 1) / 2 * W, (1 - _pv.y) / 2 * H, _pv.z] }
  return { renderer, scene, camera, composer, worldUV, anisotropy, onLight, hideFromEnv, resolveLight, setLight, frame, project,
    passes: { gtao, dof, bloom, lutPass, finish }, sky, sun, hemi, lights, lutMissing, W, H, pr }
}
