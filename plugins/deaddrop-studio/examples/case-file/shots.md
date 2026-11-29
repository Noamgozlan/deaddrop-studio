# The Chemist: shot list

Stages 4 to 6 output. The shot list is the engine's own file, not a copy:
[`engine/films/example/shots.json`](../../engine/films/example/shots.json). Its format is described in
[`engine/SPEC.md`](../../engine/SPEC.md) and checked against
[`engine/shots.schema.json`](../../engine/shots.schema.json).

In short: 13 shots using 11 devices (feed, wall, title, map, timeline, evidence, citation, spine, document, versions,
clock). Six 3D clips of the fictional car park (`3d/examples/vessen`) are imported as reconstructions; each is the picture
of at most two shots. The map is drawn from [`engine/films/example/map.json`](../../engine/films/example/map.json), an
invented coast.

To build it, follow section 2 of the [engine README](../../engine/README.md) in a project created with `init.mjs`.
