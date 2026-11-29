// film kit device registry: pure data + timing plans, no DOM (read by the page, tools/build.mjs and tools/check.mjs).
// plan(o, d, mk) -> { land: [local s] }: when element i of the device lands (box i, pin i, row i, X i ...). Word marks (mk, local s) win.
// kind: 'picture' (a moving picture fills the frame: 3D, footage, the drawn map, the screen wall)
//       'board'   (a diagram on a moving picture ground: spine lamps, timeline, clock, versions, org chart)
//       'doc'     (a document card: citation, document, quote; never two in a row)
//       'card'    (a title or question over a picture; the reveal hit lands on it)
// src: the option keys that name a primary source (counted by the asset rule); bg is a ground and is not counted.
// demo: { <lang>: opts } a device's preview options per language (?dev=<name>, tests/frames.mjs); demoOf() picks one.
const sched = (n, d, mk = [], gap = 0.7, first = 0) => { const out = []; let t = first
  for (let i = 0; i < n; i++) { if (mk[i] != null) t = mk[i]; else if (i > 0) t = Math.min(t + gap, Math.max(t, d - 0.5)); out.push(+t.toFixed(3)) } return out }
const nOf = (x) => (Array.isArray(x) ? x.length : 0)
export const DEV = {
  // ---------------------------------------------------------------- pictures
  feed: { kind: 'picture', src: ['src'], about: "Operator's screen over a clip (a 3D render or footage): corner brackets, camera name and state chip, link light, delay, a running clock; optional tracking boxes that lock amber on the marks and a two-line question",
    opts: { src: 'clip id (full frame)', cam: '"CAM 1 · CAR PARK"', state: '"TRACKING"', link: '"LINK: ACTIVE" (default: the language table; "lost" / "down" turns the light red)', delay: '"1.6 s" (false hides it)', clock: '"02:42:10" start of the running clock (optional)', boxes: '[{x, y, w, h, label}] in 0..1 of the frame; box i locks on mark i', head: '["line one", "line two (amber)"] (optional)', z0: 'push start (1)', z1: 'push end (1.04)', in: 'seconds into the clip', rate: 'playback rate (default: slows a short clip to fill the shot, down to 0.5)' },
    demo: { he: { cam: 'מצלמה 1 · חניון', state: 'מעקב', clock: '02:41:52', boxes: [{ x: 0.46, y: 0.42, w: 0.12, h: 0.14, label: 'יעד' }] },
      en: { cam: 'CAM 1 · CAR PARK', state: 'TRACKING', clock: '02:41:52', boxes: [{ x: 0.46, y: 0.42, w: 0.12, h: 0.14, label: 'TARGET' }] } },
    plan: (o, d, mk) => ({ land: sched(nOf(o.boxes) + (o.head ? 1 : 0), d, mk, 1.2, Math.min(1.0, d * 0.3)) }) },
  evidence: { kind: 'picture', src: ['src'], about: 'A source (footage, a photo or a 3D render) at native size (never past 1.5x) in a 1 px frame over a blurred copy of itself, with its source tag; optional name label and two-line head',
    opts: { src: 'clip or still id', source: 'tag line (default: the clip\'s "source")', date: 'tag date (default: the clip\'s "date")', w: 'frame width share 0.6-1 (0.78)', name: 'name label (optional)', role: 'line under the name', head: '["line one", "line two (amber)"]', side: '"right" | "left": where the label sits (default: the start side, right in Hebrew, left in English)', z0: 1, z1: 1.04, in: 'seconds into the clip', rate: 'playback rate (1)' },
    plan: (o, d, mk) => ({ land: sched(1 + (o.name ? 1 : 0) + (o.head ? 1 : 0), d, mk, 0.9, 0) }) },
  map: { kind: 'picture', src: [], about: 'A drawn vector map (no tiles, sharp at any zoom): land, coast, borders, place pins, amber routes with a travelling dot, an area ring, a smooth camera from one view to another',
    opts: { geo: 'map file in the film dir (map JSON or GeoJSON, see SPEC.md)', from: '{c: [x, y] km, km: view width}', to: 'the view at the end (eased)', pins: '[{place | at: [x, y], label}]', routes: '[{from, to, label?, dash?}] place ids or [x, y]', area: '{place | at, km: radius, label}', title: 'corner title (Heebo 800)', credit: 'small line, e.g. "Drawn map · invented places" (default: the language table)' },
    plan: (o, d, mk) => ({ land: sched(nOf(o.pins) + nOf(o.routes) + (o.area ? 1 : 0), d, mk, 0.9, 0.4) }) },
  wall: { kind: 'picture', src: ['srcs'], about: 'A screen wall: a grid of clips or stills with numbers, an amber clock on top; one screen lights up on the mark',
    opts: { srcs: '[clip or still ids] (4-9)', cols: '3', hot: 'index of the screen that lights up', clock: '"02:58" (optional)', label: 'line on the hot screen (optional)' },
    plan: (o, d, mk) => ({ land: sched(1 + (o.hot != null ? 1 : 0), d, mk, 1.0, 0) }) },
  // ---------------------------------------------------------------- boards (on a moving picture ground: opts.bg, else the last picture before them)
  spine: { kind: 'board', src: [], about: 'The spine: the film\'s conditions as lamps across the lower third (dark, amber blinking, green when met), their state a pure function of time from shots.json "spine"',
    opts: { bg: 'ground source (optional)', title: 'line above the lamps (optional)' },
    plan: (o, d, mk) => ({ land: sched(1, d, mk, 0.6, 0) }) },
  timeline: { kind: 'board', src: [], about: 'A date line: dates drop in one by one, an amber head runs to the latest; dates stay left to right',
    opts: { bg: 'ground', title: 'line above (optional)', events: '[{date, label, sub?}] (2-6)' },
    demo: { he: { title: 'שש שנים של חיפוש', events: [{ date: '2019', label: 'הסימן הראשון' }, { date: '2021', label: 'שם קוד' }, { date: '2024', label: 'תמונה אחת' }, { date: '2025', label: 'החניון' }] },
      en: { title: 'Six years of searching', events: [{ date: '2019', label: 'First sign' }, { date: '2021', label: 'A codename' }, { date: '2024', label: 'One photo' }, { date: '2025', label: 'The car park' }] } },
    plan: (o, d, mk) => ({ land: sched(Math.max(1, nOf(o.events)), d, mk, 0.8, 0.2) }) },
  clock: { kind: 'board', src: [], about: 'A big time tile that flips to its value (or counts from-to), with a line under it; sharp over its picture when opts.sharp',
    opts: { bg: 'ground or picture', sharp: 'true: the picture stays sharp under the tile', text: '"02:42"', from: 'count start in seconds (with to)', to: 'count end in seconds', fmt: '"T+mm:ss" | "hh:mm" | "mm:ss"', sub: 'line under the tile', spin: 'true: digits spin before landing' },
    demo: { he: { text: '02:42', sub: 'אחרי חצות' }, en: { text: '02:42', sub: 'After midnight' } },
    plan: (o, d, mk) => ({ land: sched(2, d, mk, 0.5, 0) }) },
  versions: { kind: 'board', src: [], about: 'Two sources disagree: a question, two figures that count up under their source pills (one red), a verdict line',
    opts: { bg: 'ground', title: 'the question', left: '{value, source, sub?, red?} the figure on the left', right: '{value, source, sub?, red?} the figure on the right (the one on the start side lands first: right in Hebrew, left in English)', verdict: 'line under both (optional)' },
    demo: { he: { title: 'כמה סוכנים היו שם?', right: { value: 3, source: 'גרסה א', red: true }, left: { value: 5, source: 'גרסה ב' } },
      en: { title: 'How many officers were there?', left: { value: 3, source: 'ACCOUNT A', red: true }, right: { value: 5, source: 'ACCOUNT B' } } },
    plan: (o, d, mk) => ({ land: sched(3 + (o.verdict ? 1 : 0), d, mk, 0.8, 0) }) },
  orgchart: { kind: 'board', src: [], about: 'A red-X chart on a cream card: round portraits (or initials), names and roles in rows; a red X lands on each name as the story reaches him',
    opts: { title: 'card title', people: '[{name, role?, photo?, row}] (2-8)', links: '[[i, j]] lines between them', xs: '[indices] in the order the X marks land' },
    demo: { he: { title: 'הרשת', people: [{ name: 'הרוקח', role: 'הראש', row: 0 }, { name: 'השליח', role: 'מעביר', row: 1 }, { name: 'הנהג', role: 'נהג', row: 1 }, { name: 'הסוחר', role: 'ספק', row: 1 }], links: [[0, 1], [0, 2], [0, 3]], xs: [2, 3] },
      en: { title: 'The network', people: [{ name: 'The Chemist', role: 'Head', row: 0 }, { name: 'The Courier', role: 'Carrier', row: 1 }, { name: 'The Driver', role: 'Driver', row: 1 }, { name: 'The Broker', role: 'Supplier', row: 1 }], links: [[0, 1], [0, 2], [0, 3]], xs: [2, 3] } },
    plan: (o, d, mk) => ({ land: sched(Math.max(1, nOf(o.xs)), d, mk, 0.9, 0.8) }) },
  // ---------------------------------------------------------------- documents (cream paper; short accents, never two in a row)
  citation: { kind: 'doc', src: [], about: 'A typeset citation: the outlet and date, the exact sentence, one phrase highlighted once; the "according to" card',
    opts: { bg: 'ground', outlet: 'an outlet name (invented in an example)', date: '"2025-03-12" (ISO dates are drawn in the film\'s format) or as written', text: 'the sentence (wrapped)', hl: 'the phrase to highlight (a substring of text)', tag: 'source line above the card (optional)' },
    demo: { he: { outlet: 'יומון המפרץ', date: '12.03.2025', text: 'גורמי ביטחון אמרו כי האיש לא נראה בציבור מזה שש שנים, וכי אין לו תמונה מוכרת.', hl: 'אין לו תמונה מוכרת' },
      en: { outlet: 'The Vessen Ledger', date: '2025-03-12', text: 'Security officials said the man had not been seen in public for six years, and that no known photograph of him exists.', hl: 'no known photograph' } },
    plan: (o, d, mk) => ({ land: sched(o.hl ? 2 : 1, d, mk, 1.0, 0) }) },
  document: { kind: 'doc', src: [], about: 'A paper file: classification line, typed rows, redaction bars sweep across on the marks, a stamp slams at the end',
    opts: { bg: 'ground', header: '"TOP SECRET"', title: 'file title', rows: '["row text", ...] (3-7)', redact: '[row indices] blacked out in order', stamp: '"APPROVED" (optional)' },
    demo: { he: { header: 'סודי ביותר', title: 'תיק 7', rows: ['שם קוד: הרוקח', 'מקום: קרסל', 'מקור: אנושי', 'שיטה: מעקב רציף'], redact: [2], stamp: 'אושר' },
      en: { header: 'TOP SECRET', title: 'File 7', rows: ['Codename: THE CHEMIST', 'Place: Vessen', 'Source: human', 'Method: constant watch'], redact: [2], stamp: 'APPROVED' } },
    plan: (o, d, mk) => ({ land: sched(1 + nOf(o.redact) + (o.stamp ? 1 : 0), d, mk, 0.8, 0) }) },
  quote: { kind: 'doc', src: [], about: 'A statement screen: a lead line, the quote in two lines (the second amber), who said it; a red bar',
    opts: { bg: 'ground', lead: 'line above, e.g. "According to ..." (optional)', lines: '["line one", "line two (amber)"]', who: 'attribution line' },
    demo: { he: { lead: 'לפי המודיעין', lines: ['"הוא לא ישן', 'פעמיים באותו מקום"'], who: 'מקור בשירות' },
      en: { lead: 'According to intelligence', lines: ['"He never sleeps', 'in the same place twice"'], who: 'A source in the service' } },
    plan: (o, d, mk) => ({ land: sched(2, d, mk, 0.9, 0) }) },
  // ---------------------------------------------------------------- cards
  title: { kind: 'card', src: ['bg'], about: 'A title or question in Heebo 800 over a picture (second line amber), or the opening fiction notice; the score lands its hit here',
    opts: { bg: 'clip or still shown sharp under a side shade (optional)', lines: '["line one", "line two (amber)"]', sub: 'small line (optional)', kind: '"question" | "chapter" | "notice"' },
    demo: { he: { lines: ['איך מוצאים אדם', 'שאין לו פנים?'], kind: 'question' }, en: { lines: ['How do you find a man', 'who has no face?'], kind: 'question' } },
    plan: (o, d, mk) => ({ land: sched(2, d, mk, 0.45, 0) }) },
}
// transitions INTO a shot: a cut has a cause on screen. whip = the camera moving, flash = something lit up, dip = a short fade through black
export const TRANS = { cut: 0, whip: 0.3, flash: 0.14, dip: 0.3 }
export const kindOf = (dev) => DEV[dev]?.kind
// a device's demo options in a language (its base tag, else English, else Hebrew)
export const demoOf = (dev, lang = 'en') => { const d = DEV[dev]?.demo; if (!d) return undefined; const k = String(lang).toLowerCase(); return d[k] ?? d[k.split(/[-_]/)[0]] ?? d.en ?? d.he }
// music situations (tools/score.py); a shot may set "music", otherwise its kind's default; "hit": true puts the reveal (riser, silence, hit) on its start
export const MOODS = ['dread', 'pulse', 'operation', 'fallout', 'coda', 'none']
export const MOOD_DEFAULT = { picture: 'pulse', board: 'pulse', doc: 'pulse', card: 'pulse' }
