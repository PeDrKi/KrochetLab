import { useState } from 'react'
import { Link } from 'react-router'
import { authClient } from '../auth-client'
import { AuthLayout } from '../ui/AuthLayout'
import { AuthForm, Field } from '../ui/form'

export function ForgotPassword() {
  const [done, setDone] = useState(false)
  return (
    <AuthLayout title="Quên mật khẩu" links={<Link to="/dang-nhap">Đăng nhập</Link>}>
      {done ? (
        <p role="status">Nếu email này có tài khoản, link đặt lại mật khẩu đang ở trong hộp thư.</p>
      ) : (
        <AuthForm
          submit="Gửi link"
          send={(get) => authClient.requestPasswordReset({ email: get('email'), redirectTo: '/dat-lai-mat-khau' })}
          onDone={() => setDone(true)}
        >
          <Field label="Email" name="email" type="email" autoComplete="email" />
        </AuthForm>
      )}
    </AuthLayout>
  )
}
