import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { authClient } from '../auth-client'
import { AuthLayout } from '../ui/AuthLayout'
import { AuthForm, PasswordField } from '../ui/form'

export function ResetPassword() {
  const [params] = useSearchParams()
  const [done, setDone] = useState(false)
  const token = params.get('token')
  if (!token)
    return (
      <AuthLayout title="Link không dùng được" links={<Link to="/quen-mat-khau">Gửi link mới</Link>}>
        <p role="alert">Link không đúng hoặc đã hết hạn.</p>
      </AuthLayout>
    )
  return (
    <AuthLayout title="Đặt lại mật khẩu" links={<Link to="/dang-nhap">Đăng nhập</Link>}>
      {done ? (
        <p role="status">Mật khẩu đã được đổi.</p>
      ) : (
        <AuthForm
          submit="Đổi mật khẩu"
          send={(get) => authClient.resetPassword({ newPassword: get('password'), token })}
          onDone={() => setDone(true)}
        >
          <PasswordField label="Mật khẩu mới" isNew />
        </AuthForm>
      )}
    </AuthLayout>
  )
}
