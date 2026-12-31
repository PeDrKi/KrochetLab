import type { ReactNode } from 'react'
import { Navigate } from 'react-router'
import { authClient } from '../auth-client'
import form from './form.module.css'
import styles from './SignedIn.module.css'

/** Shows a page to signed-in people and sends everyone else to the sign-in page. */
export function SignedIn({ children }: { children: (userId: string) => ReactNode }) {
  const session = authClient.useSession()
  if (session.data) return children(session.data.user.id)
  if (session.isPending) return null
  // A failed request says nothing about being signed out.
  if (session.error) return <LoadError retry={() => session.refetch()} />
  return <Navigate to="/dang-nhap" replace />
}

export function LoadError({ retry }: { retry: () => void }) {
  return (
    <div className={styles.error}>
      <p role="alert" className={form.error}>
        Không tải được dữ liệu.
      </p>
      <button className={form.secondary} onClick={retry}>
        Thử lại
      </button>
    </div>
  )
}
