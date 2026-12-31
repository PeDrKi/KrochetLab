import { type PatternSummary, patternSummarySchema } from '@krochet/pattern'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { getJson, remove, sendJson } from '../api'
import { authClient } from '../auth-client'
import { removeDraft } from '../editor/draft'
import { ChartMotif } from '../ui/ChartMotif'
import form from '../ui/form.module.css'
import { LoadError, SignedIn } from '../ui/SignedIn'
import styles from './MyCharts.module.css'

export const MyCharts = () => <SignedIn>{(userId) => <Charts userId={userId} />}</SignedIn>

const number = new Intl.NumberFormat('vi-VN')
const day = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' })

function Charts({ userId }: { userId: string }) {
  const queryClient = useQueryClient()
  const [signOutFailed, setSignOutFailed] = useState(false)
  const charts = useQuery({
    queryKey: ['patterns', userId],
    queryFn: () => getJson('/api/patterns', patternSummarySchema.array()),
  })
  const navigate = useNavigate()
  const create = useMutation({
    mutationFn: () => sendJson('POST', '/api/patterns', {}, z.object({ id: z.uuid() })),
    onSuccess: ({ id }) => navigate(`/chart/${id}`),
  })
  const discard = useMutation({
    mutationFn: (chart: PatternSummary) => remove(`/api/patterns/${chart.id}`),
    onSuccess: (_, chart) => {
      removeDraft(chart.id)
      return queryClient.invalidateQueries({ queryKey: ['patterns'] })
    },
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
        <div className={styles.top}>
          <h1>Chart của tôi</h1>
          <button className={form.button} disabled={create.isPending} onClick={() => create.mutate()}>
            Tạo chart mới
          </button>
        </div>
        {(create.isError || discard.isError) && (
          <p role="alert" className={form.error}>
            {create.isError ? 'Chưa tạo được chart.' : 'Chưa xoá được chart.'} Hãy thử lại.
          </p>
        )}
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
              <li key={chart.id}>
                <Link to={`/chart/${chart.id}`}>{chart.title || 'Chưa đặt tên'}</Link>
                <span>
                  {number.format(chart.stitchTotal)} mũi, sửa {day.format(new Date(chart.updatedAt))}
                </span>
                <button
                  className={form.secondary}
                  aria-label={`Xoá ${chart.title || 'chart chưa đặt tên'}`}
                  disabled={discard.isPending}
                  onClick={() => confirm(`Xoá "${chart.title || 'Chưa đặt tên'}"?`) && discard.mutate(chart)}
                >
                  Xoá
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
