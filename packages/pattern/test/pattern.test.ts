import { expect, test } from 'vitest'
import {
  addRound,
  applyColor,
  blankChart,
  chartDocSchema,
  checkRounds,
  convert,
  explainRound,
  fixTotal,
  insertColor,
  insertRepeat,
  insertStitch,
  parseRound,
  partStitches,
  setNotation,
  toggleLoop,
} from '../src/index.ts'

const counts = (text: string, below = 0) => {
  const r = parseRound(text, below)
  return r.ok ? [r.used, r.made] : null
}
const check = (...lines: string[]) => checkRounds(lines.map((text) => ({ text, color: 1 })), 1)

test.each([
  ['MR, 6X (6)', 0, 6, 6],
  ['6V (12)', 6, 6, 12],
  ['(2X, V) x 6 (24)', 18, 18, 24],
  ['6(X, A)', 18, 18, 12],
  ['(2 sc, inc) x 6 (24)', 18, 18, 24],
  ['[sc, dec] x 6', 18, 18, 12],
  ['(sc, inc) around', 12, 12, 18],
  ['3 sc in 1 st, 5 sc', 6, 6, 8],
  ['W, M, TV, FA, SL, K', 9, 9, 8],
  ['24X BLO (24)', 24, 24, 24],
  ['C1 4X, C2 2X', 6, 6, 6],
  ['((X, V) x 2, X) x 3', 15, 15, 21],
  // words
  ['móc 6 mũi đơn vào vòng tròn ma thuật', 0, 6, 6],
  ['tăng ở mỗi mũi', 6, 6, 12],
  ['sc around', 18, 18, 18],
  ['2 mũi đơn, 1 mũi tăng, lặp lại 6 lần (24)', 18, 18, 24],
  ['inc x 6', 6, 6, 12],
  // branches
  ['[sc, ch 14, sc in 2nd ch from hook, 10 dc, hdc, sc] x 6', 6, 6, 6],
  ['CH 10, X in 2nd ch from hook, 8X', 0, 0, 9],
  ['lên 10x quay lại móc ở mũi thứ 2', 0, 0, 9],
])('%s', (text, below, used, made) => {
  expect(counts(text, below)).toEqual([used, made])
})

test.each(['', 'abc', '(2X, V', '2X)', '99999X', '((((99X) x 99) x 99) x 99) x 99', 'K', 'CH 5, X in 2nd ch from hook, 9X'])(
  'cannot read "%s"',
  (text) => expect(counts(text, 6)).toBeNull(),
)

test('colors follow the codes in the text, also inside repeats and split increases', () => {
  const colors = parseRound('C1 (X, C2 V, C1/C2 V) x 2').stitches.map((s) => s.colors)
  expect(colors).toEqual([[1], [2], [1, 2], [1], [2], [1, 2]])
})

test('a wrong round is reported once and the next rounds are checked against it', () => {
  expect(check('MR, 6X (6)', '6V (12)', '(2X, V) x 6 (24)', '24X (24)').map((c) => c.error)).toEqual([
    '',
    '',
    'Vòng này dùng 18 mũi, vòng dưới có 12 mũi.',
    '',
  ])
})

test('a wrong total offers the right number', () => {
  expect(check('MR, 6X (6)', '6V (13)')[1]).toMatchObject({ fixTotal: 12, count: 12 })
})

test('first round needs MR or a chain, unknown colors are named', () => {
  expect(check('6X')[0]!.error).toMatch('bắt đầu bằng MR')
  expect(check('CH 10, X in 2nd ch from hook, 8X')[0]!.error).toBe('')
  expect(check('MR, C3 6X')[0]).toMatchObject({ error: 'Chưa có màu C3 trong bảng màu.', colors: [] })
})

test('branches count their chains and stitches', () => {
  expect(partStitches(check('MR, 6X', '(X, CH 4, X in 2nd ch from hook, 2X) x 6'))).toBe(6 + 6 + 6 * (4 + 3))
})

test('notation converts both ways', () => {
  const [letters, english] = ['MR, 6X (6) (2X, V) x 6, SL, TV, M', 'MR, 6 sc (6) (2 sc, inc) x 6, sl st, hdc inc, sc3tog']
  expect(convert(letters, 'en')).toBe(english)
  expect(convert(english, 'xva')).toBe(letters)
  expect(convert('mũi tăng', 'xva')).toBe('mũi tăng')
})

test('explains a round in words', () => {
  expect(explainRound('MR, 6X (6)')).toBe('Làm vòng tròn ma thuật, rồi 6 mũi đơn.')
  expect(explainRound('(2 sc, inc) x 6 (24) BLO')).toBe('Lặp 6 lần: 2 mũi đơn, rồi 1 mũi tăng, móc vào cánh sau.')
  expect(explainRound('C1 4X, C2 2X')).toBe('4 mũi đơn màu C1, rồi 2 mũi đơn màu C2.')
  expect(explainRound('(X, CH 4, X in 2nd ch from hook, 2X) x 6')).toBe(
    'Móc 6 nhánh, mỗi nhánh một chuỗi bính rồi móc ngược về: 6 nhánh 4 bính (3 mũi đơn).',
  )
  expect(explainRound('abc')).toBe('')
})

test('the document rejects colors outside the palette and repeated part ids', () => {
  const doc = blankChart()
  expect(chartDocSchema.safeParse(doc).success).toBe(true)
  const [part] = doc.parts
  expect(chartDocSchema.safeParse({ ...doc, parts: [part, part] }).success).toBe(false)
  expect(chartDocSchema.safeParse({ ...doc, parts: [{ ...part, rounds: [{ text: '', color: 2 }] }] }).success).toBe(false)
})

test('the longest allowed line never freezes the page', () => {
  const units = ['(', '1', 'ch 9 ', 'CH 9, ', ' ', 'x 9 ', 'ch 9, x in 2nd ch ', 'mũi ', '(X,', ',', 'sc ', 'C1/', 'lặp ', 'quay lại ', 'chuỗi 9 ']
  for (const unit of units) {
    const text = unit.repeat(500).slice(0, 500)
    const start = performance.now()
    for (const line of [text, `ch 9 ${text}`.slice(0, 500)]) {
      parseRound(line, 6)
      explainRound(line, 6)
      convert(line, 'en')
    }
    expect(performance.now() - start, unit).toBeLessThan(500)
  }
})

test('toolbar edits keep the total right', () => {
  // "|" is the caret, "[" and "]" would clash with the notation, so a selection is written «...»
  const at = (marked: string) => {
    const text = marked.replace(/[|«»]/g, '')
    const start = marked.search(/[|«]/)
    return { text, start, end: marked.includes('»') ? marked.indexOf('»') - 1 : start }
  }
  expect(insertStitch(at('|'), 'X', 'xva', 6).text).toBe('X (1)')
  expect(insertStitch(at('2X| (2)'), 'X', 'xva', 6).text).toBe('3X (3)')
  expect(insertStitch(at('2 sc (2)|'), 'V', 'en', 6).text).toBe('2 sc, inc (4)')
  expect(insertStitch(at('(X|) x 6 (6)'), 'V', 'xva', 12)).toEqual({ text: '(X, V) x 6 (18)', start: 5, end: 5 })
  expect(insertStitch(at('|2X (2)'), 'V', 'xva', 6).text).toBe('V, 2X (4)')
  expect(insertRepeat(at('2X, V| (4)'), 'xva', 18).text).toBe('(2X, V) x 6 (24)')
  expect(insertRepeat(at('MR, 3X|'), 'xva', 0).text).toBe('MR, (3X) x 2 (6)')
  expect(insertRepeat(at('X, «X, V», X'), 'xva', 6).text).toBe('X, (X, V) x 3, X (11)')
  expect(toggleLoop(at('6X| (6)'), 'BLO', 6).text).toBe('6X BLO (6)')
  expect(toggleLoop(at('6X BLO| (6)'), 'BLO', 6).text).toBe('6X (6)')
  expect(fixTotal('(X, V) x 6 [12]', 18)).toBe('(X, V) x 6 (18)')
  expect(insertColor(at('4X|, 2X (6)'), 2, 6).text).toBe('4X, C2 2X (6)')
})

test('colors: scopes, and codes that never move', () => {
  const start = blankChart()
  let part = start.parts[0]!
  part = addRound(addRound(part, 0, 'xva', 1), 1, 'xva', 1)
  expect(part.rounds.map((r) => r.text)).toEqual(['MR, 6X (6)', '6X (6)', '6X (6)'])
  const doc = { ...start, parts: [{ ...part, rounds: part.rounds.with(1, { text: 'C1 3X, C1 3X (6)', color: 1 }) }] }
  const pink = applyColor(doc, 'p1', 1, 'from', '#ffb3cd')
  expect(pink.palette).toEqual(['#6f90e8', '#ffb3cd'])
  expect(pink.parts[0]!.rounds.map((r) => r.color)).toEqual([1, 2, 2])
  expect(pink.parts[0]!.rounds[1]!.text).toBe('3X, 3X (6)')
  expect(applyColor(pink, 'p1', 0, 'round', '#ffb3cd').palette).toHaveLength(2)
  const swapped = applyColor(pink, 'p1', 1, 'everywhere', '#ffd03b')
  expect(swapped.palette).toEqual(['#6f90e8', '#ffd03b'])
  expect(swapped.parts).toBe(pink.parts)
  // Trying a third color and replacing it leaves no unused code behind, but a code in the middle stays.
  const third = applyColor(pink, 'p1', 2, 'round', '#ffd03b')
  expect(third.palette).toHaveLength(3)
  expect(applyColor(third, 'p1', 2, 'round', '#6f90e8').palette).toEqual(['#6f90e8', '#ffb3cd'])
  expect(applyColor(third, 'p1', 1, 'round', '#6f90e8').palette).toHaveLength(3)
})

test('switching notation keeps every count', () => {
  const doc = blankChart()
  doc.parts[0]!.rounds.push({ text: '6V (12)', color: 1 })
  const english = setNotation(doc, 'en')
  expect(english.parts[0]!.rounds.map((r) => r.text)).toEqual(['MR, 6 sc (6)', '6 inc (12)'])
  expect(setNotation(english, 'xva')).toEqual(doc)
})

test('a repeat may be written with *, × or x', () => {
  for (const text of ['(X, V)*6 (18)', '(X, V) × 6 (18)', '[sc, inc] * 6 (18)']) {
    expect(parseRound(text, 12)).toMatchObject({ ok: true, used: 12, made: 18, stated: 18 })
    expect(explainRound(text, 12)).toBe('Lặp 6 lần: 1 mũi đơn, rồi 1 mũi tăng.')
  }
})
