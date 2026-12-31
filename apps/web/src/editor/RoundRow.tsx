import { LIMITS, type Round, type RoundCheck } from '@krochet/pattern'
import type { CSSProperties, KeyboardEvent, SyntheticEvent } from 'react'
import styles from './editor.module.css'

export const roundInputId = (index: number) => `round-${index}`

export function RoundRow({
  index,
  round,
  check,
  palette,
  current,
  onSelect,
  onType,
  onKeyDown,
  onFixTotal,
  onRemove,
}: {
  index: number
  round: Round
  check: RoundCheck
  palette: string[]
  current: boolean
  onSelect: (event: SyntheticEvent<HTMLInputElement>) => void
  onType: (text: string) => void
  onKeyDown: (event: KeyboardEvent) => void
  onFixTotal: () => void
  onRemove?: () => void
}) {
  const id = roundInputId(index)
  const name = `Vòng ${index + 1}`
  const { error, fixTotal } = check
  // A line with several colors stays in the normal text color.
  const yarn = check.colors.length === 1 ? palette[check.colors[0]! - 1] : undefined
  return (
    <li className={styles.round} data-current={current || undefined}>
      <label htmlFor={id}>R{index + 1}</label>
      <span className={styles.dots} title={check.colors.map((c) => `C${c}`).join(', ')}>
        {check.colors.map((c) => (
          <i key={c} style={{ background: palette[c - 1] }} />
        ))}
      </span>
      <input
        id={id}
        aria-label={name}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        value={round.text}
        maxLength={LIMITS.roundText}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        style={yarn ? ({ '--yarn': yarn } as CSSProperties) : undefined}
        onFocus={onSelect}
        onSelect={onSelect}
        onChange={(event) => onType(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <output htmlFor={id}>{check.parsed.ok ? `${check.count} mũi` : ''}</output>
      <button type="button" className={styles.remove} aria-label={`Xoá vòng ${index + 1}`} disabled={!onRemove} onClick={onRemove}>
        ×
      </button>
      {error && (
        <p id={`${id}-error`} className={styles.problem}>
          {error}{' '}
          {fixTotal !== null && (
            <button type="button" onClick={onFixTotal}>
              Sửa thành ({fixTotal})
            </button>
          )}
        </p>
      )}
    </li>
  )
}
