import { randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const example = readFileSync('.env.example', 'utf8')
const secret = randomBytes(32).toString('base64url')
// flag wx: never overwrite an existing .env
writeFileSync('.env', example.replace(/^BETTER_AUTH_SECRET=$/m, `BETTER_AUTH_SECRET=${secret}`), { flag: 'wx' })
console.log('Đã tạo .env')
