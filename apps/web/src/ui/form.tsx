import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { errorText } from '../auth-client'
import styles from './form.module.css'

export function Field({ label, ...input }: { label: string } & ComponentProps<'input'>) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} required {...input} />
    </div>
  )
}

export function PasswordField({ label = 'Mật khẩu', isNew = false }: { label?: string; isNew?: boolean }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input
          id={id}
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? 8 : undefined}
          maxLength={128}
          aria-describedby={isNew ? `${id}-hint` : undefined}
          required
        />
        <button
          type="button"
          className={styles.toggle}
          aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          onClick={() => setVisible(!visible)}
        >
          {visible ? 'Ẩn' : 'Hiện'}
        </button>
      </div>
      {isNew && (
        <span id={`${id}-hint`} className={styles.hint}>
          Ít nhất 8 ký tự
        </span>
      )}
    </div>
  )
}

type Result = { error: { code?: string; status?: number } | null }

// `send` gets a reader for the form's fields and returns a Better Auth result.
export function AuthForm({
  submit,
  send,
  onDone,
  children,
}: {
  submit: string
  send: (get: (name: string) => string) => Promise<Result>
  onDone: () => void
  children: ReactNode
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  return (
    <form
      className={styles.form}
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        setPending(true)
        setError('')
        const result = await send((name) => String(data.get(name) ?? '')).catch(() => ({ error: {} }))
        setPending(false)
        if (result.error) setError(errorText(result.error))
        else onDone()
      }}
    >
      {children}
      <p role="alert" className={styles.error} hidden={!error}>
        {error}
      </p>
      <button className={styles.button} disabled={pending}>
        {submit}
      </button>
    </form>
  )
}
