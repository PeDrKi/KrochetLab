import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api'
import { openPattern } from '../editor/autosave'
import { removeDraft } from '../editor/draft'
import { Editor } from '../editor/Editor'
import { LoadError, SignedIn } from '../ui/SignedIn'
import styles from './MyCharts.module.css'

export function ChartEditor() {
  const { id = '' } = useParams()
  return <SignedIn>{() => <Loader key={id} id={id} />}</SignedIn>
}

function Loader({ id }: { id: string }) {
  const [opened, setOpened] = useState(0)
  // The editor owns the chart once it is open, so nothing refetches it behind the person's back.
  const chart = useQuery({
    queryKey: ['pattern', id],
    queryFn: () => openPattern(id),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (count, error) => !(error instanceof ApiError) && count < 3,
  })
  async function openNewest() {
    const { isSuccess } = await chart.refetch()
    if (!isSuccess) return
    removeDraft(id)
    setOpened(opened + 1)
  }
  if (chart.data) return <Editor key={opened} pattern={chart.data} openNewest={openNewest} />
  if (chart.error instanceof ApiError && chart.error.status === 404)
    return (
      <main className={styles.main}>
        <h1>Không tìm thấy chart này</h1>
        <p>
          <Link to="/">Về Chart của tôi</Link>
        </p>
      </main>
    )
  if (chart.isError) return <LoadError retry={() => chart.refetch()} />
  return null
}
