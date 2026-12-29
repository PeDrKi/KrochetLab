import { patternSummarySchema } from '@krochet/pattern'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { getJson } from '../api'
import { authClient } from '../auth-client'
import { ChartMotif } from '../ui/ChartMotif'
import form from '../ui/form.module.css'
import styles from './MyCharts.module.css'

export function MyCharts() {
  const session = authClient.useSession()
  if (session.data) return <Charts userId={session.data.user.id} />
  if (session.isPending) return null
  // A failed request says nothing about being signed out.
  if (session.error) return <LoadError retry={() => session.refetch()} />
  return <Navigate to="/dang-nhap" replace />
}

function LoadError({ retry }: { retry: () => void }) {
  return (
    <div className={styles.main}>
      <p role="alert" className={form.error}>
        Không tải được dữ liệu.
      </p>
      <button className={form.secondary} onClick={retry}>
        Thử lại
      </button>
    </div>
  )
}

function Charts({ userId }: { userId: string }) {
  const queryClient = useQueryClient()
  const [signOutFailed, setSignOutFailed] = useState(false)
  const charts = useQuery({
    queryKey: ['patterns', userId],
    queryFn: () => getJson('/api/patterns', patternSummarySchema.array()),
  })
  async function signOut() {
    const { error } = await authClient.signOut().catch(() => ({ error: true }))
    if (error) setSignOutFailed(true)
    else queryClient.clear()
  }
  return (
    <>
      <title>Chart của tôi · KrochetLab</title>
      <header className={styles.header}>
        <span className={styles.brand}>KrochetLab</span>
        <button className={form.secondary} onClick={signOut}>
          Đăng xuất
        </button>
      </header>
      <main className={styles.main}>
        {signOutFailed && (
          <p role="alert" className={form.error}>
            Chưa đăng xuất được. Hãy thử lại.
          </p>
        )}
        <h1>Chart của tôi</h1>
        {charts.isError && <LoadError retry={() => charts.refetch()} />}
        {charts.data?.length === 0 && (
          <div className={styles.empty}>
            <ChartMotif rounds={5} className={styles.motif} />
            <p>Chưa có chart nào.</p>
          </div>
        )}
        {!!charts.data?.length && (
          <ul className={styles.list}>
            {charts.data.map((chart) => (
              <li key={chart.id}>{chart.title}</li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
