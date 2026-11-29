# Film brief: הרוקח (the Hebrew example)

A 67-second demonstration of the engine: a Hebrew intelligence story told in a documentary operator-screen
style. **The story is fictional:** the codename, the unit, the city of קרסל, נמל אבן, the newspaper יומון המפרץ and the map's
coast were invented for this example. It makes no claim about any real person, country, event or organisation, and it
says so on screen (the opening notice and "סיפור בדוי" on the rail all through).

Every picture is made here: five shots of a fictional car park rendered from the plugin's 3D toolkit
(`3d/examples/stakeout`, imported by `make_footage.mjs` as reconstructions), the drawn map (`map.json`, an invented coast),
and the devices drawn in code. The music and effects are synthesized by `tools/score.py` and `tools/mix.py`. The default voice
is silent: the subtitles carry the narration (there is no free offline Hebrew voice of narration quality).

- **Story in one line:** a man with no name and no face is found through one car park.
- **The one question:** how do you find a man who has no face?
- **Shape:** a tense cold open on the moment (the lock), the question, then the story from the start, then back to the moment.
- **Spine:** three conditions (המקום, האיש, הרגע), lamps in the top bar and on the spine board.
- **Devices (10):** title, feed, wall, map, evidence, citation, spine, document, versions, clock.
- **Footage:** k_s_lock, k_s_arrive, k_s_day, k_s_dusk, k_s_wide (3D, `kind: "3d"`, each the picture of at most two shots).
- **Music:** dread under the cold open, pulse under the background, operation from the stakeout on, a reveal on the
  question card and on the last lock (riser, half a second of silence, a hit), coda at the end.
