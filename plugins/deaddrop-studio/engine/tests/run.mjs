// Self-tests that need no renderer: word matching, the builder's cues and subtitles in Hebrew and English, the language table,
// the checker, and the mix level.
//   node tests/run.mjs [--no-audio]
// Works in the temp dir (DDS_TMP), never in the project. Footage is stubbed (clip.json only): nothing is rendered.
//   1. match.mjs: niqqud, vowel letters, punctuation, apostrophes, hyphens and case do not break a cue
//   2. a Hebrew draft film and an English draft film: every "at" cue lands on the first word of its sentence (times asserted),
//      marks land, subtitles are built, the rail and the spine use the film's language, the narration clock fits the language;
//      kit/lang.mjs: every language has every word, ISO dates and numbers are formatted per language
//   3. both example films (films/example in English, films/example-he in Hebrew) pass the checker; each tests/bad_<rule>.json
//      trips exactly its own rule (R1-R8) on both
//   4. (needs Python) the mix puts the music 13 dB under the speech level in the pauses: a speech-like test voice, score.py --synth,
//      mix.py, mixcheck.py; and the same film with a silent voice is placed against the virtual narrator
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { childEnv, tmpDir, pyCmd } from '../tools/config.mjs'
import { findPhrase, norm } from '../tools/match.mjs'
import { LANGS, langOf, fmtDate, detectLang } from '../kit/lang.mjs'
const R = join(dirname(fileURLToPath(import.meta.url)), '..'), T = tmpDir('tests'), env = childEnv()
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const node = (...a) => spawnSync(process.execPath, a, { env, encoding: 'utf8' })
const stub = (film, id, kind = '3d', n = 150) => { mkdirSync(join(film, 'footage', id), { recursive: true }); writeFileSync(join(film, 'footage', id, 'clip.json'), JSON.stringify({ n, fps: 30, w: 1920, h: 1080, audio_dur: 0, kind })) }

// ---------------------------------------------------------------- 1. matching
const Wd = 'וּבְשֵׁשׁ בַּבֹּקֶר, הַמְּכוֹנִית חָזְרָה. אף אחד לא ראה.'.split(/\s+/)
ok(findPhrase(Wd, 'המכונית חזרה') === 2, 'match: a cue without niqqud finds narration with niqqud')
ok(findPhrase(Wd, 'ובשש בבוקר') === 0, 'match: full spelling (בבוקר) finds defective spelling with niqqud (בַּבֹּקֶר)')
ok(findPhrase(Wd, 'לא ראה') === 6, 'match: punctuation-blind')
ok(norm('חָזְרָה.') === 'חזרה', 'match: norm strips marks and punctuation')
const We = 'At two forty-two, the Chemist’s car came back. Nobody saw it.'.split(/\s+/)
ok(findPhrase(We, 'two forty-two') === 1 && findPhrase(We, "Chemist's car") === 4 && findPhrase(We, 'nobody SAW') === 8, 'match: English cues ignore case, curly apostrophes, hyphens and punctuation')

// ---------------------------------------------------------------- 2. Hebrew draft film
const HF = join(T, 'hebrew'); rmSync(HF, { recursive: true, force: true }); mkdirSync(HF, { recursive: true })
writeFileSync(join(HF, 'script.txt'), ['# a Hebrew draft: cues with and without niqqud', 'בַּשְּׁתַּיִם וְאַרְבָּעִים, הַמְּכוֹנִית נִכְנְסָה לַחֲנָיוֹן. אַף אֶחָד לֹא רָאָה אוֹתָהּ.', 'לפי המקור, שלושה סוכנים חיכו שם, ושניים נוספים בחוץ.', '[gap end 3]'].join('\n'))
writeFileSync(join(HF, 'shots.json'), JSON.stringify({ title: 'עברית', lang: 'he', tail: 1, shots: [
  { id: 'h1', dev: 'clock', at: 'בשתיים וארבעים', opt: { text: '02:40', sub: 'החניון' } },
  { id: 'h2', dev: 'timeline', at: 'אף אחד לא ראה', marks: ['אחד', 'ראה'], opt: { events: [{ date: '2019', label: 'א' }, { date: '2020', label: 'ב' }] } },
  { id: 'h3', dev: 'versions', at: 'לפי המקור', src: 'לפי המקור', marks: [0, 'שלושה', 'ושניים'], opt: { title: 'כמה?', right: { value: 3, source: 'א' }, left: { value: 5, source: 'ב' } } },
  { id: 'h4', dev: 'title', at: '@end', opt: { lines: ['סוף', 'הדוגמה'] } }] }))
let r = node(join(R, 'tools/build.mjs'), HF, '--draft', '--nocopy')
ok(r.status === 0 && !/mid-sentence|not found/.test(r.stdout), 'hebrew: draft build, no unmatched or snapped cue' + (r.status ? ' -- ' + (r.stdout + r.stderr).trim().slice(0, 300) : ''))
if (r.status === 0) {
  const D = JSON.parse(readFileSync(join(HF, 'data.json'), 'utf8')), at = (i) => +(D.WD[i][1] - 0.08).toFixed(3), sh = Object.fromEntries(D.SHOTS.map((s) => [s.id, s]))
  const iAf = D.WD.findIndex((w) => norm(w[0]) === 'אף'), iL = D.WD.findIndex((w) => norm(w[0]) === 'לפי')
  ok(sh.h1.start === 0, 'hebrew: h1 starts the film')
  ok(iAf > 0 && Math.abs(sh.h2.start - at(iAf)) < 0.002, `hebrew: h2 cue "אף אחד לא ראה" (narration with niqqud) -> ${sh.h2.start}s = word ${iAf} at ${at(iAf)}s`)
  ok(iL > 0 && Math.abs(sh.h3.start - at(iL)) < 0.002, `hebrew: h3 cue "לפי המקור" -> ${sh.h3.start}s = word ${iL}`)
  const iSh = D.WD.findIndex((w) => norm(w[0]) === 'ושניים')
  ok(sh.h3.plan.land.length === 3 && Math.abs(sh.h3.plan.land[2] - D.WD[iSh][1]) < 0.002, `hebrew: mark "ושניים" lands the second figure at ${sh.h3.plan.land[2]}s`)
  ok(D.lang === 'he' && D.subs === true && D.CUES.length >= 3 && D.CUES.every((c) => c.text.length <= 52), `hebrew: subtitles on by default (${D.CUES.length} cues, longest ${Math.max(...D.CUES.map((c) => c.text.length))} chars)`)
  ok(sh.h3.rail.src === 'לפי המקור' && sh.h3.rail.top === true, 'hebrew: the source line reaches the top bar')
}

// ---------------------------------------------------------------- 2b. an English draft film
const NF = join(T, 'english'); rmSync(NF, { recursive: true, force: true }); mkdirSync(NF, { recursive: true }); stub(NF, 'k_x')
writeFileSync(join(NF, 'script.txt'), ['At two forty-two, the car entered the car park. Nobody saw it.', 'According to the source, three officers waited there, and two more outside.', 'Reportedly, the file was never closed.', '[gap end 3]'].join('\n'))
writeFileSync(join(NF, 'shots.json'), JSON.stringify({ title: 'English', tail: 1, spine: { items: [{ name: 'THE PLACE', named: 'the car park' }] }, shots: [
  { id: 'e1', dev: 'feed', at: 'At two forty-two', opt: { src: 'k_x' } },
  { id: 'e2', dev: 'timeline', at: 'Nobody saw it', marks: [0, 'saw it'], opt: { events: [{ date: '2019', label: 'a' }, { date: '2020', label: 'b' }] } },
  { id: 'e3', dev: 'versions', at: 'three officers waited', src: 'ACCORDING TO THE SOURCE', marks: [0, 'three officers', 'two more'], opt: { title: 'How many?', left: { value: 3, source: 'A' }, right: { value: 5, source: 'B' } } },
  { id: 'e4', dev: 'clock', at: 'the file was never closed', opt: { text: '02:42' } },
  { id: 'e5', dev: 'title', at: '@end', opt: { lines: ['The end', 'of the test'] } }] }))
r = node(join(R, 'tools/build.mjs'), NF, '--draft', '--nocopy')
ok(r.status === 0 && /mid-sentence/.test(r.stdout) && !/not found/.test(r.stdout), 'english: draft build; a mid-sentence cue snaps to its sentence start and says so' + (r.status ? ' -- ' + (r.stdout + r.stderr).trim().slice(0, 300) : ''))
if (r.status === 0) {
  const D = JSON.parse(readFileSync(join(NF, 'data.json'), 'utf8')), at = (i) => +(D.WD[i][1] - 0.08).toFixed(3), sh = Object.fromEntries(D.SHOTS.map((s) => [s.id, s])), wi = (w) => D.WD.findIndex((x) => norm(x[0]) === w)
  ok(D.lang === 'en', 'english: no "lang" and no Hebrew letters -> lang en')
  ok(Math.abs(sh.e2.start - at(wi('nobody'))) < 0.002 && Math.abs(sh.e3.start - at(wi('according'))) < 0.002, `english: cues land on their sentence starts (e2 ${sh.e2.start}s, e3 ${sh.e3.start}s, snapped from "three officers")`)
  const iTwo = D.WD.findIndex((x, i) => i > wi('three') && norm(x[0]) === 'two')
  ok(sh.e3.plan.land.length === 3 && iTwo > 0 && Math.abs(sh.e3.plan.land[2] - D.WD[iTwo][1]) < 0.002, `english: mark "two more" lands the second figure at ${sh.e3.plan.land[2]}s`)
  ok(sh.e1.rail.mark === 'RECONSTRUCTION' && D.SPINE.label === 'CONDITIONS', 'english: the rail mark and the spine label come from the English table')
  ok(D.CUES.length >= 4 && D.CUES.every((c) => c.text.length <= 48 && !/[\u0590-\u05FF]/.test(c.text)), `english: subtitles (${D.CUES.length} cues, longest ${Math.max(...D.CUES.map((c) => c.text.length))} chars, 42 per line by default)`)
  const narr = D.VOICE.reduce((a, v) => a + v.len, 0), wpm = D.WD.length / (narr / 60); ok(wpm > 135 && wpm < 175, `english: the silent narration clock runs at ${wpm.toFixed(0)} words a minute (135-175)`)
  r = node(join(R, 'tools/check.mjs'), NF, '--json'); const J = JSON.parse(r.stdout)
  ok(J.warn.some((w) => /^W1 e4/.test(w)) && !J.warn.some((w) => /^W1 e3/.test(w)), 'english: W1 asks for a source on "Reportedly" and accepts the source line on "According to"')
  ok(J.rules.find((x) => x.id === 'R6').ok, 'english: R6 accepts the English mark')
}
// ---------------------------------------------------------------- 2c. the language table
const keys = Object.keys(LANGS.en.t).sort().join(',')
ok(Object.values(LANGS).every((l) => Object.keys(l.t).sort().join(',') === keys && l.dir && l.pace && l.subChars && l.cps && l.attrib), `lang: every language (${Object.keys(LANGS).join(', ')}) has every built-in word and setting`)
ok(fmtDate('2025-03-14', langOf('en')) === '14 MAR 2025' && fmtDate('2019-04', langOf('en')) === 'APR 2019' && fmtDate('2025-03-14', langOf('he')) === '14.03.2025' && fmtDate('14.03.2025', langOf('en')) === '14.03.2025', 'lang: ISO dates in each language; other dates as written')
ok(langOf('en').num(12500) === '12,500' && langOf('he').num(12500) === '12500' && langOf('en-GB') === LANGS.en && langOf('xx') === LANGS.en, 'lang: numbers per language; region tags and unknown tags')
ok(detectLang({}, 'שלום') === 'he' && detectLang({}, 'hello') === 'en' && detectLang({ lang: 'he' }, 'hello') === 'he', 'lang: detection from the script, "lang" wins')
// the text direction pattern lives in kit/engine.js (a browser module), so it is read from the source line. It must stay written
// with \u escapes: a literal presentation-form letter can be split by Unicode normalisation, which turned punctuation right-to-left.
const rtlLine = readFileSync(join(R, 'kit', 'engine.js'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('export const RTL = '))
const RTL = new RegExp(rtlLine.slice(rtlLine.indexOf('/') + 1, rtlLine.lastIndexOf('/')))
ok(['it’s', 'then…', 'A — B', '“Quoted”', '€5', '東京', 'plain'].every((s) => !RTL.test(s)) && ['שלום', 'ال', 'שׁ'].every((s) => RTL.test(s)), 'direction: typographic punctuation stays left-to-right; Hebrew and Arabic are right-to-left')

// ---------------------------------------------------------------- 3. checker on both example films + bad fixtures
const copyFilm = (name) => { const d = join(T, name); rmSync(d, { recursive: true, force: true }); const src = join(R, 'films', name)
  cpSync(src, d, { recursive: true, filter: (s) => !/[\\/](out|qa|stills|kit|voice|footage)([\\/]|$)/.test(s.slice(src.length)) }); return d }
const FIX = ['k_s_lock', 'k_s_arrive', 'k_s_day', 'k_s_dusk', 'k_s_wide']
let EF = null
for (const [name, ids] of [['example', ['k_e_lock', 'k_e_arrive', 'k_e_walk', 'k_e_dusk', 'k_e_day', 'k_e_wide']], ['example-he', FIX]]) {
  const F = copyFilm(name); if (name === 'example') EF = F
  for (const id of new Set([...ids, ...FIX])) stub(F, id); stub(F, 'r_clip', 'real', 300)
  r = node(join(R, 'tools/build.mjs'), F, '--draft', '--nocopy'); ok(r.status === 0, `${name}: draft build` + (r.status ? ' -- ' + (r.stdout + r.stderr).trim().slice(0, 300) : ''))
  r = node(join(R, 'tools/check.mjs'), F); ok(r.status === 0 && !/^WARN/m.test(r.stdout), `${name}: passes the checker with no warning` + (r.status || /^WARN/m.test(r.stdout) ? '\n' + r.stdout : ''))
  const D = JSON.parse(readFileSync(join(F, 'data.json'), 'utf8')); ok(D.lang === (name === 'example' ? 'en' : 'he') && D.DUR >= 45 && D.DUR <= 75, `${name}: lang ${D.lang}, ${D.DUR}s (45-75)`)
  for (const [n, want] of [['repeat', 'R1'], ['reuse', 'R2'], ['docs', 'R3'], ['text', 'R4'], ['hold', 'R5'], ['label', 'R6'], ['share', 'R7'], ['subs', 'R8']]) {
    const shots = join(R, 'tests', `bad_${n}.json`), data = join(T, `bad_${n}.data.json`)
    r = node(join(R, 'tools/build.mjs'), F, '--noscript', '--nocopy', '--shots', shots, '--data', data)
    if (r.status !== 0) { ok(false, `${name}: bad_${n} builds -- ${(r.stdout + r.stderr).trim().slice(0, 200)}`); continue }
    r = node(join(R, 'tools/check.mjs'), F, '--shots', shots, '--data', data, '--json'); const got = JSON.parse(r.stdout).failed.join(',')
    ok(got === want, `${name}: bad_${n} trips ${want} only (got [${got}])`)
  } }

// ---------------------------------------------------------------- 4. the mix level (Python: numpy scipy soundfile)
const PY = pyCmd()
if (PY && !process.argv.includes('--no-audio') && spawnSync(PY[0], [...PY.slice(1), '-c', 'import numpy, scipy, soundfile, PIL'], { env }).status !== 0) {
  console.log(['', 'The mix tests need Python packages that are missing. Install them with:', '  ' + PY.join(' ') + ' -m pip install numpy scipy soundfile pillow', 'or run the other tests only:  node tests/run.mjs --no-audio'].join(String.fromCharCode(10)))
  process.exit(1) }
if (process.argv.includes('--no-audio') || !PY) console.log('SKIP mix level test' + (PY ? '' : ' (no Python)'))
else {
  const py = (...a) => spawnSync(PY[0], [...PY.slice(1), ...a], { env, encoding: 'utf8' })
  const MF = join(T, 'mixfilm'); rmSync(MF, { recursive: true, force: true }); mkdirSync(MF, { recursive: true })
  cpSync(join(EF, 'script.txt'), join(MF, 'script.txt')); cpSync(join(EF, 'shots.json'), join(MF, 'shots.json')); cpSync(join(EF, 'map.json'), join(MF, 'map.json')); cpSync(join(EF, 'footage'), join(MF, 'footage'), { recursive: true })
  r = node(join(R, 'tools/voice.mjs'), MF, '--silent'); ok(r.status === 0, 'mix: silent voice timings written')
  r = py(join(R, 'tests/speechlike.py'), MF); ok(r.status === 0, 'mix: a speech-like test voice written on those timings' + (r.status ? ' -- ' + r.stderr.slice(-300) : ''))
  r = node(join(R, 'tools/build.mjs'), MF, '--nocopy'); ok(r.status === 0, 'mix: build with the test voice')
  r = py(join(R, 'tools/score.py'), MF, '--synth'); ok(r.status === 0, 'mix: score.py --synth' + (r.status ? ' -- ' + (r.stdout + r.stderr).slice(-400) : ''))
  r = py(join(R, 'tools/mix.py'), MF); const m = /pauses median (-?[\d.]+) dB/.exec(r.stdout ?? ''); ok(r.status === 0 && m && Math.abs(+m[1] - 13) <= 1.0, `mix: music in the pauses ${m ? m[1] : '?'} dB under the speech level (13 +-1)` + (r.status ? ' -- ' + (r.stdout + r.stderr).slice(-400) : ''))
  r = py(join(R, 'tools/mixcheck.py'), MF); ok(r.status === 0 && /PASS music in the pauses/.test(r.stdout), 'mix: mixcheck measures the same from the written stems' + (r.status ? '\n' + r.stdout : ''))
  r = node(join(R, 'tools/voice.mjs'), MF, '--silent'); node(join(R, 'tools/build.mjs'), MF, '--nocopy'); r = py(join(R, 'tools/mix.py'), MF); const m2 = /pauses median (-?[\d.]+) dB.*virtual narrator/.exec(r.stdout ?? '')
  ok(r.status === 0 && m2 && Math.abs(+m2[1] - 13) <= 1.0, `mix: with the silent voice the music sits ${m2 ? m2[1] : '?'} dB under the virtual narrator in the pauses`)
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0)
