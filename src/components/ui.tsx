import { play } from '../lib/sound'
import { askBackToRoom, cameFromRoom } from '../lib/start'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useStore } from '../store'
import { MISSIONS, levelOf } from '../data/guide'
import { Character } from './Character'
import type { MissionId } from '../types'

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-3" onClick={onClose}>
      <div className={`clay anim-pop max-h-[92dvh] w-full overflow-auto p-5 sm:p-7 ${wide ? 'max-w-3xl' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  )
}

const COLORS = ['#3ecfae', '#9b8af0', '#f6c445', '#f2788a', '#5b8def', '#ffffff']
export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: Math.random() * 100, dx: (Math.random() - 0.5) * 240, dur: 1.8 + Math.random() * 1.8, delay: Math.random() * 0.5, c: COLORS[i % COLORS.length],
  })), [])
  return <>{pieces.map((p, i) => (
    <span key={i} className="confetti-piece" style={{ left: `${p.left}%`, background: p.c, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, ['--dx' as any]: `${p.dx}px` }} />
  ))}</>
}

export function CelebrationLayer() {
  const { celebration, closeCelebration, s, xp } = useStore()
  if (!celebration) return null
  return (
    <>
      <Confetti />
      <Modal onClose={closeCelebration}>
        <div className="text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-mint-300 to-lav-300 text-5xl anim-glow">{celebration.icon ?? '🎉'}</div>
          <h2 className="mt-4 text-2xl font-black text-navy-800">{celebration.title}</h2>
          {celebration.sub && <p className="mt-1 text-lg font-bold text-navy-500">{celebration.sub}</p>}
          {s.profile && <div className="mt-2 flex justify-center"><Character id={s.profile.char} size={96} level={levelOf(xp).lv} className="anim-float" /></div>}
          <button className="btn btn-mint mt-4 w-full" onClick={closeCelebration}>좋아요!</button>
        </div>
      </Modal>
    </>
  )
}

export function Toast() {
  const { toastMsg } = useStore()
  if (!toastMsg) return null
  return <div className="anim-rise fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-2xl bg-navy-900 px-5 py-3 text-center font-bold text-white shadow-xl" role="status">{toastMsg}</div>
}

export function Bar({ value, max, color = 'var(--color-mint-500)', h = 12, dark = false }: { value: number; max: number; color?: string; h?: number; dark?: boolean }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div className={`w-full overflow-hidden rounded-full ${dark ? 'bg-white/20' : 'bg-navy-100'}`} style={{ height: h }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

/** 상단 고정 바: 진행률 · 점수 · 배지 · 효과음 */
export function TopBar() {
  const { s, xp, sound, toggleSound, go, view } = useStore()
  const lv = levelOf(xp)
  const doneCount = Object.values(s.done).filter(Boolean).length
  return (
    <header className="sticky top-0 z-40 bg-navy-900/95 text-white backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2">
        <button className="flex shrink-0 items-center gap-2 border-0 bg-transparent p-0 text-left text-white" onClick={() => go('home')} aria-label="홈으로">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-500 text-xl">🎒</span>
          <span className="hidden leading-tight sm:block"><b className="block text-sm tracking-wide">HIGH SCHOOL QUEST</b><span className="text-xs text-navy-300">나의 고등학교, 내가 설계한다!</span></span>
        </button>
        {s.profile && (
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 text-sm sm:gap-3">
            <div className="hidden w-32 md:block"><div className="mb-0.5 flex justify-between text-xs text-navy-300"><span>진행률</span><span>{doneCount}/6</span></div><Bar value={doneCount} max={6} h={8} dark /></div>
            <div className="whitespace-nowrap rounded-xl bg-white/10 px-2.5 py-1 font-bold">Lv.{lv.lv} <span className="text-mint-300">{xp} XP</span></div>
            <div className="whitespace-nowrap rounded-xl bg-white/10 px-2.5 py-1 font-bold sm:hidden">🏅 {s.badges.length}/6</div>
            <div className="hidden gap-0.5 sm:flex" aria-label={`획득 배지 ${s.badges.length}개`}>
              {MISSIONS.map((m) => <span key={m.id} title={m.badge} className={`text-lg ${s.badges.includes(m.badge) ? '' : 'opacity-25 grayscale'}`}>{m.badgeIcon}</span>)}
            </div>
          </div>
        )}
        <button className={`${s.profile ? '' : 'ml-auto'} rounded-xl border-0 bg-white/10 px-2.5 py-1.5 text-lg text-white`} onClick={toggleSound} aria-label={sound ? '효과음 끄기' : '효과음 켜기'} title={sound ? '효과음 켜짐' : '효과음 꺼짐'}>{sound ? '🔊' : '🔇'}</button>
        {view !== 'home' && <button className="btn btn-sm btn-mint" onClick={() => go('home')}>홈</button>}
      </div>
    </header>
  )
}

/** 미션 화면 공통 틀 */
export function MissionShell({ id, children, steps, step, onStep }: { id: MissionId; children: ReactNode; steps?: string[]; step?: number; onStep?: (i: number) => void }) {
  const m = MISSIONS.find((x) => x.id === id)!
  const { s, go } = useStore()
  return (
    <main className="mx-auto max-w-6xl px-3 pb-16 pt-5">
      {cameFromRoom(id) && <button className="btn btn-sm btn-ghost mb-3" onClick={() => { play('click'); askBackToRoom(id); go('home') }}>🚪 {m.title} 건물 안으로 돌아가기</button>}
      <div className="clay-dark mb-4 flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl" style={{ background: m.color }}>{m.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold tracking-widest text-mint-300">MISSION {m.no}</div>
          <h1 className="text-2xl font-black sm:text-3xl">{m.title}</h1>
          <p className="text-sm text-navy-100 sm:text-base">목표: {m.goal}</p>
        </div>
        <div className={`rounded-2xl px-3 py-2 text-center text-sm font-bold ${s.done[id] ? 'bg-mint-500 text-navy-950' : 'bg-white/10'}`}>
          <div className="text-2xl">{m.badgeIcon}</div>{s.done[id] ? '완료!' : m.badge}
        </div>
      </div>
      {steps && (
        <nav className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {steps.map((t, i) => (
            <button key={t} onClick={() => onStep?.(i)} className={`chip shrink-0 ${step === i ? 'on' : ''}`}>{i + 1}. {t}</button>
          ))}
        </nav>
      )}
      {children}
    </main>
  )
}

export function Notice({ children, tone = 'lav' }: { children: ReactNode; tone?: 'lav' | 'mint' | 'warn' }) {
  const c = tone === 'mint' ? 'bg-mint-100 border-mint-300' : tone === 'warn' ? 'bg-amber-50 border-amber-300' : 'bg-lav-100 border-lav-300'
  return <div className={`rounded-2xl border-2 px-4 py-3 text-[0.95rem] leading-relaxed ${c}`}>{children}</div>
}

export function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <li className={`flex items-start gap-2 ${ok ? 'text-navy-800' : 'text-navy-500'}`}><span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ${ok ? 'bg-mint-600' : 'bg-navy-300'}`}>{ok ? '✓' : ''}</span><span>{children}</span></li>
}
