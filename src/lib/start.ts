import { useEffect } from 'react'

/**
 * 3D 건물 안에서 고른 활동으로 미션 화면을 바로 열기 위한 쪽지.
 * 고른 직후 몇 초 동안만 유효하므로, 나중에 미션을 다시 열 때는 영향을 주지 않는다.
 */
const KEY = 'hsq.start'
interface Start { id: string; step?: number; find?: string; at: number }

export function setStart(id: string, v: { step?: number; find?: string }) {
  sessionStorage.setItem(KEY, JSON.stringify({ id, ...v, at: Date.now() }))
}

function read(id: string): Start | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? '') as Start
    return v.id === id && Date.now() - v.at < 4000 ? v : null
  } catch { return null }
}

/** 3D 건물 안에서 활동을 골라 미션 화면으로 왔는지 (그렇다면 「건물 안으로 돌아가기」 버튼을 보여 준다) */
const ROOM = 'hsq.room', BACK = 'hsq.room.back'
export const setFromRoom = (id: string | null) => { if (id) sessionStorage.setItem(ROOM, id); else sessionStorage.removeItem(ROOM) }
export const cameFromRoom = (id: string) => sessionStorage.getItem(ROOM) === id
/** 돌아가기를 누른 직후 몇 초 동안만 유효한 쪽지: 3D 도시가 열릴 때 그 건물 안에서 시작한다 */
export const askBackToRoom = (id: string) => sessionStorage.setItem(BACK, JSON.stringify({ id, at: Date.now() }))
export function backRoom(): string | null {
  try { const v = JSON.parse(sessionStorage.getItem(BACK) ?? ''); return Date.now() - v.at < 4000 ? v.id : null } catch { return null }
}

/** 단계가 나뉜 미션: 처음 보여 줄 단계 번호 */
export const startStep = (id: string, fallback: number) => read(id)?.step ?? fallback

/** 한 화면짜리 미션: 고른 항목의 제목이 있는 곳으로 화면을 내린다 */
export function useStartScroll(id: string) {
  useEffect(() => {
    const find = read(id)?.find
    if (!find) return
    const t = setTimeout(() => {
      const h = [...document.querySelectorAll('h2, h3')].find((e) => e.textContent?.includes(find))
      if (h) { h.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90) }
    }, 200)
    return () => clearTimeout(t)
  }, [id])
}
