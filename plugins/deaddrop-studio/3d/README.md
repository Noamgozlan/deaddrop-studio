# 3d: film-look three.js scenes, rendered frame by frame

This is the 3D side of the system. You build a place in code, light it like a film, and render stills and shots from it.

- **Rendering:** every frame is rendered headless by lemo-opuscar's renderer and encoded with ffmpeg.
- **Determinism:** every frame is a pure function of a state object and the time `t`. A shot can be split across workers and re-rendered exactly.

| | |
|---|---|
| ![night still](docs/still-night.jpg) | ![day still](docs/still-day.jpg) |
| `shot=still&v=night&cam=window&fov=20` | `shot=still&v=day&cam=window&fov=20` |

![last frame of the move](docs/move-end.jpg)
*The last frame of `shot=move`, a 4 s crane-and-push with a car passing and brackets locking onto the hero car.*

## What is in here

| Path | What it is |
|---|---|
| `lib/pipeline.js` | The look, reusable. It provides:<ul><li>a WebGL renderer with ACES filmic tone mapping, sRGB output and PCF shadows;</li><li>a sky dome with sun or moon, and image-based light captured from the scene itself (PMREM, cached per light preset);</li><li>GTAO ambient occlusion and a long-lens depth of field;</li><li>bloom on lights only, linear-exponential haze, and one 3D LUT grade;</li><li>grain, vignette and slight chromatic aberration;</li><li>light presets `day`, `morning`, `dusk`, `night`, with `blendLight` between them;</li><li>`worldUV`, which maps any material in world space with no UVs and no seams.</li></ul> |
| `lib/tex.js`, `lib/mtex.js` | Procedural, seeded textures painted on canvases at load: asphalt, paving, stone, stucco, grime, worn paint, foliage, bark, and a car-park overlay (oil stains, tyre polish, patches). Each returns its real size in metres per repeat. |
| `lib/cars.js` | Procedural saloon, hatchback and SUV, built from side profiles. Paint, glass, rubber, lamps and blank plates are drawn as zones in object space. Each car has a contact shadow. |
| `lib/figures.js` | Articulated figures (hips, knees, shoulders, elbows) with a walk cycle, plus stand, work and carry poses. `look: 'thermal'` gives unlit heat greys. |
| `examples/carpark/` | The example: a fictional residential car park at night or by day. `scene.js` builds it (blocks with lit windows, about eighty cars, lamps, trees, a far city), and `shots.js` holds three shots: `still`, `move` and `walkers`. |
| `index.html`, `main.js` | The page the renderer drives. It loads `examples/<scene>/`, picks a shot, draws the 3D frame onto a 2D canvas, then draws the overlay marks over it. |
| `tools/lut.py` | Writes the grades `grade/night.cube` and `grade/day.cube`, which are not shipped. The same `.cube` files grade footage with ffmpeg's `lut3d`, so 3D and footage share one look. |
| `ground/` | Optional fetchers for building on real ground (OpenStreetMap, terrain). They come with their licence notes. No map data is included. |

## Setup

You need the following:

- **Node 20 or later**, and **ffmpeg** on PATH.
- **Python 3 with numpy**, used only by `tools/lut.py`.
- **three r186**, installed by npm. The page refuses to run on any other revision.
- **The renderer: [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar)**, MIT licence, by its authors.
  - It is a separate project; this plugin does not include it.
  - Everything here was tested against commit `bebbbe1`.
  - Its `core/render/still.mjs` and `core/render/video.mjs` open the page in headless Chromium through playwright-core, call `window.render(t)` per frame, and pipe the frames to ffmpeg.

```sh
git clone https://github.com/lemomo-ai/lemo-opuscar ~/lemo-opuscar
cd ~/lemo-opuscar && git checkout bebbbe1
sh plugin/skills/lemo-opuscar/scripts/setup.sh deps   # lemo's own installer: npm packages + headless browser (see its core/README.md)
# if playwright says its browser is missing, either install it as it says, or set
# PLAYWRIGHT_CHROME=/path/to/chrome-headless-shell to use one you already have

cd <this 3d folder>          # better: copy it into your film's folder first
npm install                  # three@~0.186 into ./node_modules (the page's importmap points there)
python tools/lut.py          # writes grade/night.cube and grade/day.cube
```

Run the renderer on this folder itself, not on `examples/carpark/`.
- lemo serves the folder you pass, and `../` paths out of it resolve against lemo's own root.
- lemo's root has its own, older three in `node_modules`.
- Pass this folder and use `?scene=` to pick the example.

## Render

From the lemo-opuscar folder. Always pass `--out`, or still.mjs writes into `<this folder>/stills`.

```sh
# a still (the look test): light preset, camera position, lens
node core/render/still.mjs <path>/3d 1 --q "shot=still&v=night&cam=window&fov=20" --out /tmp/stills
#   v = night | day | dusk | morning      cam = window | window2 | kerb      fov = vertical degrees (5 = very long lens)
#   var = parked-car variant (a seed)     cones=1 shows the lamp cones in the haze     pr = pixel ratio (1 draft, 1.5 final)

# the camera move, 4 s at 24 fps (window.DUR comes from the shot)
node core/render/video.mjs <path>/3d --fps 24 --workers 2 --q "shot=move&pr=1" --out /tmp/move.mp4

# people on the pavement from eye height
node core/render/still.mjs <path>/3d 1 --q "shot=walkers&pr=1" --out /tmp/stills
```

Measured on one Windows desktop with a discrete GPU:
- the first frame takes about 30 s (texture painting and shader compilation);
- after that, a still takes about 0.1-0.3 s;
- the 96-frame move took 62-73 s with 2 workers at `pr=1`.

When WebGL falls back to software rendering, lemo prints a note and everything becomes much slower. On Linux you need GPU drivers. On macOS, lemo uses Metal.

Things to check in the render log:
- `LUT missing` means the grade was not applied. Run `tools/lut.py`.
- `three rNNN loaded, r186 expected` means `npm install` was not run in this folder.

## How a film uses it: states, then marks

The films never animate the 3D world with timelines or mutable state. A shot is a function, and the world is a renderer of states. The pattern has four parts.

**1. A state function per shot.** `at(u, t, q) -> state`, where `u` is 0..1 through the shot and `t` is film time in seconds. The state is a plain object: `{ light, pos | cam, look, fov, focus, aperture, var, people, anim, ... }`. Everything that moves is an eased function of `u`. In `examples/carpark/shots.js`, `move` interpolates the camera position, aim and focal length with an ease-in-out. The passing car is placed by `drive(car, bezier, u)`, so frame 57 does not need frames 0-56 to exist.

```js
move: { dur: 4, at: (u) => ({ light: 'night', pos: mix3(A, B, ease(u)), look: FOCUS, fov: lerp(22, 12.5, ease(u)),
                              anim: ({ pool, drive }) => drive(pool[k], path, u) }) }
```

A film keeps a table of these, keyed by the shot asset (`'K:arrival'`, `'K:wide'`, ...). The edit (a list of shots with start and end times) calls the right state function for each frame. Two shots can show the same place in different states: other cars parked (`var`), another light (`light: 'dusk'`, or `lightB` plus `lu` to blend), people placed or gone.

**2. Render offscreen, then draw onto the 2D frame.** The 3D world renders into its own WebGL canvas. The film's 2D canvas copies it with `g.drawImage(c3, 0, 0, W, H)` and then draws everything else on top: captions, cards, maps, the "reconstruction" tag. `main.js` here does exactly that.

**3. Marks are placed by projecting the world.** `world.project([x, y, z])` returns frame pixels plus a depth, and a depth over 1 means behind the camera. Brackets around a car or a person, a path drawn on the ground, or a label pinned to a door are all computed per frame from world positions. So they stay locked to the picture through any camera move, with no tracking. `bracketAround()` in `shots.js` is the minimal version.

The films used this for several devices:
- corner brackets that appear white and then "lock" amber at a given time;
- brackets where a source says a person stood, instead of drawing the person;
- a counter or clock pinned beside an object.

**4. Sub-frame sampling for motion blur (optional).** One film's world took `stAt(t)`, a function from any time to a state, instead of a single state. It rendered N samples at times spread across a 180° shutter, `t + ((i + 0.5)/N - 0.5) * shutter`, with a sub-pixel camera jitter per sample, and averaged them in a float target. That gives true motion blur and anti-aliasing. It only works because states are pure functions of time.

The pipeline here renders one sample per frame. To add the accumulation, keep the state function and wrap `frame()` in that loop.

Two rules the films learned the hard way:
- **Keep figures small or far.** Up close, the articulated figures read as mannequins (see the `walkers` still). The films used them small, through long lenses or thermal looks, or replaced them with brackets.
- **Say it on screen.** Every reconstructed shot carried a visible "reconstruction / illustration" tag. The example draws "EXAMPLE SCENE · FICTIONAL PLACE".

## Make your own scene

1. Copy `examples/carpark/` to `examples/<name>/`.
2. In `scene.js`, export `makeScene({ canvas, W, H, pr })`:
   - call `makePipeline(...)`;
   - add meshes to `P.scene`, using `P.worldUV(material, metresPerRepeat, 'xz' | 'tri')` for ground and walls;
   - react to light presets with `P.onLight(L => ...)` (lit windows, lamps);
   - keep effects out of the image light with `P.hideFromEnv(obj)`;
   - return `{ render(st), project }`, where `render` ends with `P.frame(st)`.
3. In `shots.js`, export `SHOTS = { name: { dur, at(u, t, q), overlay?(g, world, u, t, q) } }`.
4. Render with `--q "scene=<name>&shot=<shot>"`.

Pipeline state keys, for `P.frame(st)`:

| Key | What it does |
|---|---|
| `light` | A preset name. Add `lightB` and `lu` to blend between two presets. |
| `lit` | Overrides the preset's lit-window share. |
| `lamps` | Overrides the preset's lamp intensity. |
| `pos`, `look` | Camera position and aim, in metres. |
| `fov` | Vertical angle in degrees. |
| `near`, `far` | Camera clip planes. |
| `breath` | Handheld drift. `0` locks the camera off. |
| `focus` | Focus distance in metres. It defaults to the distance to `look`. |
| `aperture` | Strength of the depth of field. |
| `maxBlur` | Cap on the blur, in pixels. `0` turns depth of field off. |
| `ao: false` | Turns ambient occlusion off. |
| `grain` | Grain amount. |
| `dim` | Darkens the frame, under cards. |
| `frame` | Grain seed. It defaults to `round(t * 30)`. |

Global patches made by `pipeline.js` at import:
- objects with `userData.noAO = true` are skipped by GTAO;
- `FogExp2` is made linear-exponential.

## Licence notes

- **three.js:** MIT. It is installed from npm, not vendored.
- **lemo-opuscar:** MIT. It is a separate download from its own repository.
- **The code in this folder:** original code of this project, under the plugin's MIT licence.
- **Fonts:** none are used. The overlay uses the system UI font.
