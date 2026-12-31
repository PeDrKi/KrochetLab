import { useState } from 'react'

const STEPS = 100

type History<T> = { past: T[]; now: T; future: T[]; tag: string }

/** State with undo and redo. Changes in a row with the same tag, such as typing in one field, undo together. */
export function useHistory<T>(initial: T) {
  const [history, setHistory] = useState<History<T>>({ past: [], now: initial, future: [], tag: '' })
  return {
    now: history.now,
    canUndo: history.past.length > 0,
    change: (now: T, tag = '') =>
      setHistory((h) => ({ past: tag && tag === h.tag ? h.past : [...h.past, h.now].slice(-STEPS), now, future: [], tag })),
    undo: () =>
      setHistory((h) =>
        h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], tag: '' } : h,
      ),
    redo: () =>
      setHistory((h) =>
        h.future.length ? { past: [...h.past, h.now], now: h.future[0]!, future: h.future.slice(1), tag: '' } : h,
      ),
  }
}
