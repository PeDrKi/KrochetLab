import type { ReactNode } from 'react'
import styles from './AuthLayout.module.css'
import { ChartMotif } from './ChartMotif'

export function AuthLayout({ title, links, children }: { title: string; links?: ReactNode; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <title>{`${title} · KrochetLab`}</title>
      <ChartMotif rounds={16} className={styles.motif} />
      <div className={styles.card}>
        <p className={styles.brand}>KrochetLab</p>
        <h1>{title}</h1>
        {children}
        {links && <nav className={styles.links}>{links}</nav>}
      </div>
    </main>
  )
}
