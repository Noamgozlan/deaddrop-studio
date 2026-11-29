# Film brief: The Chemist (the English example)

A one-minute demonstration of the engine: an intelligence story told in a documentary operator-screen style.
**The story is fictional:** the codename, the unit, the city of Vessen, Port Aske, the newspaper *The Vessen Ledger* and the
map's coast (the Ashfall Coast, the Pale Sea) were invented for this example. It makes no claim about any real person,
country, event or organisation, and it says so on screen ("FICTIONAL STORY" on the rail from the first frame, and the line
under the question card).

Every picture is made here: six shots of a fictional car park rendered from the plugin's 3D toolkit (`3d/examples/vessen`,
imported by `make_footage.mjs` as reconstructions), the drawn map (`map.json`, an invented coast), and the devices drawn in
code. The music and effects are synthesized by `tools/score.py` and `tools/mix.py`. The default voice is silent: the
subtitles carry the narration.

- **Story in one line:** a man with no name and no face is found through one car park.
- **The one question:** how do you find a man who has no face?
- **Shape:** a cold open on the moment (the lock, readable with the sound off in the first seconds), the question, the story
  from the start, then back to the moment.
- **Spine:** three conditions (THE PLACE, THE MAN, THE MOMENT), lamps in the top bar and on the spine board.
- **Devices (11):** feed, wall, title, map, timeline, evidence, citation, spine, document, versions, clock.
- **Footage:** k_e_lock, k_e_arrive, k_e_walk, k_e_dusk, k_e_day, k_e_wide (3D, `kind: "3d"`, each the picture of at most two shots).
- **Music:** dread under the cold open, pulse under the background, operation from the stakeout on, a reveal on the
  question card and on the last lock (riser, half a second of silence, a hit), coda at the end.
- **Language:** `"lang": "en"`. The Hebrew example (`films/example-he`, הרוקח) tells a version of the same story right to left.
