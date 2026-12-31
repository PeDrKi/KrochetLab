import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { blankChart, patternSchema, patternSummarySchema } from '@krochet/pattern'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { createApp } from '../src/app.ts'
import { sendEmail } from '../src/email.ts'
import { prisma } from '../src/prisma.ts'

vi.mock('../src/email.ts', () => ({ sendEmail: vi.fn() }))

const ORIGIN = 'http://localhost:5173'
const PASSWORD = 'mat-khau-cu-1'
let app: Awaited<ReturnType<typeof createApp>>
let base: string
let ipCounter = 0

beforeAll(async () => {
  app = await createApp()
  await app.listen(0, '127.0.0.1')
  base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`
})
afterAll(async () => {
  await app.close()
  await prisma.$disconnect()
})
beforeEach(() => vi.mocked(sendEmail).mockClear())

// Each call uses its own client IP unless the test is about the rate limit.
function call(path: string, { body, cookie = '', ip = `10.0.0.${++ipCounter}`, method = body ? 'POST' : 'GET' }: { body?: object; cookie?: string; ip?: string; method?: string } = {}) {
  return fetch(base + path, {
    method,
    redirect: 'manual',
    headers: { origin: ORIGIN, cookie, 'x-forwarded-for': ip, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
}
const cookieOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
const newEmail = () => `${randomUUID()}@example.com`
const signUp = (email: string) => call('/api/auth/sign-up/email', { body: { name: 'Lan', email, password: PASSWORD } })
const signIn = (email: string, password = PASSWORD) => call('/api/auth/sign-in/email', { body: { email, password } })

// Opens the link of the last email the way the browser does, through the web origin.
function openLastEmail() {
  const link = vi.mocked(sendEmail).mock.lastCall![2]
  expect(link.startsWith(`${ORIGIN}/api/auth/`)).toBe(true)
  return call(link.slice(ORIGIN.length))
}
async function verifiedUser() {
  const email = newEmail()
  await signUp(email)
  await openLastEmail()
  const res = await signIn(email)
  expect(res.status).toBe(200)
  const user = await prisma.user.findUniqueOrThrow({ where: { email } })
  return { email, id: user.id, cookie: cookieOf(res) }
}

test('sign up, verify email, sign in, sign out', async () => {
  const email = newEmail()
  const signedUp = await signUp(email)
  expect(signedUp.status).toBe(200)
  expect(cookieOf(signedUp)).toBe('')

  const early = await signIn(email)
  expect(early.status).toBe(403)
  expect(await early.json()).toMatchObject({ code: 'EMAIL_NOT_VERIFIED' })
  expect(sendEmail).toHaveBeenCalledTimes(2)

  const verified = await openLastEmail()
  expect(verified.status).toBe(302)
  expect(verified.headers.get('location')).toBe('/dang-nhap?verified=1')
  const res = await signIn(email)
  expect(res.status).toBe(200)
  expect(res.headers.getSetCookie()[0]).toMatch(/HttpOnly/i)
  expect(res.headers.getSetCookie()[0]).toMatch(/SameSite=Lax/i)

  const cookie = cookieOf(res)
  expect((await call('/api/patterns', { cookie })).status).toBe(200)
  expect((await call('/api/auth/sign-out', { cookie, body: {} })).status).toBe(200)
  expect((await call('/api/patterns', { cookie })).status).toBe(401)
})

test('rejects a wrong password and a password under 8 characters', async () => {
  const { email } = await verifiedUser()
  expect((await signIn(email, 'sai-mat-khau')).status).toBe(401)
  const short = await call('/api/auth/sign-up/email', { body: { name: 'Lan', email: newEmail(), password: '1234567' } })
  expect(short.status).toBe(400)
})

test('sign-up answers the same for an email that already exists', async () => {
  const { email } = await verifiedUser()
  const [taken, fresh] = [await signUp(email), await signUp(newEmail())]
  expect(taken.status).toBe(fresh.status)
  expect(Object.keys(await taken.json())).toEqual(Object.keys(await fresh.json()))
})

test('password reset changes the password, ends old sessions and works once', async () => {
  const { email, cookie } = await verifiedUser()
  vi.mocked(sendEmail).mockClear()
  const body = { email, redirectTo: '/dat-lai-mat-khau' }
  const known = await call('/api/auth/request-password-reset', { body })
  const unknown = await call('/api/auth/request-password-reset', { body: { ...body, email: newEmail() } })
  expect(known.status).toBe(200)
  expect(unknown.status).toBe(200)
  expect(await unknown.text()).toBe(await known.text())
  expect(sendEmail).toHaveBeenCalledTimes(1)

  const target = new URL((await openLastEmail()).headers.get('location')!, ORIGIN)
  expect(target.pathname).toBe('/dat-lai-mat-khau')
  const reset = () =>
    call('/api/auth/reset-password', { body: { token: target.searchParams.get('token'), newPassword: 'mat-khau-moi-2' } })
  expect((await reset()).status).toBe(200)
  expect((await reset()).status).toBe(400)
  expect((await call('/api/patterns', { cookie })).status).toBe(401)
  expect((await signIn(email)).status).toBe(401)
  expect((await signIn(email, 'mat-khau-moi-2')).status).toBe(200)
})

test('rate limit is stored in the database', async () => {
  const ip = '10.9.9.9'
  const attempt = () => call('/api/auth/sign-in/email', { ip, body: { email: 'x@example.com', password: PASSWORD } })
  for (let i = 0; i < 3; i++) expect((await attempt()).status).toBe(401)
  expect((await attempt()).status).toBe(429)
  expect(await prisma.rateLimit.count({ where: { key: { startsWith: ip } } })).toBe(1)
})

test('patterns are visible only to their owner', async () => {
  const [lan, mai] = [await verifiedUser(), await verifiedUser()]
  const doc = blankChart()
  await prisma.pattern.createMany({
    data: [
      { ownerId: lan.id, title: 'Gấu bông của Lan', doc },
      { ownerId: lan.id, title: 'Đã xoá', doc, deletedAt: new Date() },
      { ownerId: mai.id, title: 'Khăn của Mai', doc },
    ],
  })
  const list = async (cookie: string) =>
    patternSummarySchema.array().parse(await (await call('/api/patterns', { cookie })).json()).map((p) => p.title)
  expect(await list(lan.cookie)).toEqual(['Gấu bông của Lan'])
  expect(await list(mai.cookie)).toEqual(['Khăn của Mai'])
  expect((await call('/api/patterns')).status).toBe(401)
})

test('create, save, reopen and delete a chart', async () => {
  const { cookie } = await verifiedUser()
  const created = await call('/api/patterns', { cookie, body: {} })
  expect(created.status).toBe(201)
  const path = `/api/patterns/${(await created.json()).id}`
  const read = async () => patternSchema.parse(await (await call(path, { cookie })).json())
  expect(await read()).toMatchObject({ title: '', revision: 1, stitchTotal: 6, doc: blankChart() })

  const doc = blankChart()
  doc.parts[0]!.rounds.push({ text: '6V (12)', color: 1 })
  const save = (revision: number, title: string, extra = {}) =>
    call(path, { method: 'PUT', cookie, body: { title, doc, stitchTotal: 18, revision, ...extra } })
  expect(await (await save(1, 'Thỏ')).json()).toEqual({ revision: 2 })
  expect(await read()).toMatchObject({ title: 'Thỏ', revision: 2, stitchTotal: 18, doc })

  // A second tab that still has revision 1 must not overwrite it.
  const stale = await save(1, 'Bản cũ')
  expect(stale.status).toBe(409)
  expect(await stale.json()).toMatchObject({ revision: 2 })
  const race = await Promise.all([save(2, 'A'), save(2, 'B')])
  expect(race.map((r) => r.status).sort()).toEqual([200, 409])

  expect((await save(3, 'Sai', { doc: { schemaVersion: 1 } })).status).toBe(400)
  expect((await save(3, 'Sai', { status: 'done' })).status).toBe(400)
  expect((await read()).revision).toBe(3)

  expect((await call(path, { method: 'DELETE', cookie })).status).toBe(204)
  expect((await call(path, { cookie })).status).toBe(404)
  expect((await save(3, 'Đã xoá')).status).toBe(404)
  expect(await (await call('/api/patterns', { cookie })).json()).toEqual([])
})

test("another person's chart looks like it does not exist", async () => {
  const [lan, mai] = [await verifiedUser(), await verifiedUser()]
  const path = `/api/patterns/${(await (await call('/api/patterns', { cookie: lan.cookie, body: {} })).json()).id}`
  const body = { title: 'Của Mai', doc: blankChart(), stitchTotal: 0, revision: 1 }
  for (const cookie of [mai.cookie, '']) {
    const status = cookie ? 404 : 401
    expect((await call(path, { cookie })).status).toBe(status)
    expect((await call(path, { method: 'PUT', cookie, body })).status).toBe(status)
    expect((await call(path, { method: 'DELETE', cookie })).status).toBe(status)
  }
  expect((await call('/api/patterns/khong-co', { cookie: lan.cookie })).status).toBe(404)
  expect((await call(path, { cookie: lan.cookie })).status).toBe(200)
})

test('health and sign-in options need no session', async () => {
  expect((await call('/health')).status).toBe(200)
  expect(await (await call('/api/sign-in-options')).json()).toEqual({ google: false })
})

test('production refuses to start without an email provider', async () => {
  vi.resetModules()
  vi.stubEnv('NODE_ENV', 'production')
  await expect(vi.importActual('../src/email.ts')).rejects.toThrow('Chưa cấu hình dịch vụ gửi email')
  vi.unstubAllEnvs()
})
