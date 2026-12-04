// 공유·복사·삭제 되돌리기 결과를 잠깐 보여주는 한 줄. 되돌리기가 있으면 조금 더 오래 둔다
import { useEffect, useState } from 'react'

export interface ToastMsg {
  text: string
  undo?: () => void
}

export function useToast() {
  const [toast, setToast] = useState<ToastMsg | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 3800)
    return () => window.clearTimeout(t)
  }, [toast])
  return [toast, setToast] as const
}
