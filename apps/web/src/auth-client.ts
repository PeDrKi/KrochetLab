import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient()

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email hoặc mật khẩu không đúng.',
  EMAIL_NOT_VERIFIED: 'Email chưa được xác nhận. Chúng tôi vừa gửi lại link vào hộp thư của bạn.',
  PASSWORD_TOO_SHORT: 'Mật khẩu cần ít nhất 8 ký tự.',
  PASSWORD_TOO_LONG: 'Mật khẩu dài tối đa 128 ký tự.',
  INVALID_EMAIL: 'Email không hợp lệ.',
  INVALID_TOKEN: 'Link không đúng hoặc đã được dùng.',
  TOKEN_EXPIRED: 'Link đã hết hạn.',
}

export function errorText(error: { code?: string; status?: number }) {
  if (error.status === 429) return 'Bạn thử quá nhiều lần. Đợi một phút rồi thử lại.'
  return messages[error.code ?? ''] ?? 'Có lỗi xảy ra. Hãy thử lại.'
}
