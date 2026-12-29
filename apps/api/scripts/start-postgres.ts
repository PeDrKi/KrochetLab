import { existsSync } from 'node:fs'
import { join } from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'

// A real Postgres from node_modules, for machines without Docker or an installed Postgres.
export async function startPostgres(databaseUrl: string, databaseDir: string, persistent: boolean) {
  const url = new URL(databaseUrl)
  const database = url.pathname.slice(1)
  const pg = new EmbeddedPostgres({
    databaseDir,
    persistent,
    port: Number(url.port),
    user: url.username,
    password: url.password,
    // Windows would otherwise pick a legacy encoding that cannot hold Vietnamese.
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
  })
  if (!existsSync(join(databaseDir, 'PG_VERSION'))) await pg.initialise()
  await pg.start()

  const client = pg.getPgClient()
  await client.connect()
  const { rowCount } = await client.query('select 1 from pg_database where datname = $1', [database])
  await client.end()
  if (!rowCount) await pg.createDatabase(database)
  return pg
}
