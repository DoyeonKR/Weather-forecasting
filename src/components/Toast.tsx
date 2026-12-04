// 화면 아래 잠깐 뜨는 한 줄 (되돌리기 버튼 포함 가능)
import type { ToastMsg } from '../lib/useToast'

export default function Toast({ toast }: { toast: ToastMsg }) {
  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={toast.undo}>
          되돌리기
        </button>
      )}
    </div>
  )
}
