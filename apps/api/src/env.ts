import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

const envFile = join(import.meta.dirname, '../../../.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

const optional = z.string().optional().transform((v) => v || undefined)

export const env = z
  .object({
    // Unset counts as production, so a forgotten value never prints email links to a server log.
    NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
    PORT: z.coerce.number().int().default(3000),
    APP_URL: z.url(),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
  })
  .parse(process.env)
