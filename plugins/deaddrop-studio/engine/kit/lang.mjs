// film kit languages: every built-in word the engine draws, its reading direction and its timing assumptions, per language.
// Pure data (no DOM): read by the page (kit/engine.js), tools/build.mjs, tools/check.mjs and tools/voice.mjs.
// shots.json "lang" picks the entry ("en", "he"; a region tag like "en-GB" uses its base). With no "lang", build.mjs picks
// "he" when the script has Hebrew letters, else "en".
//
// To add a language: copy the "en" entry, translate `t`, and set
//   dir        'ltr' | 'rtl'. The layouts are designed right to left; an 'ltr' language mirrors them (anchors, alignment,
//              reading order, growth directions). Timelines, clocks, digits, map geography and footage are never mirrored.
//   pace       the silent narration clock (build.mjs --draft and voice.mjs --silent): seconds per word = base + letter * letters,
//              then gap, plus sent / clause after a sentence or clause end. Measure it against a real narrator in that language.
//   subChars   longest subtitle line in characters; cps = the reading speed the checker warns over (characters per second);
//              subWeak (optional): words a subtitle line must not end on (the breaks then prefer commas).
//   attrib     a sentence that attributes a claim (the checker asks for a source line or a citation card on its shot).
//   months     for ISO dates (2025-03-14, 2025-03) written in shots.json; other date strings are drawn as written.
//   tts        the language code passed to a paid voice; sapi: the system voice culture to prefer (Windows).
export const LANGS = {
  he: {
    name: 'Hebrew', dir: 'rtl', tts: 'he', sapi: /^he/i,
    pace: { base: 0.12, letter: 0.052, gap: 0.05, sent: 0.38, clause: 0.16 },
    subChars: 46, cps: 17,
    attrib: /(^|\s)(לפי|according to)\s/i,
    t: {
      spine: 'תנאים', count: (label, n, m) => `${label}: ${n} מתוך ${m}`,
      fiction: 'סיפור בדוי', recon: 'שחזור', illus: 'המחשה',
      link: 'קישור: פעיל', linkDown: /נותק|אין/, delay: 'השהיה',
      km: 'ק"מ', mapCredit: 'מפה מצוירת',
    },
    initial: (name) => String(name).replace(/^ה(?=.)/, '').slice(0, 1),
    date: (y, m, d) => (d ? `${d}.${m}.${y}` : `${m}.${y}`),
    num: (v) => String(v),
  },
  en: {
    name: 'English', dir: 'ltr', tts: 'en', sapi: /^en/i,
    // measured: about 155 words a minute over a narration with its pauses, about 15 characters a second in the subtitles
    pace: { base: 0.1, letter: 0.04, gap: 0.05, sent: 0.4, clause: 0.18 },
    subChars: 42, cps: 20,
    // a subtitle line never ends on one of these words (tools/build.mjs); a language without subWeak gets the plain balanced split
    subWeak: /^(the|a|an|of|to|in|on|at|and|or|but|for|with|by|from|that|this|his|her|its|their|is|was|as|into|onto|not|no)$/i,
    attrib: /\b(according to|reportedly|sources (say|said)|(is|was|were) said to|officials (say|said))\b/i,
    t: {
      spine: 'CONDITIONS', count: (label, n, m) => `${label}: ${n} OF ${m}`,
      fiction: 'FICTIONAL STORY', recon: 'RECONSTRUCTION', illus: 'ILLUSTRATION',
      link: 'LINK: ACTIVE', linkDown: /lost|down|offline|no link|none/i, delay: 'DELAY',
      km: 'km', mapCredit: 'Drawn map',
    },
    initial: (name) => String(name).replace(/^the\s+(?=\S)/i, '').slice(0, 1).toUpperCase(),
    months: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
    date(y, m, d) { const mo = this.months[+m - 1] ?? m; return d ? `${+d} ${mo} ${y}` : `${mo} ${y}` },
    num: (v) => (typeof v === 'number' && Math.abs(v) >= 1000 ? v.toLocaleString('en-US') : String(v)),
  },
}
export const HEB = /[֐-׿יִ-ﭏ]/
// the entry for a language tag (unknown tags fall back to English, so a film never draws Hebrew labels by accident)
export function langOf(tag) { const k = String(tag ?? 'en').toLowerCase(); return LANGS[k] ?? LANGS[k.split(/[-_]/)[0]] ?? LANGS.en }
export const langKey = (tag) => { const k = String(tag ?? 'en').toLowerCase(); return LANGS[k] ? k : LANGS[k.split(/[-_]/)[0]] ? k.split(/[-_]/)[0] : 'en' }
// shots.json "lang", else Hebrew when the narration (or the shot list, for films with no narration) has Hebrew letters
export const detectLang = (S, script = '') => S?.lang ?? (HEB.test(script) || HEB.test(JSON.stringify(S ?? {})) ? 'he' : 'en')
// marks that count as a reconstruction / illustration label in any language (checker rule R6)
export const MARKS = Object.values(LANGS).flatMap((l) => [l.t.recon, l.t.illus])
export const ILLUS = Object.values(LANGS).map((l) => l.t.illus)
// ISO dates in the film's format: 2025-03-14 -> "14.03.2025" (he) / "14 MAR 2025" (en); 2025-03 -> "03.2025" / "MAR 2025"; anything else as written
export function fmtDate(s, L) { if (s == null) return s; const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s)); return m ? L.date(m[1], m[2], m[3]) : s }
// seconds per word on the silent narration clock; the words of a text timed the same way by build.mjs --draft and voice.mjs --silent
export function paceWords(words, L, wordLen, endsSentence, endsClause) { const P = L.pace; const out = []; let t = 0.05
  for (const w of words) { const d = P.base + wordLen(w) * P.letter; out.push({ w, s: +t.toFixed(3), e: +(t + d).toFixed(3) }); t += d + P.gap + (endsSentence(w) ? P.sent : endsClause(w) ? P.clause : 0) }
  return { words: out, dur: +(t + 0.1).toFixed(3) } }
