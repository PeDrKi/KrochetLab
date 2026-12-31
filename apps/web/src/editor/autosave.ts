import { chartDocSchema, checkRounds, partStitches, type Pattern, patternSchema, savedSchema } from '@krochet/pattern'
import { ApiError, getJson, sendJson } from '../api'
import { type Content, readDraft, removeDraft, writeDraft } from './draft'

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict' | 'signedOut' | 'gone'

const WAIT = 1000
const RETRY = 10_000

// Saves still running after their editor closed. Reopening the chart waits for them.
const running = new Map<string, Promise<void>>()

export async function openPattern(id: string): Promise<Pattern> {
  while (running.has(id)) await running.get(id)
  return getJson(`/api/patterns/${id}`, patternSchema)
}

const same = (a: Content, b: Content) =>
  a.title === b.title && JSON.stringify(chartDocSchema.parse(a.doc)) === JSON.stringify(chartDocSchema.parse(b.doc))

const stitchTotal = ({ doc }: Content) =>
  Math.min(
    doc.parts.reduce((sum, p) => sum + p.copies * partStitches(checkRounds(p.rounds, doc.palette.length)), 0),
    2_147_483_647,
  )

/** Sends a chart to the server a moment after each change, one request at a time. */
export class Autosave {
  status: SaveStatus = 'saved'
  readonly initial: Content
  private revision: number
  private newest = 0
  private saved: Content
  private latest: Content
  private timer: ReturnType<typeof setTimeout> | undefined
  private busy = false
  private open = false
  private listeners = new Set<() => void>()

  constructor(
    private readonly pattern: Pattern,
    private readonly onSaved: () => void,
  ) {
    this.saved = { title: pattern.title, doc: pattern.doc }
    const draft = readDraft(pattern.id)
    this.latest = draft && !same(draft, this.saved) ? { title: draft.title, doc: draft.doc } : this.saved
    this.initial = this.latest
    this.revision = this.latest === this.saved ? pattern.revision : draft!.revision
    if (this.latest !== this.saved) this.status = 'dirty'
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Call when the editor opens; the returned function saves what is left when it closes. */
  start = () => {
    this.open = true
    if (this.status === 'dirty') this.schedule(WAIT)
    addEventListener('online', this.save)
    return () => {
      this.open = false
      removeEventListener('online', this.save)
      void this.save()
    }
  }

  change(content: Content) {
    if (content === this.latest) return
    this.latest = content
    this.keepDraft()
    if (this.blocked()) return
    if (!this.busy) this.set('dirty')
    this.schedule(WAIT)
  }

  save = async () => {
    clearTimeout(this.timer)
    if (this.busy || this.blocked() || this.latest === this.saved) return
    this.busy = true
    this.set('saving')
    const run = this.send(this.latest)
    running.set(this.pattern.id, run)
    await run
    this.busy = false
    if (running.get(this.pattern.id) === run) running.delete(this.pattern.id)
    if (this.status !== 'dirty') return
    if (this.open) this.schedule(WAIT)
    else await this.save()
  }

  /** Answer to a conflict: this version replaces the one on the server. */
  overwrite() {
    this.revision = this.newest
    this.set('dirty')
    void this.save()
  }

  private async send(content: Content) {
    try {
      const body = { ...content, stitchTotal: stitchTotal(content), revision: this.revision }
      const { revision } = await sendJson('PUT', `/api/patterns/${this.pattern.id}`, body, savedSchema)
      this.accept(content, revision)
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0
      if (status === 409) await this.compare(content)
      else if (status === 401) this.set('signedOut')
      else if (status === 404) this.set('gone')
      else this.fail()
    }
  }

  // When only the answer to an earlier save got lost, the server already holds this very content.
  private async compare(content: Content) {
    try {
      const current = await getJson(`/api/patterns/${this.pattern.id}`, patternSchema)
      if (same(current, content)) return this.accept(content, current.revision)
      this.newest = current.revision
      this.set('conflict')
    } catch {
      this.fail()
    }
  }

  private accept(content: Content, revision: number) {
    this.revision = revision
    this.saved = content
    if (this.latest === content) {
      removeDraft(this.pattern.id)
      this.set('saved')
    } else {
      this.keepDraft()
      this.set('dirty')
    }
    this.onSaved()
  }

  private fail() {
    this.set('failed')
    if (this.open) this.schedule(RETRY)
  }

  private keepDraft() {
    writeDraft(this.pattern.id, { revision: this.revision, ...this.latest })
  }

  private blocked = () => this.status === 'conflict' || this.status === 'gone'

  private schedule(ms: number) {
    clearTimeout(this.timer)
    this.timer = setTimeout(this.save, ms)
  }

  private set(status: SaveStatus) {
    this.status = status
    this.listeners.forEach((listener) => listener())
  }
}
