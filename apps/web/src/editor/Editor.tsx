import {
  addRound,
  applyColor,
  type ChartDoc,
  chartDocSchema,
  checkRounds,
  explainRound,
  fixTotal,
  insertColor,
  insertRepeat,
  insertStitch,
  LIMITS,
  type Notation,
  type Part,
  partStitches,
  type Pattern,
  type Round,
  type RoundCheck,
  setNotation,
  toggleLoop,
  type Typing,
  withColor,
} from '@krochet/pattern'
import { useQueryClient } from '@tanstack/react-query'
import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import form from '../ui/form.module.css'
import { Autosave } from './autosave'
import { ColorPanel, type Pick } from './ColorPanel'
import type { Content } from './draft'
import styles from './editor.module.css'
import { roundInputId, RoundRow } from './RoundRow'
import { SaveState } from './SaveState'
import { type Tool, Toolbar } from './Toolbar'
import { useHistory } from './useHistory'
import { yarnName } from './yarn'

// Rounds never change in place, so only the part being typed is read again.
const checked = new WeakMap<Round[], { size: number; checks: RoundCheck[] }>()
function checksOf(part: Part, size: number) {
  let hit = checked.get(part.rounds)
  if (hit?.size !== size) checked.set(part.rounds, (hit = { size, checks: checkRounds(part.rounds, size) }))
  return hit.checks
}

const number = new Intl.NumberFormat('vi-VN')

export function Editor({ pattern, openNewest }: { pattern: Pattern; openNewest: () => void }) {
  const queryClient = useQueryClient()
  const [autosave] = useState(
    () => new Autosave(pattern, () => void queryClient.invalidateQueries({ queryKey: ['patterns'] })),
  )
  const status = useSyncExternalStore(autosave.subscribe, () => autosave.status)
  const { now, change, undo, redo, canUndo } = useHistory<Content>(autosave.initial)
  const [place, setPlace] = useState({ part: '', round: 0 })
  const [pick, setPick] = useState<Pick>({ scope: 'part', hex: null })
  const [notice, setNotice] = useState('')
  // Where the caret last was, for tools used after the field lost focus.
  const caret = useRef({ id: '', start: 0, end: 0 })

  useEffect(() => autosave.start(), [autosave])
  useEffect(() => autosave.change(now), [autosave, now])
  useEffect(() => {
    if (status === 'saved') return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [status])
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      if (key === 'y' || event.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const { doc, title } = now
  const { notation, palette } = doc
  // After an undo the chosen part or round may be gone.
  const part = doc.parts.find((p) => p.id === place.part) ?? doc.parts[0]!
  const index = Math.min(place.round, part.rounds.length - 1)
  const round = part.rounds[index]!
  const checks = checksOf(part, palette.length)
  const below = index ? checks[index - 1]!.count : 0
  const total = doc.parts.reduce((sum, p) => sum + p.copies * partStitches(checksOf(p, palette.length)), 0)

  function edit(next: ChartDoc, tag = ''): boolean {
    const fits = chartDocSchema.safeParse(next).success
    setNotice(fits ? '' : 'Không thêm được nữa: chart hoặc dòng này đã tới giới hạn độ dài.')
    if (fits) change({ title, doc: next }, tag)
    return fits
  }
  const editPart = (next: Part, tag = '') => edit({ ...doc, parts: doc.parts.map((p) => (p === part ? next : p)) }, tag)
  const setText = (at: number, text: string, tag = '') =>
    editPart({ ...part, rounds: part.rounds.with(at, { ...part.rounds[at]!, text }) }, tag)

  function focusRound(at: number, start?: number, end = start) {
    const input = document.getElementById(roundInputId(at)) as HTMLInputElement | null
    input?.focus()
    if (start !== undefined) input?.setSelectionRange(start, end!)
  }
  function typing(): Typing {
    const { id, start, end } = caret.current
    const known = id === `${part.id}/${index}`
    const last = round.text.length
    return { text: round.text, start: known ? Math.min(start, last) : last, end: known ? Math.min(end, last) : last }
  }
  function put(next: Typing, palette = doc.palette) {
    const rounds = part.rounds.with(index, { ...round, text: next.text })
    flushSync(() => edit({ ...doc, palette, parts: doc.parts.map((p) => (p === part ? { ...p, rounds } : p)) }))
    focusRound(index, next.start, next.end)
  }
  function use(tool: Tool) {
    if (typeof tool === 'object') put(insertStitch(typing(), tool.stitch, notation, below))
    else if (tool === 'repeat') put(insertRepeat(typing(), notation, below))
    else put(toggleLoop(typing(), tool, below))
  }
  function newRound(after: number) {
    flushSync(() => {
      if (editPart(addRound(part, after, notation, palette.length))) setPlace({ part: part.id, round: after + 1 })
    })
    focusRound(Math.min(after + 1, part.rounds.length))
  }
  function removeRound(at: number) {
    flushSync(() => {
      editPart({ ...part, rounds: part.rounds.toSpliced(at, 1) })
      setPlace({ part: part.id, round: Math.max(0, at - 1) })
    })
    focusRound(Math.max(0, at - 1))
  }
  function newPart() {
    const id = `p${Math.max(0, ...doc.parts.map((p) => Number(p.id.replace(/\D/g, '')))) + 1}`
    const start = setNotation({ ...doc, parts: [{ id, name: `Bộ phận ${doc.parts.length + 1}`, copies: 1, rounds: [{ text: 'MR, 6X (6)', color: 1 }] }] }, notation)
    flushSync(() => {
      if (edit({ ...doc, parts: [...doc.parts, ...start.parts] })) setPlace({ part: id, round: 0 })
    })
    focusRound(0)
  }
  function removePart() {
    edit({ ...doc, parts: doc.parts.filter((p) => p !== part) })
    setPlace({ part: '', round: 0 })
  }
  function onRoundKey(event: KeyboardEvent, at: number) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') newRound(at)
    else if (event.key === 'ArrowUp' && at) focusRound(at - 1)
    else if (event.key === 'ArrowDown' && at < part.rounds.length - 1) focusRound(at + 1)
    else return
    event.preventDefault()
  }

  const preview = pick.hex && pick.scope !== 'caret' ? applyColor(doc, part.id, index, pick.scope, pick.hex) : doc
  const shown = preview.parts.find((p) => p.id === part.id)!
  const shownChecks = checksOf(shown, preview.palette.length)
  const problems = checks.filter((c) => c.error).length

  function confirmColor() {
    if (!pick.hex) return
    if (pick.scope === 'caret') {
      const { palette, color } = withColor(doc, pick.hex)
      put(insertColor(typing(), color, below), palette)
    } else edit(preview)
    setPick({ ...pick, hex: null })
  }

  return (
    <>
      <title>{`${title || 'Chart chưa đặt tên'} · KrochetLab`}</title>
      <header className={styles.header}>
        <Link to="/" className={styles.back}>
          Chart của tôi
        </Link>
        <h1>
          <input
            aria-label="Tên chart"
            placeholder="Đặt tên chart"
            value={title}
            maxLength={LIMITS.title}
            autoComplete="off"
            onChange={(event) => change({ doc, title: event.target.value }, 'title')}
          />
        </h1>
        <SaveState
          status={status}
          retry={autosave.save}
          openNewest={openNewest}
          overwrite={() => autosave.overwrite()}
        />
        <button type="button" className={form.secondary} disabled={!canUndo} title="Ctrl + Z" onClick={undo}>
          Hoàn tác
        </button>
      </header>
      <main className={styles.main}>
        <div className={styles.top}>
          <div className={styles.tabs} role="group" aria-label="Bộ phận">
            {doc.parts.map((p) => {
              const bad = checksOf(p, palette.length).filter((c) => c.error).length
              return (
                <button
                  key={p.id}
                  type="button"
                  className={styles.tab}
                  aria-pressed={p === part}
                  onClick={() => setPlace({ part: p.id, round: 0 })}
                >
                  {p.name || 'Chưa đặt tên'}
                  {p.copies > 1 && ` × ${p.copies}`}
                  {bad > 0 && <span className={styles.bad} aria-label={`${bad} dòng cần sửa`}>{bad}</span>}
                </button>
              )
            })}
          </div>
          <div className={styles.tabs} role="group" aria-label="Kiểu ký hiệu">
            {(
              [
                ['xva', 'X, V, A'],
                ['en', 'sc, inc'],
              ] as [Notation, string][]
            ).map(([kind, name]) => (
              <button
                key={kind}
                type="button"
                className={styles.tab}
                aria-pressed={notation === kind}
                onClick={() => notation !== kind && edit(setNotation(doc, kind))}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <section className={styles.card} aria-label={part.name || 'Bộ phận'}>
          <div className={styles.part}>
            <input
              aria-label="Tên bộ phận"
              placeholder="Tên bộ phận"
              value={part.name}
              maxLength={LIMITS.partName}
              autoComplete="off"
              onChange={(event) => editPart({ ...part, name: event.target.value }, `name-${part.id}`)}
            />
            <span className={styles.copies} role="group" aria-label="Số cái cần móc">
              <button type="button" aria-label="Bớt một cái" disabled={part.copies === 1} onClick={() => editPart({ ...part, copies: part.copies - 1 })}>
                −
              </button>
              {part.copies} cái
              <button type="button" aria-label="Thêm một cái" disabled={part.copies === LIMITS.copies} onClick={() => editPart({ ...part, copies: part.copies + 1 })}>
                +
              </button>
            </span>
            <button type="button" className={styles.plain} disabled={doc.parts.length === 1} onClick={removePart}>
              Xoá bộ phận
            </button>
          </div>
          <Toolbar
            notation={notation}
            use={use}
            addRound={() => newRound(index)}
            addPart={newPart}
            onColorClosed={() => setPick((p) => ({ ...p, hex: null }))}
            colors={(close) => (
              <ColorPanel
                pick={pick}
                round={index + 1}
                code={round.color}
                onPick={setPick}
                onConfirm={() => {
                  close()
                  confirmColor()
                }}
                onCancel={close}
              />
            )}
          />
          <p role="status" className={form.error} hidden={!notice}>
            {notice}
          </p>
          <ul className={styles.palette} aria-label="Màu đang dùng">
            {preview.palette.map((hex, i) => (
              <li key={i}>
                <i style={{ background: hex }} />C{i + 1} {yarnName(hex)} <small>{hex}</small>
              </li>
            ))}
          </ul>
          <ol className={styles.rounds}>
            {shown.rounds.map((r, i) => (
              <RoundRow
                key={`${part.id}/${i}`}
                index={i}
                round={r}
                check={shownChecks[i]!}
                palette={preview.palette}
                current={i === index}
                onSelect={({ currentTarget: { selectionStart, selectionEnd } }) => {
                  caret.current = { id: `${part.id}/${i}`, start: selectionStart ?? 0, end: selectionEnd ?? 0 }
                  if (part.id !== place.part || i !== place.round) setPlace({ part: part.id, round: i })
                }}
                onType={(text) => setText(i, text, `text-${part.id}-${i}`)}
                onKeyDown={(event) => onRoundKey(event, i)}
                onFixTotal={() => setText(i, fixTotal(part.rounds[i]!.text, checks[i]!.fixTotal!))}
                onRemove={part.rounds.length > 1 ? () => removeRound(i) : undefined}
              />
            ))}
          </ol>
          <button type="button" className={form.secondary} onClick={() => newRound(part.rounds.length - 1)}>
            + Thêm vòng
          </button>
        </section>
        <section className={styles.card}>
          <p>
            <b>Vòng {index + 1} nghĩa là: </b>
            {explainRound(round.text, below) || 'Dòng này chưa đọc được.'}
          </p>
          <p>
            <b>Tổng số mũi: </b>
            {number.format(total)}
            {problems > 0 && `, còn ${problems} dòng cần sửa ở bộ phận này`}
          </p>
        </section>
      </main>
    </>
  )
}
