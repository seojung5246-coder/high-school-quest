import { useCallback, useRef, useState } from 'react'

/**
 * 마우스·터치 공용 끌어다 놓기.
 * - 카드를 끌어서 [data-drop] 영역에 놓으면 onDrop(payload, zoneId)
 * - 끌지 않고 누르기만 하면 "선택" 상태가 되고, 영역을 누르면 그곳에 놓임 (터치 기기 보조 방식)
 */
export function useDragDrop(onDrop: (payload: string, zone: string) => void) {
  const [selected, setSelected] = useState<string | null>(null)
  const dragged = useRef(false)
  const cb = useRef(onDrop)
  cb.current = onDrop

  const bind = useCallback((payload: string, opts?: { onTap?: () => void }) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      if ((e.target as HTMLElement).closest('[data-nodrag]')) return
      const el = e.currentTarget
      const sx = e.clientX, sy = e.clientY
      let ghost: HTMLElement | null = null
      let hot: Element | null = null
      const rect = el.getBoundingClientRect()
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy
        if (!ghost) {
          if (Math.hypot(dx, dy) < 8) return
          ghost = el.cloneNode(true) as HTMLElement
          Object.assign(ghost.style, {
            position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`,
            pointerEvents: 'none', zIndex: '9999', opacity: '0.9', transform: 'rotate(-3deg) scale(1.05)',
            boxShadow: '0 14px 30px rgba(20,27,61,.35)', margin: '0',
          })
          document.body.appendChild(ghost)
          el.style.opacity = '0.35'
          dragged.current = true
        }
        ghost.style.left = `${rect.left + dx}px`
        ghost.style.top = `${rect.top + dy}px`
        const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]') ?? null
        if (z !== hot) { hot?.classList.remove('drop-hot'); z?.classList.add('drop-hot'); hot = z }
      }
      const up = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', up)
        hot?.classList.remove('drop-hot')
        if (ghost) {
          ghost.remove()
          el.style.opacity = ''
          const z = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]') as HTMLElement | null
          if (z?.dataset.drop && ev.type === 'pointerup') cb.current(payload, z.dataset.drop)
          setSelected(null)
          window.setTimeout(() => { dragged.current = false }, 0)
        }
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    },
    onClick: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest('[data-nodrag]')) return
      e.stopPropagation()
      if (dragged.current) return
      if (opts?.onTap) opts.onTap()
      else setSelected((s) => (s === payload ? null : payload))
    },
    style: { touchAction: 'none' as const, userSelect: 'none' as const, cursor: 'grab' },
  }), [])

  const zone = useCallback((id: string, onEmptyTap?: () => void) => ({
    'data-drop': id,
    onClick: () => {
      if (dragged.current) return
      if (selected) { cb.current(selected, id); return }
      onEmptyTap?.()
    },
  }), [selected])

  return { bind, zone, selected, setSelected }
}
