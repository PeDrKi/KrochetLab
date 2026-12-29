import { Link, useNavigate, useSearchParams } from 'react-router'
import { authClient, errorText } from '../auth-client'
import { AuthLayout } from '../ui/AuthLayout'
import { AuthForm, Field, PasswordField } from '../ui/form'
import styles from '../ui/form.module.css'
import { GoogleButton } from '../ui/GoogleButton'

export function SignIn() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const linkError = params.get('error')
  return (
    <AuthLayout
      title="Đăng nhập"
      links={
        <>
          <Link to="/dang-ky">Tạo tài khoản</Link>
          <Link to="/quen-mat-khau">Quên mật khẩu?</Link>
        </>
      }
    >
      {linkError ? (
        <p role="alert" className={styles.error}>
          {errorText({ code: linkError })}
        </p>
      ) : (
        params.has('verified') && <p role="status">Email đã được xác nhận.</p>
      )}
      <AuthForm
        submit="Đăng nhập"
        send={(get) => authClient.signIn.email({ email: get('email'), password: get('password') })}
        onDone={() => navigate('/', { replace: true })}
      >
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <PasswordField />
      </AuthForm>
      <GoogleButton />
    </AuthLayout>
  )
}
