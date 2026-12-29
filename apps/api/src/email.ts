import { env } from './env.js'

// Better Auth swallows send errors, so a missing provider stops the API at startup instead.
if (env.NODE_ENV === 'production') {
  throw new Error('Chưa cấu hình dịch vụ gửi email cho production (apps/api/src/email.ts)')
}

// A real provider must send in the background: waiting for it would reveal which emails exist.
export function sendEmail(to: string, subject: string, text: string): void {
  console.log(`\n[email] Tới: ${to}\n[email] ${subject}\n[email] ${text}\n`)
}
