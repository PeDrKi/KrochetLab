import { useState } from 'react'
import { Link } from 'react-router'
import { authClient } from '../auth-client'
import { AuthLayout } from '../ui/AuthLayout'
import { AuthForm, Field, PasswordField } from '../ui/form'
import { GoogleButton } from '../ui/GoogleButton'

export function SignUp() {
  const [done, setDone] = useState(false)
  if (done)
    return (
      <AuthLayout title="Kiểm tra hộp thư" links={<Link to="/dang-nhap">Đăng nhập</Link>}>
        <p role="status">Mở link trong email để xác nhận tài khoản.</p>
      </AuthLayout>
    )
  return (
    <AuthLayout title="Đăng ký" links={<Link to="/dang-nhap">Đã có tài khoản? Đăng nhập</Link>}>
      <AuthForm
        submit="Đăng ký"
        send={(get) =>
          authClient.signUp.email({
            name: get('name').trim(),
            email: get('email'),
            password: get('password'),
          })
        }
        onDone={() => setDone(true)}
      >
        <Field label="Tên" name="name" autoComplete="name" maxLength={100} pattern=".*\S.*" title="Nhập tên của bạn" />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <PasswordField isNew />
      </AuthForm>
      <GoogleButton />
    </AuthLayout>
  )
}
