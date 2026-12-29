import { join } from 'node:path'
import { startPostgres } from './start-postgres.ts'

const root = join(import.meta.dirname, '../../..')
process.loadEnvFile(join(root, '.env'))
const url = process.env.DATABASE_URL ?? ''
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('DATABASE_URL không trỏ vào máy này, không cần chạy "pnpm db"')
}
await startPostgres(url, join(root, '.postgres'), true)
console.log('Postgres đang chạy. Giữ cửa sổ này mở, nhấn Ctrl+C để tắt.')
