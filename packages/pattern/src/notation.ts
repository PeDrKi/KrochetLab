// The two notations of a chart: letters (X, V, A) and US English abbreviations (sc, inc, dec).
export type Notation = 'xva' | 'en'

const ENGLISH: Record<string, string> = {
  X: 'sc', V: 'inc', A: 'dec', W: '3 sc in 1 st', M: 'sc3tog',
  T: 'hdc', TV: 'hdc inc', TA: 'hdc2tog',
  F: 'dc', FV: 'dc inc', FA: 'dc2tog',
  E: 'tr', CH: 'ch', SL: 'sl st', K: 'sk',
}
const LETTERS: Record<string, string> = { ...Object.fromEntries(Object.entries(ENGLISH).map(([k, v]) => [v, k])), sc2tog: 'A' }

const letterRe = /(?<![\p{L}\p{M}])(\d+)?(TV|TA|FV|FA|CH|SL|[XVAWTFEKM])(?![\p{L}\p{M}])/gu
const englishRe = new RegExp(
  `(?<![\\p{L}\\p{M}])(\\d+\\s*)?(?<![\\p{L}\\p{M}])(${Object.keys(LETTERS).sort((a, b) => b.length - a.length).join('|')})(?![\\p{L}\\p{M}0-9])`,
  'giu',
)

export function convert(text: string, to: Notation): string {
  text = text.replace(/\s+/g, ' ')
  return to === 'en'
    ? text.replace(letterRe, (_, n: string | undefined, k: string) => (n ? `${n} ` : '') + ENGLISH[k])
    : text.replace(englishRe, (_, n: string | undefined, k: string) => (n ? n.trim() : '') + LETTERS[k.toLowerCase()])
}

export const stripColors = (text: string) => text.replace(/(?<![A-Za-z])C\d+(\s*\/\s*C\d+)*\s*:?\s*/gi, '')
