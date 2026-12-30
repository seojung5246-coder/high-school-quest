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
  const [info, setInfo] = useState(false)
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
      {/* 한 줄 요약: 자세한 점수·배지·설정은 내 정보 창에 모아 둔다 */}
      <section className="clay-dark flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4">
        <button className="flex min-w-0 items-center gap-2.5 border-0 bg-transparent p-0 text-left text-white" onClick={() => { play('click'); setInfo(true) }} aria-label="내 정보 열기">
          <span className="shrink-0 rounded-2xl bg-white/10 p-1"><Character id={p.char} size={48} level={lv.lv} /></span>
          <span className="min-w-0">
            <b className="block truncate text-lg leading-tight">{p.name}</b>
            <span className="text-xs font-bold text-mint-300">Lv.{lv.lv} {lv.name} · 내 정보 ›</span>
          </span>
        </button>
        <div className="min-w-[9rem] flex-1">
          <div className="flex justify-between text-xs font-bold"><span>미션 {doneCount} / 6</span><span className="text-mint-300">{xp} XP</span></div>
          <div className="mt-1"><Bar value={doneCount} max={6} dark /></div>
        </div>
        {nextMission && <button className="btn btn-mint btn-sm" onClick={() => go(nextMission.id)}>👉 미션 {nextMission.no} 시작</button>}
      </section>

      <div className="mb-2 mt-3 flex flex-wrap items-center gap-1.5 max-sm:[&_.chip]:px-3">
        <button className={`chip ${mode === 'city' ? 'on' : ''}`} aria-pressed={mode === 'city'} onClick={() => pick('city')}><span className="hidden sm:inline">🏙️ </span>3D 도시</button>
        <button className={`chip ${mode === 'map' ? 'on' : ''}`} aria-pressed={mode === 'map'} onClick={() => pick('map')}><span className="hidden sm:inline">🗺️ </span>2D 지도</button>
        <button className={`chip ${mode === 'cards' ? 'on' : ''}`} aria-pressed={mode === 'cards'} onClick={() => pick('cards')}><span className="hidden sm:inline">🃏 미션 </span>카드</button>
        <button className="chip ml-auto" onClick={() => { play('click'); setArcade(true) }}>🕹️<span className="hidden sm:inline"> 오락실</span> {MISSIONS.filter((m) => s.done[m.id]).length * 6}/36</button>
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

      {info && (
        <Modal onClose={() => setInfo(false)}>
          <div className="flex items-center gap-3">
            <Character id={p.char} size={96} level={lv.lv} />
            <div className="min-w-0">
              <div className="text-sm text-navy-500">{[p.school, p.grade].filter(Boolean).join(' · ')}</div>
              <div className="truncate text-2xl font-black">{p.name}</div>
              <div className="mt-1 inline-block rounded-full bg-mint-500 px-3 py-0.5 text-sm font-black text-navy-950">Lv.{lv.lv} {lv.name}</div>
              <div className="mt-1 text-xs text-navy-500">함께하는 캐릭터: {CHAR_NAMES[p.char]}</div>
            </div>
          </div>
          <div className="mt-4 grid gap-3">
            <div>
              <div className="flex justify-between text-sm font-bold"><span>전체 진행률</span><span>미션 {doneCount} / 6</span></div>
              <div className="mt-1"><Bar value={doneCount} max={6} /></div>
            </div>
            <div>
              <div className="flex justify-between text-sm font-bold"><span>획득 점수 {xp} XP</span><span className="font-normal text-navy-500">{lv.next ? `다음 레벨까지 ${lv.next - xp} XP` : '최고 레벨 달성!'}</span></div>
              <div className="mt-1"><Bar value={xp - lv.base} max={(lv.next ?? xp) - lv.base || 1} color="var(--color-lav-300)" /></div>
            </div>
            <div>
              <div className="text-sm font-bold">획득 배지 {s.badges.length} / 6</div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {MISSIONS.map((m) => <span key={m.id} title={m.badge} className={`flex h-10 w-10 items-center justify-center rounded-xl bg-navy-100 text-xl ${s.badges.includes(m.badge) ? '' : 'opacity-40 grayscale'}`}>{m.badgeIcon}</span>)}
              </div>
            </div>
          </div>
          <button className="btn btn-ghost mt-4 w-full" onClick={() => { play('click'); setInfo(false); setEdit({ school: p.school ?? '', grade: p.grade, name: p.name, char: p.char }) }}>✏️ 캐릭터·이름 바꾸기</button>
          <div className="mt-2 text-center"><InstallApp /></div>
          <p className="mt-3 text-center text-xs text-navy-500">💾 활동 내용은 이 기기에 자동으로 저장돼요.</p>
          <button className="btn btn-navy mt-3 w-full" onClick={() => setInfo(false)}>닫기</button>
          <div className="mt-2 text-center"><button className="border-0 bg-transparent text-xs font-bold text-navy-500 underline" onClick={() => go('admin')}>강사용 화면</button></div>
        </Modal>
      )}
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
