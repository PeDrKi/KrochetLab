import { convert, type Notation } from '@krochet/pattern'
import { type ReactNode, useRef, useState } from 'react'
import form from '../ui/form.module.css'
import styles from './editor.module.css'

export type Tool = { stitch: string } | 'repeat' | 'BLO' | 'FLO'

const MENUS: Record<'inc' | 'dec' | 'more', [code: string, meaning: string, tool: Tool][]> = {
  inc: [
    ['V', '2 mũi đơn chung chân', { stitch: 'V' }],
    ['W', '3 mũi đơn chung chân', { stitch: 'W' }],
    ['TV', '2 mũi nửa kép chung chân', { stitch: 'TV' }],
    ['FV', '2 mũi kép chung chân', { stitch: 'FV' }],
  ],
  dec: [
    ['A', 'chập 2 mũi đơn', { stitch: 'A' }],
    ['M', 'chập 3 mũi đơn', { stitch: 'M' }],
    ['TA', 'chập 2 mũi nửa kép', { stitch: 'TA' }],
    ['FA', 'chập 2 mũi kép', { stitch: 'FA' }],
  ],
  more: [
    ['T', 'mũi nửa kép', { stitch: 'T' }],
    ['F', 'mũi kép', { stitch: 'F' }],
    ['E', 'mũi kép đôi', { stitch: 'E' }],
    ['K', 'bỏ trống 1 mũi', { stitch: 'K' }],
    ['BLO', 'cả vòng móc vào cánh sau', 'BLO'],
    ['FLO', 'cả vòng móc vào cánh trước', 'FLO'],
  ],
}

const HELP: [code: string, meaning: string][] = [
  ['MR', 'Vòng tròn ma thuật, dùng để mở đầu.'],
  ['X', 'Mũi đơn: một chân ra một mũi.'],
  ['V', 'Tăng: 2 mũi đơn chung một chân.'],
  ['A', 'Giảm: chập 2 mũi thành 1.'],
  ['SL', 'Mũi trượt: nối vòng hoặc kết thúc.'],
]

type Panel = keyof typeof MENUS | 'color'

export function Toolbar({
  notation,
  use,
  addRound,
  addPart,
  onColorClosed,
  colors,
}: {
  notation: Notation
  use: (tool: Tool) => void
  addRound: () => void
  addPart: () => void
  onColorClosed: () => void
  colors: (close: () => void) => ReactNode
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const help = useRef<HTMLDialogElement>(null)
  const code = (letter: string) => convert(letter, notation)
  function show(next: Panel | null) {
    if (panel === 'color') onColorClosed()
    setPanel(next)
  }
  const close = () => show(null)
  function run(action: () => void) {
    close()
    action()
  }
  const opener = (name: Panel, label: string, title: string) => (
    <button
      type="button"
      className={styles.tool}
      title={title}
      aria-expanded={panel === name}
      onClick={() => show(panel === name ? null : name)}
    >
      {label} ▾
    </button>
  )
  return (
    <div
      ref={bar}
      className={styles.toolbar}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !panel) return
        close()
        bar.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus()
      }}
      // Clicking a tool must not take the caret out of the round being typed.
      onMouseDown={(event) => {
        if (!(event.target as Element).closest('input, label, dialog')) event.preventDefault()
      }}
    >
      <div className={styles.tools} role="group" aria-label="Chèn vào vòng đang chọn">
        <button type="button" className={styles.tool} title="Chèn mũi đơn" onClick={() => run(() => use({ stitch: 'X' }))}>
          {code('X')}
        </button>
        <button type="button" className={styles.tool} title="Chèn mũi trượt" onClick={() => run(() => use({ stitch: 'SL' }))}>
          {code('SL')}
        </button>
        {opener('inc', code('V'), 'Các kiểu tăng')}
        {opener('dec', code('A'), 'Các kiểu giảm')}
        {opener('more', 'Khác', 'Mũi khác')}
        <button type="button" className={styles.tool} title="Lặp cho vừa vòng dưới" onClick={() => run(() => use('repeat'))}>
          Lặp
        </button>
        <button type="button" className={styles.tool} title="Thêm vòng sau vòng đang chọn" onClick={() => run(addRound)}>
          + Vòng
        </button>
        <button type="button" className={styles.tool} onClick={() => run(addPart)}>
          + Bộ phận
        </button>
        {opener('color', 'Màu', 'Đổi màu len')}
        <button type="button" className={styles.tool} aria-label="Giải thích ký hiệu" onClick={() => help.current?.showModal()}>
          ?
        </button>
      </div>
      {panel && panel !== 'color' && (
        <div className={styles.panel}>
          {MENUS[panel].map(([letter, meaning, tool]) => (
            <button key={letter} type="button" className={styles.choice} onClick={() => run(() => use(tool))}>
              <b>{code(letter)}</b> {meaning}
            </button>
          ))}
        </div>
      )}
      {panel === 'color' && <div className={styles.panel}>{colors(close)}</div>}
      <dialog ref={help} className={styles.dialog} aria-labelledby="help-title">
        <h2 id="help-title">Ký hiệu thường dùng</h2>
        <dl className={styles.help}>
          {HELP.map(([letter, meaning]) => (
            <div key={letter}>
              <dt>{code(letter)}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
          <div>
            <dt>{code('(2X, V) x 6 (24)')}</dt>
            <dd>Lặp 6 lần, cả vòng có 24 mũi.</dd>
          </div>
          <div>
            <dt>{code('C1 4X, C2 2X')}</dt>
            <dd>4 mũi màu C1, rồi 2 mũi màu C2.</dd>
          </div>
        </dl>
        <form method="dialog">
          <button className={form.button}>Đóng</button>
        </form>
      </dialog>
    </div>
  )
}
