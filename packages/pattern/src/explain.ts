import { convert } from './notation.js'
import { parseRound, type StitchKind } from './parse.js'
import { fromWords } from './spoken.js'

const NAMES: Record<string, string> = {
  X: 'mũi đơn', V: 'mũi tăng', A: 'mũi giảm', W: 'lần 3 mũi đơn chung chân', M: 'lần chập 3 mũi đơn',
  T: 'mũi nửa kép', TV: 'mũi tăng nửa kép', TA: 'mũi giảm nửa kép',
  F: 'mũi kép', FV: 'mũi tăng kép', FA: 'mũi giảm kép',
  E: 'mũi kép đôi', CH: 'mũi bính', SL: 'mũi trượt', K: 'mũi bỏ trống',
}

/** One readable round as a Vietnamese sentence; '' when the round cannot be read. */
export function explainRound(text: string, below = 0): string {
  const parsed = parseRound(text, below)
  if (!parsed.ok) return ''
  const loop = /\bBLO\b/i.test(text) ? ', móc vào cánh sau' : /\bFLO\b/i.test(text) ? ', móc vào cánh trước' : ''

  const branches = parsed.stitches.flatMap((s) => (s.branch ? [s.branch] : []))
  if (branches.length) {
    const kinds = new Map<string, number>()
    for (const b of branches) {
      const per = new Map<StitchKind, number>()
      for (const k of b.stitches) per.set(k, (per.get(k) ?? 0) + 1)
      const say = `${b.chain} bính (${[...per].map(([k, n]) => `${n} ${NAMES[k]}`).join(', ')})`
      kinds.set(say, (kinds.get(say) ?? 0) + 1)
    }
    const each = [...kinds].map(([say, n]) => `${n} nhánh ${say}`).join('; ')
    return `Móc ${branches.length} nhánh, mỗi nhánh một chuỗi bính rồi móc ngược về: ${each}${loop}.`
  }

  const plain = convert(fromWords(text, below), 'xva')
    .replace(/\s*\(?\b[BF]LO\b\)?/gi, '')
    .replace(/\s*\(\d+\)\s*$/, '')
    .trim()
  const say = (list: string) =>
    list
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean)
      .map((w) => {
        const m = w.match(/^((?:C\d+(?:\s*\/\s*C\d+)*\s*:?\s*)?)(\d*)\s*([A-Z]+)$/i)
        if (!m) return w
        const color = m[1]!.trim() ? ` màu ${m[1]!.replace(/[\s:]/g, '')}` : ''
        const code = m[3]!.toUpperCase()
        if (code === 'MR') return `làm vòng tròn ma thuật${color}`
        return NAMES[code] ? `${m[2] || 1} ${NAMES[code]}${color}` : w
      })
      .join(', rồi ')
  const g = plain.match(/^(\d*)\s*[([]([^()[\]]*)[)\]]\s*(?:x?\s*(\d+)|(around))?$/i)
  const count = g && (g[4] ? 'quanh vòng' : `${g[1] || g[3] || 1} lần`)
  return `${g ? `Lặp ${count}: ${say(g[2]!)}` : say(plain)}${loop}.`.replace(/^./, (c) => c.toUpperCase())
}
