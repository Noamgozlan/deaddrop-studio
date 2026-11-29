// Phrase-to-time matching on word timings, for any script (Latin, Hebrew with or without niqqud, digits).
// Generalised from a Hebrew film's builder: compare words after stripping marks (niqqud, cantillation, accents) and
// punctuation; when an exact match fails, retry on a "skeleton" that also drops the Hebrew vowel letters (י ו א), so a
// cue written in full spelling still finds the narration written in defective spelling and the other way round.
//
//   import { norm, findPhrase, wordLen, endsSentence } from './match.mjs'
//   node tools/match.mjs <film> "<phrase>" [--from <s>]     -> the time of the phrase in <film>/data.json (WD)
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HEB = /[֐-׿יִ-ﭏ]/
export const stripMarks = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
export const norm = (w) => stripMarks(w).toLowerCase().replace(/[’'`"״׳]/g, '').replace(/[^\p{L}\p{N}$%]/gu, '')
export const skeleton = (w) => norm(w).replace(/[יוא]/g, '')
export const wordLen = (w) => stripMarks(w).replace(/[^\p{L}\p{N}]/gu, '').length
export const endsSentence = (w) => /[.?!…]["'”’)\]»]*$/u.test(String(w))
export const endsClause = (w) => /[,;:،]["'”’)\]»]*$/u.test(String(w))

// words: array of raw word strings; phrase: the cue text. Returns the index of its first word at or after `from`, or -1.
export function findPhrase(words, phrase, from = 0, cache = {}) {
  const P = String(phrase).split(/\s+/).map(norm).filter(Boolean); if (!P.length) return -1
  const N = cache.n ??= words.map(norm)
  const scan = (A, Q) => { for (let i = Math.max(0, from); i <= A.length - Q.length; i++) { let ok = true; for (let q = 0; q < Q.length; q++) if (A[i + q] !== Q[q]) { ok = false; break } if (ok) return i } return -1 }
  let i = scan(N, P); if (i >= 0) return i
  const S = cache.s ??= words.map(skeleton); const PS = String(phrase).split(/\s+/).map(skeleton).filter(Boolean)
  return PS.length ? scan(S, PS) : -1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [film, phrase] = process.argv.slice(2); if (!film || !phrase) { console.error('usage: node tools/match.mjs <film> "<phrase>" [--from <s>]'); process.exit(2) }
  const i0 = process.argv.indexOf('--from'), t0 = i0 > 0 ? +process.argv[i0 + 1] : 0
  const D = JSON.parse(readFileSync(join(resolve(film), 'data.json'), 'utf8')); const WD = D.WD ?? []
  const from = WD.findIndex((w) => w[1] >= t0); const i = findPhrase(WD.map((w) => w[0]), phrase, Math.max(0, from))
  if (i < 0) { console.log('not found'); process.exit(1) }
  const n = String(phrase).split(/\s+/).filter((x) => norm(x)).length; console.log(`${WD[i][1].toFixed(3)} - ${WD[Math.min(WD.length - 1, i + n - 1)][2].toFixed(3)}  "${WD.slice(i, i + n).map((w) => w[0]).join(' ')}"`)
}
