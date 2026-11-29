# Research: topic, sources, fact check

This file covers what happens before a word of script exists: choosing the topic, checking the gap, gathering sources, writing `factcheck.md`, and wording claims that are sensitive or disputed.

Most of the evidence below comes from a small sample: one young documentary channel in this genre, over a few weeks and a small number of public films. Treat every figure as a hint from that sample, not a law. Re-measure on your own channel (see `improve-loop.md`).

---

## 1. Choosing the topic

The topic decides the launch more than anything inside the film does. In the sample, in the same week, with the same title form and thumbnail style, launches differed about tenfold by topic class alone.

### 1.1 What the numbers showed

| Topic class | Launch, relative | Confidence |
|---|---|---|
| A recent operation against the audience's main adversary, with a method that sounds impossible | The best launches by far, several times any other class | High (a few films) |
| A national legend with a new fact | Close to the best | One film |
| A classic operation that rival channels have already told | A fraction of the best, still climbing slowly | Two films |
| Foreign heists and scams, with no local angle | The lowest, even with good retention (one held well over half of the film on average) | Two films |
| Secondary or regional adversaries rather than the main one | Lower and very uneven | A few films; may be confounded by upload frequency |

What this suggests for any channel:
- Find your audience's version of "the main adversary, recent, impossible method", then stay close to it.
- A story your audience has a stake in beats a better-made story they don't.
- Good retention does not rescue a topic the home feed won't show. The foreign heists held viewers well and still got few views.
- When views dropped as topics drifted away from the core class, three causes were possible: the topic shift, too frequent uploads, and titles that all looked alike. They were never separated. Keep that in mind before you blame one of them.

### 1.2 The one-sentence test

A topic must pass this test: a person, a ticking clock, and something going wrong. It should make a listener say "what? how?" in one sentence.

Topics that failed in practice:
- **The hero is not a person.** A film whose hero was a technology, with no person in danger and no single moment, bored its test audience. A strong 3D recipe did not save it.
- **No action scene.** A mysterious death with disputed versions read as calm whatever the music did. A calm story plus a calm score makes a calm film.
- **A life story with no single event.** It reads like a timeline. See `script.md`.

Prefer:
- topics with a real action set piece (a raid, a rescue, a chase, a strike);
- topics with real released footage and real voices;
- topics that continue a film you already have: the same adversary, the same place or the same people.

One film was written as the direct sequel of an earlier one ("remember that name"). It launched many times faster than two unrelated films uploaded the day before. This is the likeliest reading, but it was not proven, because the same-viewer overlap could not be measured.

### 1.3 Length follows the topic

Pick a topic by how much real story it holds. If you want a long film, choose a saga with several stages and many twists. Never pick a thin topic and pad it to length (see `script.md`, length).

---

## 2. The gap check against rival channels

Before committing, check what already exists in your language on the topic.

**Method:**
1. Search YouTube for the topic in your language, using several spellings of each name. Use the Data API or a script that collects about 50 results per query.
2. Keep only results of 4 minutes or longer, in your language, that are actually on the topic.
3. Sweep the full upload lists of the channels that make the same kind of film. Search alone misses some of their films.
4. Note the views and the age of every match.

**Rules:**
- **Skip a topic that a rival has already told well,** that is, with a narrated 8 to 20 minute documentary that clearly did well for its niche (set your own bar from your rivals' medians). In the sample, classic operations were saturated within weeks: one story already existed four times, others three times, and one rival's version of a classic had several times our eventual views before ours came out.
- **Treat demand as evidence.** Look for at least one video on the subject, by anyone (broadcasters included), well above the niche's typical numbers. Broadcaster demand does not always transfer to independent channels: one subject had large broadcaster numbers, while both independent films on it were low.
- **Record what "no film exists" means.** It means none was found among the 50 most relevant results. It is not a census.
- **Check the news.** A live news moment is the strongest outside force. The independent films that grew fastest each rode a just-released operation or a breaking event.
- **Re-run the gap check just before you start.** New channels in a niche publish fast.

Score the topic against a short checklist:

- [ ] It sits in your channel's proven topic class, or it is a deliberate exception.
- [ ] Its method can be said in about five words and sounds impossible.
- [ ] No strong film exists in your language.
- [ ] There is proven demand: at least one video on the subject well above the niche's typical numbers.
- [ ] It continues a film you already have, and that film is named.

If it fails two of these, expect a launch like the classics or lower.

---

## 3. Gathering sources

### 3.1 Rules

- **Read every source yourself.** Every fact, number and name in the film has a source you actually read. Nothing is invented, and nothing is taken from a search snippet without saying so.
- **Save what you read.** Keep the raw text of every page as a file in `<project>/<film>/research/`, named in the fact check, so the claim can be re-checked later.
- **Paywalls.** Do not get around a paywall. Read licensed syndications or other outlets that quote the piece, and say which copy carries each fact. Mark the facts that rest only on a summary (⚠), and have someone with access read the original before voicing.
- **Tertiary sources (encyclopaedias)** are for leads. Cite them only where marked.
- **Quotes you have only in translation** are marked as back-translations. Get the original words before voicing, or better, play the person's own voice.
- **Find the real pronunciation of every name** while you research: national-language encyclopaedia entries with vowel marks, the person's own usage, news broadcasts. Record it for the voice step (see `voice-and-sound.md`).

### 3.2 Real material to collect during research

The films that worked were built on real material. Collect it as part of research:
- news footage and the real voices of the people in the story;
- official videos and presentations;
- photos with a free licence (Wikimedia Commons, public domain, CC BY);
- court and police documents;
- the subjects' own recordings and posts.

**Practical points:**
- **Check every image before you write a word about it.** File names and catalogue captions lie. In practice, a photo catalogued as a building turned out to show a man alone on a balcony, and a photo labelled as one aircraft showed a different one. A date or place you did not read in the source does not go on screen.
- **Record each asset in `credits.json`:** source, author, licence, URL and what it shows. On-screen credits come from this file only.
- **Pace downloads.** Wikimedia rate-limits bursts of original-file downloads. Use a descriptive User-Agent and slow down: about one request every 15 to 30 seconds.
- **Don't let one source carry a film.** A film that leaned on dozens of clips from a single broadcaster's series carried a Content ID risk to its revenue. Mix sources, keep each clip short, and record them all.

---

## 4. The fact-check file (`factcheck.md`)

Write it before the outline, and keep it next to the script. The script is checked against it line by line.

### 4.1 Structure

```
# <Film>: fact check

Written <date>. Every line carries the source I actually read and a tag.

Tags:
[CONFIRMED] stated officially and not disputed by anyone
[<OUTLET>]  reported by that outlet only (for example [LEDGER], [HERALD])
[<SIDE>]    an official or state-media claim of one side (for example [STATE-A], [STATE-B])
[DISPUTED]  sources contradict each other

<One paragraph on what the film may and may not state flatly,
 e.g. "X never claimed this. Nothing in the narration may say 'X did it'
 without 'according to <outlet>' or 'attributed'.">

## Sources
S1  <outlet>, <author>, "<headline>", <date>. <URL>
    (how it was read: in full / syndicated copy / summary only; saved as research/<file>.txt)
S2  ...

## 1. Who / what            <- one section per stretch of the story,
## 2. Before                    in story order
## 3. The plan (the spine)
## 4. The day
## ...
   - <fact>. (S3) [TAG]  ⚠ if it rests on a summary only

## N-2. What the film must not say
## N-1. A note on the title
## N.   The five least certain facts in the narration
```

### 4.2 Rules for the content

- **Cover the whole chain of events.** Every link in the story gets a line in the fact check and is ticked off in the script, so no part is skipped and nothing is filler.
- **Keep records apart from allegations.** Write what is on the record separately from what is alleged or reported by one outlet, and keep the tags.
- **Write a "What the film must not say" section.** Typical entries:
  - that a government confirmed what it never confirmed;
  - names of agents, or the nationality of a team beyond what was published;
  - routes, borders or methods that were never published;
  - where an operator sat, if that is only one outlet's gloss;
  - injuries or names of private people (bodyguards, staff, detainees);
  - what someone thought or said, beyond the reported quotes.
- **Write a "Five least certain facts" section.** It tells the voice and review steps exactly where the risk is.
- **Check numbers against each side.** Where sources disagree on a number (bullets, minutes, kilometres), the narration takes a form every source allows ("a little after half past one", "about two months"), or the film says the sources differ.
- **Check every date and place caption against `credits.json` before the master.** On one film a scan at this step fixed several captions whose date or place did not match the source.

---

## 5. Wording sensitive and disputed claims

### 5.1 Attribution

- **Attribute in the voice.** Use "according to <outlet>", "as reported", "attributed to", and keep that habit throughout the narration. Do not put an unconfirmed claim in the narrator's own mouth.
- **The title is the one place a claim may be stated flat,** and only when:
  - the description's first line gives the attribution and the denial;
  - the hook says the same in the voice;
  - a careful alternative title is offered next to it.
  See `titles.md`.
- **State the denial, and give it a scene.** When the other side denies the story, the film carries the denial as part of the story (a chapter of versions, told as events). It does not appear only as a footnote.
- **Use the presumption of innocence.** Anyone charged but not convicted is said, out loud, to be presumed innocent. A theory that is not verified (a staged death, for example) is presented as unverified.

### 5.2 Disputes go inside the story

Disputed points go into the story as a line or two. Do not build boards of myths and versions that stop the film. When the dispute is the story itself (a bomb against a missile, say), it gets its own chapter, told as events in order.

### 5.3 Viewer trust

These are from public comments. They are small and self-selected samples, so use them as hints.
- **"Why reveal secrets?"** came up repeatedly (a few percent of comments). Say once, early, that everything in the film has already been published.
- **Distrusted journalists.** Some of an audience may distrust a particular journalist or outlet. Attribute to the outlet in the narration, and keep the journalist's name in the description's source list.

### 5.4 Reconstruction and real material

- **Label every reconstruction.** Anything drawn, generated or reconstructed that could be mistaken for a document or real footage carries a label for its whole length: "ILLUSTRATION" or "RECONSTRUCTION" (in Hebrew המחשה or שחזור).
- **Say what is real and what is not** in the description's "what you see in the film" paragraph (see `descriptions.md`).
- **Real people appear only in their documented role,** never in an invented act. This applies to the film and the thumbnail.
- **Don't show the moment of death.** Show the outside of the building, the aftermath and the reactions, never the killing itself.

### 5.5 Legal care

- **Real crime cases** (local true crime, cases with a gag order, living people): use names only as published. Include the denials, any closure of the case, and what is under a gag order. Have a lawyer read the risky chapter before publishing.
- **Disclose the subject honestly.** If the platform asks about sensitive events (war, killings), answer truthfully when you upload.
- **Footage of third parties:** keep it short, crop broadcaster logos and burned-in names of private people, put a credit line on screen, and blur faces only where needed (see `visual-style.md`). The rights decision and the risk belong to whoever publishes the film.
- **Private people:** before upload, check that no private person's name appears in the description, the tags or the thumbnail.
