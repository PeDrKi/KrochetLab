import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startPostgres } from '../scripts/start-postgres.ts'

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number }
      server.close(() => resolve(port))
    })
  })

export default async function setup() {
  // Set before any test loads env.ts: values already present win over .env.
  process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${await freePort()}/test`
  process.env.APP_URL = 'http://localhost:5173'
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString('hex')
  process.env.GOOGLE_CLIENT_ID = ''
  process.env.GOOGLE_CLIENT_SECRET = ''

  const pg = await startPostgres(process.env.DATABASE_URL, mkdtempSync(join(tmpdir(), 'krochetlab-test-')), false)
  execSync('prisma migrate deploy', { stdio: 'inherit' })
  return () => pg.stop()
}
