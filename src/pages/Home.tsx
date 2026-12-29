import { useStore } from '../store'
import { MISSIONS, levelOf } from '../data/guide'
import { Character, CHAR_NAMES, CHAR_IDS, CHAR_KIND } from '../components/Character'
import type { CharId } from '../types'
import { Bar, Modal } from '../components/ui'
import { Arcade } from '../components/Arcade'
import { play } from '../lib/sound'
import { InstallApp } from '../components/InstallApp'
import { useState } from 'react'
import CampusMap from './Campus'

export default function Home() {
  const { s, set, xp, isOpen, go, toast } = useStore()
  const p = s.profile!
  const lv = levelOf(xp)
  const doneCount = Object.values(s.done).filter(Boolean).length
  type HomeView = 'city' | 'map' | 'cards'
  const [mode, setMode] = useState<HomeView>(() => { const v = localStorage.getItem('hsq.homeView2'); return v === 'cards' || v === 'map' ? v : 'city' })
  const [arcade, setArcade] = useState(false)
  // 캐릭터·이름 바꾸기: 진행 기록(XP·배지·미션)은 그대로 두고 프로필만 고친다
  const [edit, setEdit] = useState<null | { school: string; grade: string; name: string; char: CharId }>(null)
  const saveEdit = () => {
    if (!edit || !edit.name.trim()) return
    set((st) => ({ ...st, profile: { ...st.profile!, school: edit.school.trim(), grade: edit.grade, name: edit.name.trim(), char: edit.char } }))
    setEdit(null); play('ok'); toast('✏️ 캐릭터와 이름을 바꿨어요')
  }
  const pick = (v: HomeView) => { setMode(v); localStorage.setItem('hsq.homeView2', v); play('click') }
  const nextMission = MISSIONS.find((m) => !s.done[m.id] && isOpen(m.id))

  return (
    <main className="mx-auto max-w-6xl px-3 pb-12 pt-5">
      <section className="clay-dark grid gap-4 p-5 sm:grid-cols-[auto_1fr] sm:p-6">
        <div className="flex items-center gap-4">
          <div className="rounded-3xl bg-white/10 p-2"><Character id={p.char} size={110} level={lv.lv} className="anim-float" /></div>
          <div>
            <div className="text-sm text-navy-300">{[p.school, p.grade].filter(Boolean).join(' · ')}</div>
            <div className="text-2xl font-black">{p.name}</div>
            <div className="mt-1 inline-block rounded-full bg-mint-500 px-3 py-0.5 text-sm font-black text-navy-950">Lv.{lv.lv} {lv.name}</div>
            <div className="mt-1 text-xs text-navy-300">함께하는 캐릭터: {CHAR_NAMES[p.char]}</div>
            <button className="mt-1.5 rounded-full border-0 bg-white/15 px-3 py-1 text-xs font-bold text-white" onClick={() => { play('click'); setEdit({ school: p.school ?? '', grade: p.grade, name: p.name, char: p.char }) }}>✏️ 캐릭터·이름 바꾸기</button>
          </div>
        </div>
        <div className="grid content-center gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="flex justify-between text-sm font-bold"><span>전체 진행률</span><span>{Math.round((doneCount / 6) * 100)}%</span></div>
            <div className="mt-2"><Bar value={doneCount} max={6} dark /></div>
            <div className="mt-1 text-xs text-navy-300">미션 {doneCount} / 6 완료</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="flex justify-between text-sm font-bold"><span>획득 점수</span><span className="text-mint-300">{xp} XP</span></div>
            <div className="mt-2"><Bar value={xp - lv.base} max={(lv.next ?? xp) - lv.base || 1} color="var(--color-lav-300)" dark /></div>
            <div className="mt-1 text-xs text-navy-300">{lv.next ? `다음 레벨까지 ${lv.next - xp} XP` : '최고 레벨 달성!'}</div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="text-sm font-bold">획득 배지 {s.badges.length} / 6</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {MISSIONS.map((m) => <span key={m.id} title={m.badge} className={`flex h-9 w-9 items-center justify-center rounded-xl text-xl ${s.badges.includes(m.badge) ? 'bg-white anim-pop' : 'bg-white/10 opacity-40 grayscale'}`}>{m.badgeIcon}</span>)}
            </div>
          </div>
        </div>
      </section>

      {nextMission && (
        <button onClick={() => go(nextMission.id)} className="clay mt-4 flex w-full items-center gap-3 border-0 p-4 text-left">
          <span className="text-3xl">👉</span>
          <span className="flex-1"><b className="block text-lg">다음 도전: MISSION {nextMission.no} {nextMission.title}</b><span className="text-navy-500">{nextMission.goal}</span></span>
          <span className="btn btn-mint btn-sm">시작</span>
        </button>
      )}

      <div className="mb-3 mt-6 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-black">{mode === 'city' ? '3D 도시' : mode === 'map' ? '캠퍼스 맵' : '미션 카드'}</h2>
        <button className={`chip ${mode === 'city' ? 'on' : ''}`} aria-pressed={mode === 'city'} onClick={() => pick('city')}>🏙️ 3D 도시</button>
        <button className={`chip ${mode === 'map' ? 'on' : ''}`} aria-pressed={mode === 'map'} onClick={() => pick('map')}>🗺️ 2D 지도</button>
        <button className={`chip ${mode === 'cards' ? 'on' : ''}`} aria-pressed={mode === 'cards'} onClick={() => pick('cards')}>🃏 미션 카드</button>
        <button className="chip" onClick={() => { play('click'); setArcade(true) }}>🕹️ 오락실 {MISSIONS.filter((m) => s.done[m.id]).length * 6}/36</button>
      </div>
      {arcade && <Modal wide onClose={() => setArcade(false)}><Arcade /><button className="btn btn-navy mt-4 w-full" onClick={() => setArcade(false)}>닫기</button></Modal>}
      {mode !== 'cards' ? <CampusMap key={mode + p.char + p.name} three={mode === 'city'} onNo3D={() => pick('map')} /> : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MISSIONS.map((m) => {
          const open = isOpen(m.id), done = s.done[m.id]
          return (
            <button key={m.id} className={`clay group relative overflow-hidden border-0 p-5 text-left transition ${open ? 'hover:-translate-y-1' : 'opacity-60'}`}
              onClick={() => { if (open) { play('click'); go(m.id) } else { play('no'); toast('🔒 앞 미션을 먼저 완료해 주세요') } }} aria-label={`미션 ${m.no} ${m.title}${open ? '' : ' (잠김)'}`}>
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-25" style={{ background: m.color }} />
              <div className="flex items-start gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-4xl shadow-inner" style={{ background: `${m.color}33` }}>{open ? m.icon : '🔒'}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-black tracking-widest" style={{ color: m.color }}>MISSION {m.no}</div>
                  <div className="text-xl font-black">{m.title}</div>
                  <p className="mt-1 text-sm text-navy-500">{m.goal}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-bold text-navy-500">{m.badgeIcon} {m.badge}</span>
                <span className={`rounded-full px-3 py-1 text-sm font-black ${done ? 'bg-mint-500 text-navy-950' : open ? 'bg-navy-800 text-white' : 'bg-navy-100 text-navy-500'}`}>{done ? '완료 ✓' : open ? '도전!' : '잠김'}</span>
              </div>
            </button>
          )
        })}
      </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-2 text-sm text-navy-500">
        <span>💾 활동 내용은 자동으로 저장돼요. 새로고침해도 이어서 할 수 있어요.</span>
        <button className="border-0 bg-transparent font-bold text-navy-500 underline" onClick={() => go('admin')}>강사용 화면</button>
      </div>
      <div className="mt-5 text-center"><InstallApp /></div>
      {edit && (
        <Modal wide onClose={() => setEdit(null)}>
          <h3 className="text-center text-xl font-black">✏️ 캐릭터·이름 바꾸기</h3>
          <p className="mt-1 text-center text-sm text-navy-500">점수(XP), 배지, 미션 기록은 그대로 남아요.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="block"><span className="mb-1 block text-sm font-bold">학교명 <span className="font-normal text-navy-500">(선택)</span></span>
              <input className="field" value={edit.school} onChange={(e) => setEdit({ ...edit, school: e.target.value })} placeholder="예: ○○중학교" maxLength={20} /></label>
            <div><span className="mb-1 block text-sm font-bold">학년</span>
              <div className="flex gap-1.5">{['1학년', '2학년', '3학년'].map((g) => (
                <button key={g} type="button" className={`chip flex-1 justify-center ${edit.grade === g ? 'on' : ''}`} onClick={() => setEdit({ ...edit, grade: g })}>{g}</button>
              ))}</div></div>
            <label className="block"><span className="mb-1 block text-sm font-bold">이름 또는 닉네임</span>
              <input className="field" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} maxLength={12} /></label>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {CHAR_IDS.map((c) => (
              <button key={c} type="button" aria-pressed={edit.char === c} onClick={() => { setEdit({ ...edit, char: c }); play('click') }}
                className={`rounded-2xl border-4 bg-ivory p-1.5 ${edit.char === c ? 'border-mint-500 bg-mint-100' : 'border-transparent'}`}>
                <div className="flex justify-center"><Character id={c} size={64} /></div>
                <div className="mt-0.5 text-xs font-black leading-tight">{CHAR_NAMES[c]}</div>
                <div className="text-[11px] text-navy-500">{CHAR_KIND[c]}</div>
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={() => setEdit(null)}>취소</button>
            <button className="btn btn-mint flex-1" disabled={!edit.name.trim()} onClick={saveEdit}>저장</button>
          </div>
        </Modal>
      )}
    </main>
  )
}
