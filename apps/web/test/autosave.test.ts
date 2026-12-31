import { blankChart, type Pattern } from '@krochet/pattern'
import { beforeEach, expect, test, vi } from 'vitest'
import { Autosave, openPattern } from '../src/editor/autosave'
import { readDraft } from '../src/editor/draft'

const id = '4be0643f-1d98-573b-97cd-ca98a65347dd'
const chart = (title = '', revision = 1): Pattern => ({
  id, title, revision, status: 'draft', stitchTotal: 6, thumbKey: null, updatedAt: '2026-12-31T00:00:00.000Z', doc: blankChart(),
})
const doc = chart().doc

// A server with one chart. `mode` says what goes wrong with the next saves.
let server: Pattern
let mode: 'ok' | 'offline' | 'answerLost' | 401
let puts: number

beforeEach(() => {
  server = chart()
  mode = 'ok'
  puts = 0
  const store = new Map<string, string>()
  vi.useFakeTimers()
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('removeEventListener', () => {})
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  })
  vi.stubGlobal('fetch', async (_: string, init?: RequestInit) => {
    if (mode === 'offline') throw new TypeError('offline')
    if (init?.method !== 'PUT') return Response.json(server)
    puts++
    await new Promise((done) => setTimeout(done, 100))
    if (mode === 401) return Response.json({}, { status: 401 })
    const { revision, ...body } = JSON.parse(String(init.body))
    if (revision !== server.revision) return Response.json({ revision: server.revision }, { status: 409 })
    server = { ...server, ...body, revision: revision + 1 }
    if (mode === 'answerLost') throw new TypeError('connection reset')
    return Response.json({ revision: server.revision })
  })
})

const open = async () => {
  const save = new Autosave(await openPattern(id), () => {})
  return { save, close: save.start() }
}

test('waits for a pause, then saves the newest text, one request at a time', async () => {
  const { save } = await open()
  save.change({ title: 'T', doc })
  await vi.advanceTimersByTimeAsync(900)
  save.change({ title: 'Th', doc })
  await vi.advanceTimersByTimeAsync(1050)
  expect([puts, save.status]).toEqual([1, 'saving'])
  save.change({ title: 'Thỏ', doc })
  await vi.advanceTimersByTimeAsync(3000)
  expect([puts, save.status, server.title, server.revision]).toEqual([2, 'saved', 'Thỏ', 3])
  expect(readDraft(id)).toBeNull()
})

test('offline: keeps the text on this computer and tries again', async () => {
  const { save } = await open()
  mode = 'offline'
  save.change({ title: 'Thỏ', doc })
  await vi.advanceTimersByTimeAsync(2000)
  expect([save.status, readDraft(id)?.title]).toEqual(['failed', 'Thỏ'])
  mode = 'ok'
  await vi.advanceTimersByTimeAsync(11_000)
  expect([save.status, server.title]).toEqual(['saved', 'Thỏ'])
})

test('a draft left by a crash comes back and is saved', async () => {
  const first = await open()
  mode = 401
  first.save.change({ title: 'Thỏ', doc })
  await vi.advanceTimersByTimeAsync(2000)
  expect(first.save.status).toBe('signedOut')
  mode = 'ok'
  const { save } = await open()
  expect(save.initial.title).toBe('Thỏ')
  await vi.advanceTimersByTimeAsync(2000)
  expect([save.status, server.title]).toEqual(['saved', 'Thỏ'])
})

test('another tab saved first: nothing is overwritten until the person chooses', async () => {
  const { save } = await open()
  server = chart('Tab kia', 2)
  save.change({ title: 'Tab này', doc })
  await vi.advanceTimersByTimeAsync(2000)
  save.change({ title: 'Tab này!', doc })
  await vi.advanceTimersByTimeAsync(20_000)
  expect([save.status, server.title, readDraft(id)?.revision]).toEqual(['conflict', 'Tab kia', 1])
  save.overwrite()
  await vi.advanceTimersByTimeAsync(2000)
  expect([save.status, server.title]).toEqual(['saved', 'Tab này!'])
})

test('a save whose answer got lost is not a conflict', async () => {
  const { save } = await open()
  mode = 'answerLost'
  save.change({ title: 'Thỏ', doc })
  await vi.advanceTimersByTimeAsync(2000)
  expect(save.status).toBe('failed')
  mode = 'ok'
  await vi.advanceTimersByTimeAsync(11_000)
  expect([save.status, server.revision]).toEqual(['saved', 2])
})

test('closing right after typing still saves, and reopening waits for it', async () => {
  const { save, close } = await open()
  save.change({ title: 'Th', doc })
  await vi.advanceTimersByTimeAsync(1050)
  save.change({ title: 'Thỏ', doc })
  close()
  const again = openPattern(id)
  await vi.advanceTimersByTimeAsync(1000)
  expect(await again).toMatchObject({ title: 'Thỏ', revision: 3 })
})
