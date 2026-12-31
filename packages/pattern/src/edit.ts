import type { ChartDoc, Part } from './chart.js'
import { checkRounds } from './chart.js'
import { convert, type Notation, stripColors } from './notation.js'
import { parseRound } from './parse.js'

/** A round being typed, with the caret or the selected characters. */
export type Typing = { text: string; start: number; end: number }

const TOTAL = /\s*\(\s*\d+\s*\)\s*$/
const LOOP = /\s*\(?\b[BF]LO\b\)?/gi

// Edits around the caret but never inside a word or the total, then writes the total again.
function splice(t: Typing, below: number, make: (left: string, right: string, picked: string) => [string, string]): Typing {
  const total = t.text.match(TOTAL)?.[0] ?? ''
  const body = t.text.slice(0, t.text.length - total.length)
  let start = Math.min(t.start, body.length)
  let end = Math.min(t.end, body.length)
  if (start === end) {
    while (/[a-z0-9]/i.test(body[start - 1] ?? '') && /[a-z0-9]/i.test(body[start] ?? '')) start++
    if (body[start - 1] === ')') start += body.slice(start).match(/^\s*[x*×]\s*\d+/i)?.[0].length ?? 0
    end = start
  }
  const [left, right] = make(body.slice(0, start), body.slice(end), body.slice(start, end))
  const parsed = parseRound(left + right, below)
  const caret = left.trimEnd().length
  return { text: (left + right).trimEnd() + (parsed.ok ? ` (${parsed.made})` : total), start: caret, end: caret }
}

const glue = (left: string) =>
  !left.trim() || /\($/.test(left) ? '' : /(C\d+(\/C\d+)*|,)$/i.test(left) ? ' ' : /\s$/.test(left) ? '' : ', '
const before = (right: string) => (right.trim() && !/^\s*[,)]/.test(right) ? `, ${right.trimStart()}` : right)

/** Adds a stitch given by its letter code; the same stitch again raises its number: X becomes 2X. */
export function insertStitch(t: Typing, letter: string, notation: Notation, below: number): Typing {
  const code = convert(letter, notation)
  return splice(t, below, (left, right) => {
    const same = left.match(new RegExp(`(^|[\\s,(])(?:(\\d+)\\s*)?${code}$`))
    const more = same && left.slice(0, same.index) + same[1] + (Number(same[2] || 1) + 1) + (notation === 'en' ? ' ' : '') + code
    return [more ?? left + glue(left) + code, before(right)]
  })
}

/** Repeats the selected stitches, or the whole round, as often as fits the round below. */
export function insertRepeat(t: Typing, notation: Notation, below: number): Typing {
  return splice(t, below, (left, right, picked) => {
    if (!picked) {
      const all = left + right
      left = all.match(/^(C\d+\s+)?((MR|magic ring),\s*)?/i)![0]
      picked = all.slice(left.length)
      right = ''
    }
    picked = picked.trim().replace(/^,\s*|,$/g, '') || convert('X, V', notation)
    const times = below / parseRound(picked).used
    return [`${left}(${picked}) x ${Number.isInteger(times) && times > 1 ? times : 2}`, right]
  })
}

/** Back or front loop only is a note on the whole round. Choosing it again takes it off. */
export function toggleLoop(t: Typing, loop: 'BLO' | 'FLO', below: number): Typing {
  return splice(t, below, (left, right) => {
    const all = (left + right).trim()
    return [all.replace(LOOP, '') + (new RegExp(`\\b${loop}\\b`, 'i').test(all) ? '' : ` ${loop}`), '']
  })
}

/** Yarn changes from the caret on. */
export function insertColor(t: Typing, color: number, below: number): Typing {
  return splice(t, below, (left, right) => [`${left}${glue(left)}C${color} `, right.replace(/^\s*,?\s*/, '')])
}

/** Corrects the total in brackets at the end of the line. */
export const fixTotal = (text: string, total: number) => text.replace(/[([]\s*\d+\s*[)\]]\s*$/, `(${total})`)

/** A new round that keeps the stitch count and color of the one before it. */
export function addRound(part: Part, after: number, notation: Notation, paletteSize: number): Part {
  const { count } = checkRounds(part.rounds.slice(0, after + 1), paletteSize)[after]!
  const round = { text: convert(`${count}X (${count})`, notation), color: part.rounds[after]!.color }
  return { ...part, rounds: part.rounds.toSpliced(after + 1, 0, round) }
}

export type ColorScope = 'part' | 'from' | 'round' | 'everywhere'

/** Colors a part or some of its rounds, or swaps the yarn of the round's color wherever its code stands. */
export function applyColor(doc: ChartDoc, partId: string, round: number, scope: ColorScope, hex: string): ChartDoc {
  const part = doc.parts.find((p) => p.id === partId)!
  if (scope === 'everywhere') return { ...doc, palette: doc.palette.with(part.rounds[round]!.color - 1, hex) }
  const { palette, color } = withColor(doc, hex)
  const rounds = part.rounds.map((r, i) =>
    scope === 'part' || i === round || (scope === 'from' && i > round) ? { text: stripColors(r.text), color } : r,
  )
  return trimPalette({ ...doc, palette, parts: doc.parts.map((p) => (p === part ? { ...p, rounds } : p)) })
}

/** The palette with this color in it, and the color's code. */
export function withColor(doc: ChartDoc, hex: string) {
  const known = doc.palette.indexOf(hex) + 1
  return known ? { palette: doc.palette, color: known } : { palette: [...doc.palette, hex], color: doc.palette.length + 1 }
}

// Drops colors nobody uses, from the end only: the other codes must not move.
function trimPalette(doc: ChartDoc): ChartDoc {
  const codes = doc.parts.flatMap((p) => p.rounds.flatMap((r) => [r.color, ...[...r.text.matchAll(/C(\d+)/gi)].map((m) => Number(m[1]))]))
  const last = Math.max(...codes.filter((c) => c <= doc.palette.length))
  return { ...doc, palette: doc.palette.slice(0, last) }
}

export function setNotation(doc: ChartDoc, notation: Notation): ChartDoc {
  const parts = doc.parts.map((p) => ({ ...p, rounds: p.rounds.map((r) => ({ ...r, text: convert(r.text, notation) })) }))
  return { ...doc, notation, parts }
}
