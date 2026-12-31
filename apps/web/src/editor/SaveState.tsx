import { Link } from 'react-router'
import type { SaveStatus } from './autosave'
import styles from './editor.module.css'

const TEXT: Record<SaveStatus, string> = {
  saved: 'Đã lưu',
  dirty: 'Đang lưu...',
  saving: 'Đang lưu...',
  failed: 'Chưa lưu được, đang giữ tạm trên máy này.',
  conflict: 'Chart này đã được sửa ở nơi khác.',
  signedOut: 'Bạn đã bị đăng xuất. Phần chưa lưu vẫn còn trên máy này.',
  gone: 'Chart này đã bị xoá nên không lưu được nữa.',
}

export function SaveState({
  status,
  retry,
  openNewest,
  overwrite,
}: {
  status: SaveStatus
  retry: () => void
  openNewest: () => void
  overwrite: () => void
}) {
  const fine = status === 'saved' || status === 'dirty' || status === 'saving'
  return (
    <div className={fine ? styles.saved : styles.alert} role={fine ? 'status' : 'alert'}>
      {TEXT[status]}
      {status === 'failed' && (
        <button type="button" onClick={retry}>
          Lưu lại
        </button>
      )}
      {status === 'signedOut' && <Link to="/dang-nhap">Đăng nhập lại</Link>}
      {status === 'conflict' && (
        <>
          <button type="button" onClick={openNewest}>
            Mở bản mới nhất
          </button>
          <button type="button" onClick={overwrite}>
            Giữ bản đang mở
          </button>
        </>
      )}
    </div>
  )
}
