import type { ColorScope } from '@krochet/pattern'
import form from '../ui/form.module.css'
import styles from './editor.module.css'
import { yarnName, YARNS } from './yarn'

export type Pick = { scope: ColorScope | 'caret'; hex: string | null }

export function ColorPanel({
  pick,
  round,
  code,
  onPick,
  onConfirm,
  onCancel,
}: {
  pick: Pick
  round: number
  code: number
  onPick: (pick: Pick) => void
  onConfirm: () => void
  onCancel: () => void
}) {
  const scopes: [Pick['scope'], string][] = [
    ['part', 'Cả bộ phận'],
    ['from', `Từ vòng ${round} trở đi`],
    ['round', `Chỉ vòng ${round}`],
    ['caret', 'Từ chỗ con trỏ'],
    ['everywhere', `Mọi chỗ đang dùng C${code}`],
  ]
  return (
    <div className={styles.colors}>
      <fieldset>
        <legend>Đổi màu ở đâu</legend>
        {scopes.map(([scope, label]) => (
          <label key={scope}>
            <input type="radio" name="scope" checked={pick.scope === scope} onChange={() => onPick({ ...pick, scope })} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className={styles.swatches} role="group" aria-label="Màu len">
        {YARNS.map(([name, hex]) => (
          <button
            key={hex}
            type="button"
            className={styles.swatch}
            style={{ background: hex }}
            title={name}
            aria-label={name}
            aria-pressed={pick.hex === hex}
            onClick={() => onPick({ ...pick, hex })}
          />
        ))}
        <label className={styles.custom}>
          <input type="color" value={pick.hex ?? '#6f90e8'} onChange={(event) => onPick({ ...pick, hex: event.target.value })} />
          Màu khác
        </label>
      </div>
      <div className={styles.confirm}>
        <button type="button" className={form.button} disabled={!pick.hex} onClick={onConfirm}>
          Xác nhận
        </button>
        <button type="button" className={form.secondary} onClick={onCancel}>
          Huỷ
        </button>
        {pick.hex && <span>{yarnName(pick.hex)}</span>}
      </div>
    </div>
  )
}
