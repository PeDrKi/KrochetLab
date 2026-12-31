import { z } from 'zod'
import { MAX_ROUND_COUNT, parseRound, type ParsedRound } from './parse.js'

export const LIMITS = { title: 120, partName: 60, parts: 60, rounds: 300, roundText: 500, copies: 20, colors: 40 }

const hexSchema = z.string().regex(/^#[0-9a-f]{6}$/)

// The chart document stored in patterns.doc. Rounds keep the text as typed; everything else is read from it.
export const chartDocSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    notation: z.enum(['xva', 'en']),
    /** C1 is the first color. Colors are only added, so codes already in the text keep their meaning. */
    palette: z.array(hexSchema).min(1).max(LIMITS.colors),
    parts: z
      .array(
        z.strictObject({
          id: z.string().min(1).max(40),
          name: z.string().max(LIMITS.partName),
          copies: z.int().min(1).max(LIMITS.copies),
          rounds: z
            .array(
              z.strictObject({
                text: z.string().max(LIMITS.roundText),
                /** Palette code of the round, 1 for C1. Codes inside the text win over it. */
                color: z.int().min(1),
              }),
            )
            .min(1)
            .max(LIMITS.rounds),
        }),
      )
      .min(1)
      .max(LIMITS.parts),
  })
  .refine((doc) => doc.parts.every((p) => p.rounds.every((r) => r.color <= doc.palette.length)), 'unknown color')
  .refine((doc) => new Set(doc.parts.map((p) => p.id)).size === doc.parts.length, 'duplicate part id')
export type ChartDoc = z.infer<typeof chartDocSchema>
export type Part = ChartDoc['parts'][number]
export type Round = Part['rounds'][number]

export const blankChart = (): ChartDoc => ({
  schemaVersion: 1,
  notation: 'xva',
  palette: ['#6f90e8'],
  parts: [{ id: 'p1', name: 'Bộ phận 1', copies: 1, rounds: [{ text: 'MR, 6X (6)', color: 1 }] }],
})

export type RoundCheck = {
  parsed: ParsedRound
  /** Stitches this round leaves for the next one. For an unreadable round: the best guess, so later rounds stay useful. */
  count: number
  /** Palette codes the round really uses. */
  colors: number[]
  error: string
  /** The number that should stand in the brackets, when that is the only mistake. */
  fixTotal: number | null
}

export function checkRounds(rounds: Round[], paletteSize: number): RoundCheck[] {
  let below = 0
  return rounds.map((round, i) => {
    const parsed = parseRound(round.text, below)
    const colors = parsed.ok
      ? [...new Set(parsed.stitches.filter((s) => s.made).flatMap((s) => (s.colors.length ? s.colors : [round.color])))]
      : [round.color]
    const missing = colors.find((c) => c < 1 || c > paletteSize)
    let error = ''
    let fixTotal: number | null = null
    if (!parsed.ok) error = parsed.reason || 'Chưa đọc được dòng này. Ví dụ đúng: (2X, V) x 6 (24) hoặc (2 sc, inc) x 6 (24).'
    else if (missing !== undefined) error = `Chưa có màu C${missing} trong bảng màu.`
    else if (i === 0 && !parsed.magicRing && !parsed.fromChain) error = 'Vòng đầu cần bắt đầu bằng MR, ví dụ MR, 6X (6).'
    else if (i > 0 && parsed.used !== below && !(parsed.fromChain && !parsed.used))
      error = `Vòng này dùng ${parsed.used} mũi, vòng dưới có ${below} mũi.`
    else if (parsed.stated !== null && parsed.stated !== parsed.made) {
      error = `Trong ngoặc ghi ${parsed.stated}, nhưng móc ra ${parsed.made} mũi.`
      fixTotal = parsed.made
    }
    const count = parsed.ok ? parsed.made : Math.min(parsed.stated || below || 6, MAX_ROUND_COUNT)
    below = count
    return { parsed, count, colors: colors.filter((c) => c >= 1 && c <= paletteSize), error, fixTotal }
  })
}

/** All stitches of one copy of a part, with the chains and stitches of its branches. */
export const partStitches = (checks: RoundCheck[]) =>
  checks.reduce(
    (sum, { count, parsed }) =>
      sum +
      count +
      parsed.stitches.reduce((n, s) => n + (s.branch ? s.branch.chain + (s.used ? s.branch.stitches.length : 0) : 0), 0),
    0,
  )

export const patternSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: z.enum(['draft', 'making', 'done']),
  revision: z.int(),
  stitchTotal: z.int(),
  thumbKey: z.string().nullable(),
  updatedAt: z.iso.datetime(),
})
export type PatternSummary = z.infer<typeof patternSummarySchema>

export const patternSchema = patternSummarySchema.extend({ doc: chartDocSchema })
export type Pattern = z.infer<typeof patternSchema>

/** Body of PUT /api/patterns/:id. `revision` is the one the edit started from. */
export const savePatternSchema = z.strictObject({
  title: z.string().max(LIMITS.title),
  doc: chartDocSchema,
  // Counted by the editor: it is shown only to the owner, so the API does not parse the whole chart again.
  stitchTotal: z.int().min(0).max(2_147_483_647),
  revision: z.int().min(1),
})
export type SavePattern = z.infer<typeof savePatternSchema>
export const savedSchema = z.object({ revision: z.int() })
