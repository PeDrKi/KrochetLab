import { chartDocSchema, LIMITS } from '@krochet/pattern'
import { z } from 'zod'

// What was typed but not yet saved, so a crash or a lost connection does not lose it.
const draftSchema = z.object({ revision: z.int(), title: z.string().max(LIMITS.title), doc: chartDocSchema })
type Draft = z.infer<typeof draftSchema>
export type Content = Pick<Draft, 'title' | 'doc'>

const key = (id: string) => `draft:${id}`

export function readDraft(id: string): Draft | null {
  try {
    return draftSchema.parse(JSON.parse(localStorage.getItem(key(id)) ?? ''))
  } catch {
    return null
  }
}

export function writeDraft(id: string, draft: Draft) {
  try {
    localStorage.setItem(key(id), JSON.stringify(draft))
  } catch {
    // Storage is full or blocked: saving to the server still works.
  }
}

export function removeDraft(id: string) {
  try {
    localStorage.removeItem(key(id))
  } catch {
    // Same as above.
  }
}
