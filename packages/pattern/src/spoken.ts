// Rewrites a round written in Vietnamese or English words into the symbols that parse.ts reads.
// It is a list of known phrases, not free-form understanding: unknown words stay and make the line unreadable.

// \b does not know Vietnamese letters, so ~ and $ stand for "not inside a word".
const re = (source: string, flags = 'giu') =>
  new RegExp(source.replace(/~/g, '(?<![\\p{L}])').replace(/\$/g, '(?![\\p{L}])'), flags)
const words = (list: string) => re(`~(?:${list})$`)

const ORDINALS: [RegExp, string, string][] = [
  [words('thứ hai|second'), '2', 'nd'],
  [words('thứ ba|third'), '3', 'rd'],
  [words('thứ tư|fourth'), '4', 'th'],
]
// Longer names first: "kép đôi" before "kép".
const STITCH_NAMES: [RegExp, string][] = [
  [words('(?:mũi )?nửa kép|half[- ]double(?: crochets?)?'), 'T'],
  [words('(?:mũi )?kép đôi|(?:double )?treble(?: crochets?)?'), 'E'],
  [words('(?:mũi )?kép|double crochets?'), 'F'],
  [words('(?:mũi )?đơn|single crochets?'), 'X'],
  [words('(?:mũi )?trượt|slip[- ]?st(?:itch(?:es)?)?'), 'SL'],
  [words('(?:mũi )?tăng(?: mũi)?|increases?'), 'V'],
  [words('(?:mũi )?giảm(?: mũi)?|decreases?'), 'A'],
  [words('(?:mũi |móc )?(?:bính|xích)|chains?'), 'CH'],
  [words('vòng (?:tròn )?ma thuật|magic (?:ring|circle|loop)'), 'MR'],
]

const CHAIN_OF_1 =
  /ch\s*(\d+)\s*,\s*in (?:the )?(\d+)(?:st|nd|rd|th)? ch from (?:the )?hook\s*:\s*(sl(?: ?st)?|sc|hdc|dc|tr|[xtfe])(?![\p{L}])/giu
const TO_CHAIN_END =
  /(hook)\*?\s*,?\s*(?:and (?:in )?each (?:ch|st(?:itch)?) across|across|(?:cho )?đến hết(?: chuỗi)?)/giu
const WHOLE_ROUND =
  /^\s*((?:C\d+\s+)?)(?:móc\s+)?(x|v|a|sc|inc|dec)\s+(?:(?:ở |vào |in |into )?(?:mỗi|từng|each|every)\s+(?:mũi|st(?:itch)?)(?: around)?|cả vòng|(?:all )?around)(?![\p{L}])/iu

/** `below` is the stitch count of the round below, for "in every stitch". */
export function fromWords(text: string, below = 0): string {
  // Runs of spaces make the patterns below very slow, so they go first.
  let s = text.normalize('NFC').replace(/\s+/g, ' ').replace(/([)\]])\s*[*×]\s*(?=\d)/g, '$1 x ')
  for (const [from, n, suffix] of ORDINALS) s = s.replace(from, (m) => (/thứ/i.test(m) ? `thứ ${n}` : n + suffix))
  for (const [from, symbol] of STITCH_NAMES) s = s.replace(from, symbol)
  s = chains(s.replace(CHAIN_OF_1, 'CH $1, $3 in $2nd ch from hook')).replace(TO_CHAIN_END, '$1*')
  // A branch without brackets gets them; the total at the end stays outside.
  if (/from\s+(?:the\s+)?hook/i.test(s) && !/[([]/.test(s.replace(/\(\d+\)\s*$/, '')))
    s = s.trim().replace(/^((?:C\d+\s*:?\s*)?)([^]*?)(\s*\(\d+\))?$/, '$1($2)$3')
  return s
    .replace(/(\d+\s*(?:x|sc))\s+(?:vào|trong|in|into)\s+(?:a\s+|the\s+)?MR(?![\p{L}])/giu, 'MR, $1')
    .replace(WHOLE_ROUND, (m, color: string, k: string) =>
      below ? `${color}${/^(a|dec)$/i.test(k) ? Math.floor(below / 2) : below} ${k}` : m,
    )
    .replace(words('rồi|sau đó|tiếp theo|tiếp|then|and then'), ',')
    .replace(words('móc|make|work|crochet'), ' ')
    .replace(/(?<![\p{L}])(x|t|f|v|a|sl)\s+(\d+)\s*(?:lần|times|mũi|sts?)(?![\p{L}])/giu, '$2$1')
    .replace(/(\d+)\s*(x|t|f|v|a|sl)\s*(?:lần|times)(?![\p{L}])/giu, '$1$2')
    .replace(/(^|[,([]\s*)(x|t|f|v|a|sl)\s+(\d+)(?=\s*(?:$|[,)\]]|\(\d))/giu, '$1$3$2')
    .replace(/(\d+\s*(?:x|t|f|v|a|sl))\s+mũi(?![\p{L}])/giu, '$1')
    // "inc x 6", "sc 24": the number comes after the stitch
    .replace(/(?<![\p{L}\d]|[)\]\d]\s*)(sc|hdc|dc|tr|inc|dec)\s*(?:x\s*)?(\d+)(?![\p{L}\d])/giu, '$2 $1')
    // "... lặp lại 6 lần", "repeat 6 times"
    .replace(/([)\]])\s*,?\s*(?:(?:lặp(?: lại)?|repeat(?:ed)?)\s*)?(\d+)\s*(?:lần|times)/giu, '$1 x $2')
    .replace(
      /^\s*((?:C\d+\s+)?)([^()[\]]+?)\s*,?\s*(?:lặp(?: lại)?|repeat(?:ed)?)\s*(\d+)\s*(?:lần|times)?/iu,
      '$1($2) x $3',
    )
    .replace(/,(\s*,)+/g, ',')
    .replace(/^\s*,\s*|\s*,\s*$/g, '')
    .replace(/\s+,/g, ',')
}

const ST = '(x|t|f|e|sl|sc|hdc|dc|tr)'
const AT =
  '(?:(?:(?:ở|từ|vào|tại|in|from|at)\\s+(?:the\\s+)?(?:(?:mũi|CH)\\s+)?(?:thứ\\s*)?|(?:(?:mũi|CH)\\s+)?thứ\\s*)(\\d+)(?:st|nd|rd|th)?|(\\d+)(?:st|nd|rd|th))(?:\\s*(?:CH|mũi)(?![\\p{L}]))?(?:\\s*from (?:the )?hook)?'
const MAKE_CHAIN = re(
  '~(?:(?:lên|bắt|tết|tạo|làm|móc|make)\\s+)?(?:(?:một|a)\\s+)?(?:chuỗi|CH of)\\s*(?:gồm\\s+)?(\\d+)(?:\\s*(?:CH|x|mũi)$)?',
)
const START_CHAIN = re('~(?:lên|bắt|tết)\\s*(\\d+)(?:\\s*(?:CH|x|mũi)$)?')
const COUNTED_CHAIN = re('(?<!next |thứ |skip |bỏ |qua |chừa )~(?:(?:móc|make)\\s+)?(\\d+)\\s*CH$')
const FROM_HOOK = re('~(?:tính )?từ (?:phía )?(?:kim(?: móc)?|móc)$')
const TURN = re(
  '~(?:quay(?: (?:lại|đầu|ngược(?: lại)?))?|móc ngược(?: lại| về)?|work(?:ing)? back|turn(?:ed)?(?: your work)?|work(?:ing)?|bắt đầu|start(?:ing)?|begin(?:ning)?|sau đó|rồi|and then|then|móc|work)$',
)
const SKIP = re('~(?:bỏ|chừa|skip)(?: qua)?(?: the)?(?: (\\d+))?(?: first)?(?: (?:CH|mũi))?(?: đầu(?: tiên)?| sát kim)?$')
const LAST_3 = re('(?:3\\s*(?:x|sc)|(?:x|sc)\\s*3) (?:vào|in)(?: the)? (?:mũi cuối(?: cùng)?|last (?:CH|st))$')
const LAST_INC = re('~(?:v|inc) (?:vào|in)(?: the)? (?:mũi cuối(?: cùng)?|last (?:CH|st))$')
const OTHER_SIDE = re(
  '~(?:(?:on|in) (?:the )?other side(?: of (?:the )?(?:CH|foundation))?|(?:(?:sang|tiếp) )?(?:mặt )?bên kia(?: (?:chuỗi|CH))?)$',
)
const NEXT = re('~(?:and )?(?:(?:in )?(?:the )?next (\\d+)(?: (?:CH|sts?|mũi)$)?|(?:và )?(\\d+) (?:mũi|CH) (?:tiếp theo|còn lại))')
const WORK_BACK = re(`CH\\s*(\\d+)[\\s,.;:]*(?:(?:and|in)\\s+)?(?:${ST}$\\s*)?${AT}([^()\\[\\]]*)([^]*)(?![^])`, 'iu')
const TO_END = re(
  `^(?:${ST}\\s+)?(?:(?:(?:in )?each (?:CH|st) )?across|(?:cho )?đến (?:hết|cuối)(?: (?:chuỗi|CH))?|(?:to )?(?:the )?end)$`,
  'iu',
)
const FIRST_COUNT = re(`^(?:(\\d+)\\s*${ST}|${ST}\\s*(\\d+)?)$`, 'iu')

// Every way to say "make a chain and work back" becomes "CH 10, X in 2nd ch from hook, ...".
function chains(text: string): string {
  let s = text.replace(MAKE_CHAIN, 'CH $1').replace(START_CHAIN, 'CH $1').replace(COUNTED_CHAIN, 'CH $1')
  if (!/CH\s*\d/i.test(s)) return text
  s = s
    .replace(FROM_HOOK, 'from hook')
    .replace(TURN, ' ')
    .replace(SKIP, (_, n?: string) => ` from ${Number(n || 1) + 1}nd ch from hook `)
    .replace(LAST_3, 'W')
    .replace(LAST_INC, 'V')
    .replace(OTHER_SIDE, ', OS,')
    .replace(NEXT, ', $1$2 NEXT')
  const out = s.replace(
    WORK_BACK,
    (_, n: string, st: string | undefined, k1: string | undefined, k2: string | undefined, rest: string, tail: string) => {
      let r = rest.replace(/^[\s,.:;]*(?:and\s+)?/i, '').trim()
      let head = st
      const end = r.match(TO_END)
      let fill = Boolean(end)
      if (end) {
        head ||= end[1]
        r = r.slice(end[0].length)
      }
      if (!head) {
        // "từ mũi thứ 2: 9 mũi đơn": the number already includes the first stitch
        const f = r.match(FIRST_COUNT)
        if (f) {
          head = f[2] || f[3]
          const more = Number(f[1] || f[4] || 1) - 1
          r = (more > 0 ? `${more} ${head}` : '') + r.slice(f[0].length)
        }
      }
      // Symbols mean exactly one stitch; words without a number mean the whole chain.
      if (!r && !st && !end) fill = true
      if (!r && /quay|ngược|turn|work(?:ing)? back|lên \d|bắt|tết|chuỗi|từ (?:mũi|CH)|from (?:the )?\d/i.test(text)) fill = true
      head ||= 'X'
      r = r.replace(/(\d+)\s*NEXT/g, `$1 ${head}`).replace(/^[\s,]+/, '')
      return `CH ${n}, ${head} in ${k1 || k2}nd ch from hook${fill ? '*' : ''}${r ? `, ${r}` : ''}${tail}`
    },
  )
  return out === s ? text : out
}
