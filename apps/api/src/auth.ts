import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { sendEmail } from './email.js'
import { env } from './env.js'
import { prisma } from './prisma.js'

export const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined

export const auth = betterAuth({
  // The web app proxies /api, so the browser only ever sees one origin.
  baseURL: env.APP_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: 'postgresql', transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => sendEmail(user.email, 'Đặt lại mật khẩu KrochetLab', url),
    // The web page answers the same for new and existing emails; only the inbox owner learns more.
    onExistingUserSignUp: async ({ user }) =>
      sendEmail(user.email, 'Bạn đã có tài khoản KrochetLab', `${env.APP_URL}/dang-nhap`),
  },
  emailVerification: {
    sendOnSignIn: true,
    // Links resent at sign-in carry no callback, so every link is built here to end on the sign-in page.
    sendVerificationEmail: async ({ user, token }) => {
      const query = new URLSearchParams({ token, callbackURL: '/dang-nhap?verified=1' })
      sendEmail(user.email, 'Xác nhận email KrochetLab', `${env.APP_URL}/api/auth/verify-email?${query}`)
    },
  },
  socialProviders: google ? { google } : {},
  // shortcut: behind Vercel and Render all clients share one bucket until advanced.ipAddress is set, do it at first deploy.
  rateLimit: { enabled: true, storage: 'database' },
})
