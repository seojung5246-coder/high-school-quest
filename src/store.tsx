import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AdminConfig, MissionId, StudentState, View } from './types'
import { buildExampleCurriculum } from './data/curriculum'
import { EXAMPLE_VERSION, buildPreset, type SchoolTypeKey } from './data/presets'
import { DEFAULT_MC, DEFAULT_OX } from './data/quiz'
import { MISSIONS, MISSION_IDS, levelOf } from './data/guide'
import { play, setSoundEnabled, soundEnabled } from './lib/sound'

const SKEY = 'hsq.student.v1'
const AKEY = 'hsq.admin.v1'

export const defaultStudent = (): StudentState => ({
  profile: null,
  awarded: {},
  badges: [],
  done: { m1: false, m2: false, m3: false, m4: false, m5: false, m6: false },
  m1: { seen: [], oxDone: false, mcDone: false, oxScore: 0, mcScore: 0, comboMax: 0 },
  m2: { answers: Array(20).fill(0), activities: [], subjects: [], values: [], jobs: [], jobText: '', result: null },
  m3: { flipped: [], favs: {}, games: { match: false, name: false, combo: false }, comboMajor: '', comboPick: [] },
  m4: { job: '', major: '', picks: [], reasons: {}, confirmed: false, schoolType: '' },
  m5: { tables: {} },
  m6: { strengths: ['', '', ''], goals: ['', '', ''], plan: '', cheer: '', grade: 2 },
  campus: { talked: [], seen: [], coins: [], wish: '', free: '' },
})

export const defaultAdmin = (): AdminConfig => ({
  pin: '0000',
  locks: { m1: 'auto', m2: 'auto', m3: 'auto', m4: 'auto', m5: 'auto', m6: 'auto' },
  timer: { enabled: true, ox: 20, mc: 30 },
  ox: DEFAULT_OX,
  mc: DEFAULT_MC,
  curriculum: buildExampleCurriculum(),
  allowTypeChoice: true,
  timetable: { periods: 7, maxFree: 6, maxSamePerDay: 2 },
})

function load<T extends object>(key: string, def: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return def
    const v = JSON.parse(raw)
    const out: any = { ...def }
    for (const k of Object.keys(def)) {
      const d = (def as any)[k]
      if (v[k] === undefined) continue
      out[k] = d && typeof d === 'object' && !Array.isArray(d) && v[k] && typeof v[k] === 'object' ? { ...d, ...v[k] } : v[k]
    }
    return out
  } catch {
    return def
  }
}

/** 저장된 예시 교육과정이 예전 판이면 같은 학교 유형의 새 예시로 바꾼다 (직접 넣은 실제 편제표는 그대로 둔다) */
function loadAdmin(): AdminConfig {
  const a = load(AKEY, defaultAdmin())
  const c = a.curriculum
  if (c.isExample && c.version !== EXAMPLE_VERSION) a.curriculum = buildPreset((c.schoolType ?? 'general') as SchoolTypeKey)
  return a
}

export interface Celebration { title: string; sub?: string; icon?: string }

interface Store {
  s: StudentState
  set: (fn: (s: StudentState) => StudentState) => void
  /** 학생 화면에서 쓰는 설정 (학생이 고른 학교 유형의 교육과정이 들어 있다) */
  a: AdminConfig
  /** 강사가 저장한 설정 원본 */
  rawA: AdminConfig
  setA: (fn: (a: AdminConfig) => AdminConfig) => void
  xp: number
  award: (key: string, xp: number) => void
  complete: (id: MissionId) => void
  celebrate: (c: Celebration) => void
  celebration: Celebration | null
  closeCelebration: () => void
  toast: (msg: string) => void
  toastMsg: string
  sound: boolean
  toggleSound: () => void
  view: View
  go: (v: View) => void
  resetStudent: () => void
  isOpen: (id: MissionId) => boolean
}

const Ctx = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(Ctx)

const viewFromHash = (): View => {
  const h = location.hash.replace('#', '')
  return (['home', 'admin', ...MISSION_IDS] as string[]).includes(h) ? (h as View) : 'home'
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<StudentState>(() => load(SKEY, defaultStudent()))
  const [a, setAState] = useState<AdminConfig>(loadAdmin)
  const [celebration, setCelebration] = useState<Celebration | null>(null)
  const [toastMsg, setToastMsg] = useState('')
  const [sound, setSound] = useState(soundEnabled())
  const [view, setView] = useState<View>(viewFromHash)
  const tRef = useRef<number>()

  useEffect(() => { localStorage.setItem(SKEY, JSON.stringify(s)) }, [s])
  useEffect(() => { localStorage.setItem(AKEY, JSON.stringify(a)) }, [a])
  useEffect(() => {
    const f = () => setView(viewFromHash())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])

  const set = useCallback((fn: (s: StudentState) => StudentState) => setS(fn), [])
  const setA = useCallback((fn: (a: AdminConfig) => AdminConfig) => setAState(fn), [])
  const xp = useMemo(() => Object.values(s.awarded).reduce((x, y) => x + y, 0), [s.awarded])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(tRef.current)
    tRef.current = window.setTimeout(() => setToastMsg(''), 2600)
  }, [])

  const celebrate = useCallback((c: Celebration) => { setCelebration(c); play('badge') }, [])

  const award = useCallback((key: string, amount: number) => {
    setS((p) => {
      if (p.awarded[key] !== undefined) return p
      const before = Object.values(p.awarded).reduce((x, y) => x + y, 0)
      if (levelOf(before).lv < levelOf(before + amount).lv) {
        const l = levelOf(before + amount)
        window.setTimeout(() => setCelebration((c) => c ?? { title: `레벨 ${l.lv} 달성!`, sub: `${l.name}(으)로 성장했어요`, icon: '⬆️' }), 50)
        play('level')
      }
      return { ...p, awarded: { ...p.awarded, [key]: amount } }
    })
  }, [])

  const complete = useCallback((id: MissionId) => {
    const m = MISSIONS.find((x) => x.id === id)!
    setS((p) => {
      if (p.done[id]) return p
      return {
        ...p, done: { ...p.done, [id]: true },
        badges: p.badges.includes(m.badge) ? p.badges : [...p.badges, m.badge],
        awarded: { ...p.awarded, [`done:${id}`]: 100 },
      }
    })
    setCelebration({ title: `MISSION ${m.no} 완료!`, sub: `「${m.badge}」 배지를 획득했어요 · 🕹️ 오락실에 새 게임이 열렸어요!`, icon: m.badgeIcon })
    play('badge')
  }, [])

  const isOpen = useCallback((id: MissionId) => {
    const lock = a.locks[id]
    if (lock === 'open') return true
    if (lock === 'locked') return false
    const i = MISSION_IDS.indexOf(id)
    return i === 0 || s.done[MISSION_IDS[i - 1]]
  }, [a.locks, s.done])

  const go = useCallback((v: View) => { location.hash = v; setView(v); window.scrollTo(0, 0) }, [])
  const toggleSound = useCallback(() => setSound((v) => { setSoundEnabled(!v); return !v }), [])
  const resetStudent = useCallback(() => { setS(defaultStudent()); go('home') }, [go])

  // 학생이 다른 학교 유형을 골랐으면 그 유형의 예시 교육과정으로 바꿔서 보여 준다
  const picked = s.m4.schoolType
  const eff = useMemo<AdminConfig>(() => {
    const base = a.curriculum
    if (!picked || a.allowTypeChoice === false || picked === (base.schoolType ?? 'general')) return a
    return { ...a, curriculum: buildPreset(picked as SchoolTypeKey) }
  }, [a, picked])

  const value: Store = {
    s, set, a: eff, rawA: a, setA, xp, award, complete, celebrate, celebration, closeCelebration: () => setCelebration(null),
    toast, toastMsg, sound, toggleSound, view, go, resetStudent, isOpen,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
