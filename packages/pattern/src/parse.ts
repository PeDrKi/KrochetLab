import { fromWords } from './spoken.js'

export type StitchKind = 'X' | 'T' | 'F' | 'E' | 'SL'
/** A chain worked away from the round and back. */
export type Branch = { chain: number; stitches: StitchKind[] }
export type Stitch = {
  /** Stitches of the round below that this one is worked into. */
  used: number
  /** Stitches it leaves for the next round. */
  made: number
  kind: StitchKind
  /** Palette codes (1 = C1). Two codes split an increase. Empty: the round's own color. */
  colors: number[]
  branch?: Branch
}
export type ParsedRound = {
  ok: boolean
  /** Why it could not be read, when more is known than "unknown text". */
  reason: string
  /** Capped at MAX_STITCHES; `made` is the real total. */
  stitches: Stitch[]
  used: number
  made: number
  /** The number in brackets at the end of the line. */
  stated: number | null
  magicRing: boolean
  fromChain: boolean
}

const MAX_STITCHES = 400
export const MAX_ROUND_COUNT = 9999

const COLOR = /(?<![A-Za-z])C\d+(\s*\/\s*C\d+)*\s*:?/gi
const LOOP_ONLY = /\(?\b[BF]LO\b\)?/gi
// (X, CH 14, X in 2nd ch from hook, 10F, T, X)
const BRANCH =
  /^\((?:(SL(?:ST)?|SC|X),)?CH(\d+),(SL(?:ST)?|HDC|SC|DC|TR|[XTFE])IN(?:THE)?(\d+)(?:ND|RD|TH|ST)?CHFROM(?:THE)?HOOK(\*?)((?:,\d*(?:SL(?:ST)?|HDC|SC|DC|TR|INC|OS|[XTFEVW]))*)\)/
// [pattern, used, made]; longer names first
const STITCHES: [RegExp, number, number][] = [
  [/^SL(ST)?/, 1, 1],
  [/^3SCIN1ST|^W/, 1, 3],
  [/^SC3TOG|^M/, 3, 1],
  [/^(SC|HDC|DC|TR)2TOG|^(HDC|DC|SC)?DEC|^[TFE]?A/, 2, 1],
  [/^(HDC|DC|SC)?INC|^[TFE]?V/, 1, 2],
  [/^SK|^K/, 1, 0],
  [/^(HDC|SC|DC|TR)|^[XTFE]/, 1, 1],
]

const kindOf = (name: string): StitchKind =>
  /^SL/.test(name) ? 'SL' : /^(HDC|T(?!R))/.test(name) ? 'T' : /^(DC|F)/.test(name) ? 'F' : /^(TR|E)/.test(name) ? 'E' : 'X'

class Unreadable extends Error {}

/** `below` is the stitch count of the round below, for "(...) around" and "in every stitch". */
export function parseRound(text: string, below = 0): ParsedRound {
  let s = fromWords(text, below)
    .replace(LOOP_ONLY, ' ')
    .replace(COLOR, (m) => `@${m.match(/\d+/g)!.join('/')};`)
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
  let stated: number | null = null
  const total = s.match(/\((\d+)\)$/)
  if (total) {
    stated = Number(total[1])
    s = s.slice(0, total.index)
  }

  let i = 0
  let magicRing = false
  let fromChain = false
  let colors: number[] = []
  const rest = () => s.slice(i)
  const number = () => {
    const m = rest().match(/^\d+/)
    if (!m) return null
    i += m[0].length
    const n = Number(m[0])
    if (n > MAX_ROUND_COUNT) throw new Unreadable('Số mũi quá lớn.')
    return n
  }
  // "x 6" or "6" after a closing bracket
  const times = (lead: number | null) => {
    if (!/^X?\d+($|[,)])/.test(rest())) return lead ?? 1
    if (s[i] === 'X') i++
    return number()!
  }

  function group(depth: number) {
    let used = 0
    let made = 0
    const stitches: Stitch[] = []
    const add = (some: Stitch[], count: number) => {
      for (let n = 0; n < count && some.length && stitches.length < MAX_STITCHES; n++) stitches.push(...some)
    }
    while (i < s.length) {
      if (used > MAX_ROUND_COUNT || made > MAX_ROUND_COUNT) throw new Unreadable('Số mũi quá lớn.')
      if (s[i] === ',') {
        i++
        continue
      }
      if (s[i] === '@') {
        const end = s.indexOf(';', i)
        colors = s.slice(i + 1, end).split('/').map(Number)
        i = end + 1
        continue
      }
      if (s[i] === ')') {
        if (!depth) throw new Unreadable()
        return { used, made, stitches }
      }
      const ring = rest().match(/^(MAGICRING|MR)/)
      if (ring && !depth && !made) {
        i += ring[0].length
        magicRing = true
        continue
      }
      const lead = number()

      const b = rest().match(BRANCH)
      if (b) {
        const branch = readBranch(b)
        i += b[0].length
        const count = times(lead)
        if (b[1]) {
          used += count
          made += count
          add([{ used: 1, made: 1, kind: kindOf(b[1]), colors, branch }], count)
        } else {
          // Not worked into the round below: the part starts from a chain.
          fromChain = true
          made += branch.stitches.length * count
          add([{ used: 0, made: branch.stitches.length, kind: 'X', colors, branch }], count)
        }
        continue
      }
      if (s[i] === '(') {
        i++
        const inner = group(depth + 1)
        i++
        let count = times(lead)
        if (s.startsWith('AROUND', i)) {
          i += 6
          if (!inner.used || !below || below % inner.used)
            throw new Unreadable(below ? `Cụm trong ngoặc dùng ${inner.used} mũi, không chia hết vòng dưới ${below} mũi.` : '')
          count = below / inner.used
        }
        used += inner.used * count
        made += inner.made * count
        add(inner.stitches, count)
        continue
      }
      const threeInOne = lead === 3 && rest().match(/^SCIN1ST/)
      if (threeInOne) {
        i += threeInOne[0].length
        used += 1
        made += 3
        add([{ used: 1, made: 3, kind: 'X', colors }], 1)
        continue
      }
      const row = STITCHES.find(([re]) => re.test(rest()))
      if (!row) throw new Unreadable()
      const name = rest().match(row[0])![0]
      i += name.length
      const count = lead ?? 1
      used += row[1] * count
      made += row[2] * count
      add([{ used: row[1], made: row[2], kind: kindOf(name), colors }], count)
    }
    if (depth) throw new Unreadable()
    return { used, made, stitches }
  }

  try {
    let { used, made, stitches } = group(0)
    // A branch that starts from a chain is a part of its own only when nothing is worked into the round below.
    if (used)
      stitches = stitches.map((st) => {
        if (st.used || !st.branch) return st
        made -= st.made
        return { ...st, made: 0 }
      })
    if (used > MAX_ROUND_COUNT || made > MAX_ROUND_COUNT) throw new Unreadable('Số mũi quá lớn.')
    return { ok: made > 0, reason: '', stitches, used, made, stated, magicRing, fromChain }
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error
    return { ok: false, reason: error.message, stitches: [], used: 0, made: 0, stated, magicRing, fromChain }
  }
}

function readBranch(b: RegExpMatchArray): Branch {
  const chain = Number(b[2])
  const first = kindOf(b[3]!)
  const stitches = [first]
  const more = b[6]!.split(',').filter(Boolean)
  // "OS": worked around to the other side of the chain, so its length no longer limits the stitches.
  const room = more.includes('OS') ? 99 : chain - Number(b[4]) + 1
  let slots = 1
  for (const word of more) {
    if (word === 'OS') continue
    const [, n, name] = word.match(/^(\d*)(.+)$/)!
    const perSlot = /^(V|INC)$/.test(name!) ? 2 : name === 'W' ? 3 : 1
    for (let k = 0; k < Math.min(Number(n || 1), 99); k++) {
      slots++
      for (let q = 0; q < perSlot; q++) stitches.push(kindOf(name!))
    }
  }
  if (b[5]) for (; slots < Math.min(room, 99); slots++) stitches.push(first)
  if (slots > room)
    throw new Unreadable(`Chuỗi ${chain} bính chỉ móc ngược về được ${Math.max(0, room)} mũi, dòng này ghi ${slots} mũi.`)
  return { chain: Math.min(chain, 99), stitches }
}
