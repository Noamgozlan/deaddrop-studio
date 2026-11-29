# The Chemist: outline

Stage 2 output, in the form of section 6 of [`script.md`](../../skills/documentary-studio/references/script.md), written
against [factcheck.md](factcheck.md). The film is a 70-second demonstration, so every chapter is a few sentences; the
structure is the same as for a 12-minute film.

## 1. Title

- Recommended (the `titles.md` form: "How did …?", the target as a superlative, the constraint after a comma):
  **How did one car park give away the man no one had ever seen?**
- Alternative (different hook): **One car park. Six years. The man nobody has seen.**
- Alternative (careful form, without the actor): **How was the man no one had ever seen found in one car park?**

Word check:
- "the unit": named only in S2 (Account A). The unit never confirmed the operation, so the careful form drops it, and the
  description's first line says the story is fictional.
- "no one had ever seen": rests on S1 ("has never been seen, and no photograph of him exists").
- "one car park": S2 and the last shot; S3 does not contradict it.

The question card in the film asks the plainer "How do you find a man who has no face?". The title and the card promise
the same thing.

## 2. One event, one question

- **Event:** the night the camera in car park 4 locks onto the blue car.
- **Question:** "How do you find a man who has no face?" Asked on the question card at 0:17 (before 1:00).
- **Answered:** in the last shot ("This time, everyone sees him"), through the three conditions.

## 3. The spine

| # | Condition (as said) | Source | Set up in | Met in |
|---|---|---|---|---|
| 1 | The place | S2 | ch 3 "To take him…" | ch 3 "three nights running" |
| 2 | The man | S2 | ch 3 | ch 4 "everyone sees him" |
| 3 | The moment | S2 | ch 3 | ch 4 "the blue car comes back" |

Set-ups and payoffs:
- "Two forty-two" opens the film and returns on the clock card in chapter 4.
- "No face" (ch 1) is paid off by "everyone sees him" (ch 4).
- The blue car of the first shot is the car of the last shot.

## 4. Chapters

| # | id | Title | Characters | Its question | What it does | Ends on (hook) |
|---|---|---|---|---|---|---|
| 1 | open | No face | about 225 | who is in the car? | the strongest moment first: the lock | "Not one photograph." then the question card |
| 2 | trail | Six cold years | about 280 | how did the trail start? | background, only what the event needs | "no one has ever seen him" |
| 3 | plan | Three conditions | about 265 | what does the unit need? | the spine, the place met, the versions | "The two accounts never agree." |
| 4 | night | Everyone sees him | about 80 | **climax** | the moment and the man | the last lock |

The climax is the shortest chapter here only because the demo is one minute long. In a full film it is the longest
(about a fifth of the running time) and a twist follows it.

## 5. Narration total

About 840 characters (157 words) of narration, plus a 3.2 s question card and a 2.5 s end hole: about 70 s with the silent
voice. Voice cost: none with `--voice silent`. For a paid voice, run `node tools/voice.mjs films/example --eleven --dry`
first, show the user the estimate and wait for a yes.

## 6. Real-voice holes

| id | Chapter | Opens after | Source file and seconds | What is said |
|---|---|---|---|---|
| q | 1 | "Not one photograph." | none (question card, 3.2 s) | the question on screen |
| end | 4 | "everyone sees him" | none (2.5 s) | the last image holds |

A real film would use 3 to 8 second clips of real voices here. This example has no real material.

## 7. Structure rules

- One event and one question: yes.
- Spine set up early and paid off: yes, three conditions on lamps.
- Forward in time after one flash-forward (the cold open): yes.
- Every chapter ends on a hook: yes.
- Climax is the longest chapter: **no**, demo length (see above).
- Twist after the climax: **no**, demo length.
- Disputes as a line inside the story: yes (the versions card: three officers or five).
- Small set-ups paid off: yes, three.

## 8. Data rules

- Topic class: an operation told from the team's side.
- No date, hour, place or name in the first 10 s: **broken on purpose for the demo.** The first line says "Two forty-two"
  and "Vessen". In a real film, open on the lock and the paradox ("a camera locks onto a car; the man inside has no
  face") and move the hour to chapter 4.
- The question before 1:00: yes, at 0:17.
- Length window: not applicable (demo).
- Big short on-screen text, readable muted: yes ("Six years hunting. One blue car." on the first feed).
- Spoken invitation and related film: none (first film). Add both in a real film.
