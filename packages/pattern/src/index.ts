import { z } from 'zod'

// The chart document stored in patterns.doc. Stitches and rounds are added with the editor.
export const chartDocSchema = z.strictObject({
  schemaVersion: z.literal(1),
})
export type ChartDoc = z.infer<typeof chartDocSchema>

// One row of GET /api/patterns.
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
