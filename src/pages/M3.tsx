import { startStep } from '../lib/start'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { Check, MissionShell, Modal, Notice } from '../components/ui'
import { SubjectDetail } from '../components/SubjectDetail'
import { MAJOR_COMBOS, SUBJECTS, type SubjectCard } from '../data/subjects'
import { areaColor } from '../data/curriculum'
import { topTypes } from '../data/career'
import { play } from '../lib/sound'

const shuffle = <T,>(arr: T[]): T[] => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const TYPE_BADGE: Record<string, string> = { 공통: '⬜ 공통', 일반선택: '🟩 일반선택', 진로선택: '🟦 진로선택', 융합선택: '🟪 융합선택', 전문공통: '🟧 전문 공통', 전공일반: '🟧 전공 일반', 전공실무: '🟧 전공 실무' }

function MatchGame({ onClear }: { onClear: () => void }) {
  const [seed, setSeed] = useState(0)
  const items = useMemo(() => shuffle(SUBJECTS.filter((x) => x.type !== '공통')).slice(0, 5), [seed])
  const right = useMemo(() => shuffle(items), [items])
  const [sel, setSel] = useState<string | null>(null)
  const [matched, setMatched] = useState<string[]>([])
  const [bad, setBad] = useState<string | null>(null)
  const pick = (name: string) => {
    if (!sel) return
    if (sel === name) {
      play('ok'); const n = [...matched, name]; setMatched(n); setSel(null)
      if (n.length === items.length) onClear()
    } else { play('no'); setBad(name); window.setTimeout(() => setBad(null), 400) }
  }
  return (
    <div>
      <p className="text-navy-500">왼쪽 과목을 누른 다음, 그 과목과 관련 깊은 진로를 오른쪽에서 골라 연결해요.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="space-y-2">{items.map((x) => (
          <button key={x.name} disabled={matched.includes(x.name)} onClick={() => { setSel(x.name); play('click') }}
            className={`w-full rounded-2xl border-4 p-3 text-left font-black transition ${matched.includes(x.name) ? 'border-mint-500 bg-mint-100' : sel === x.name ? 'border-lav-500 bg-lav-100' : 'border-navy-100 bg-white'}`}>{matched.includes(x.name) && '✓ '}{x.name}</button>
        ))}</div>
        <div className="space-y-2">{right.map((x) => (
          <button key={x.name} disabled={matched.includes(x.name)} onClick={() => pick(x.name)}
            className={`w-full rounded-2xl border-4 p-3 text-left text-sm font-bold transition ${matched.includes(x.name) ? 'border-mint-500 bg-mint-100' : 'border-navy-100 bg-white'} ${bad === x.name ? 'anim-shake border-rose-400' : ''}`}>{x.careers.split('·')[0].trim()}</button>
        ))}</div>
      </div>
      {matched.length === items.length && <div className="anim-pop mt-4 rounded-2xl bg-mint-100 p-4 text-center font-black">🎉 모두 연결했어요! <button className="btn btn-sm btn-navy ml-2" onClick={() => { setSeed(seed + 1); setMatched([]); setSel(null) }}>새 문제로 한 번 더</button></div>}
    </div>
  )
}

function NameGame({ onClear }: { onClear: () => void }) {
  const ROUNDS = 6
  const [seed, setSeed] = useState(0)
  const rounds = useMemo(() => shuffle(SUBJECTS.filter((x) => x.type !== '공통')).slice(0, ROUNDS).map((ans) => ({
    ans, opts: shuffle([ans, ...shuffle(SUBJECTS.filter((x) => x.name !== ans.name && x.type !== '공통')).slice(0, 3)]),
  })), [seed])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  if (i >= ROUNDS) return <div className="anim-pop rounded-2xl bg-mint-100 p-5 text-center"><div className="text-4xl">🎯</div><b className="text-xl">{ROUNDS}문제 중 {score}문제를 맞혔어요!</b><div className="mt-2"><button className="btn btn-sm btn-navy" onClick={() => { setSeed(seed + 1); setI(0); setScore(0); setPicked(null) }}>한 번 더 하기</button></div></div>
  const r = rounds[i]
  return (
    <div>
      <div className="text-sm font-bold text-navy-500">{i + 1} / {ROUNDS} · 설명을 읽고 과목 이름을 맞혀 보세요</div>
      <div className="mt-2 rounded-2xl bg-ivory p-4"><div className="text-sm font-bold" style={{ color: areaColor(r.ans.area).fg }}>힌트 · {r.ans.area} 교과 · {r.ans.type}</div><p className="mt-1 text-lg font-black">“{r.ans.learn}”을(를) 배우는 과목은?</p></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">{r.opts.map((o) => (
        <button key={o.name} disabled={!!picked} onClick={() => { setPicked(o.name); if (o.name === r.ans.name) { play('ok'); setScore(score + 1) } else play('no') }}
          className={`rounded-2xl border-4 p-3 text-lg font-black ${!picked ? 'border-navy-100 bg-white' : o.name === r.ans.name ? 'border-mint-500 bg-mint-100' : o.name === picked ? 'border-rose-400 bg-rose-50' : 'border-navy-100 bg-white opacity-50'}`}>{o.name}</button>
      ))}</div>
      {picked && <div className="anim-rise mt-3 flex items-center justify-between gap-2 rounded-2xl bg-lav-100 p-3"><span>{picked === r.ans.name ? '⭕ 정답!' : `❌ 정답은 「${r.ans.name}」`} — {r.ans.tip}</span>
        <button className="btn btn-sm btn-navy shrink-0" onClick={() => { setPicked(null); if (i + 1 === ROUNDS) onClear(); setI(i + 1) }}>{i + 1 === ROUNDS ? '결과' : '다음'}</button></div>}
    </div>
  )
}

function ComboGame({ onClear }: { onClear: () => void }) {
  const { s, set, toast } = useStore()
  const { comboMajor, comboPick } = s.m3
  const [shown, setShown] = useState(false)
  const upd = (patch: Partial<typeof s.m3>) => set((p) => ({ ...p, m3: { ...p.m3, ...patch } }))
  const ref = MAJOR_COMBOS.find((x) => x.major === comboMajor)
  const pool = SUBJECTS.filter((x) => x.type !== '공통')
  const overlap = ref ? comboPick.filter((x) => ref.rec.includes(x)) : []
  return (
    <div>
      <p className="text-navy-500">희망 학과를 고르고, 그 학과에 가려면 어떤 과목을 들으면 좋을지 4~6개를 골라 조합을 만들어요.</p>
      <div className="mt-3 flex flex-wrap gap-2">{MAJOR_COMBOS.map((x) => <button key={x.major} className={`chip ${comboMajor === x.major ? 'on' : ''}`} onClick={() => { upd({ comboMajor: x.major, comboPick: [] }); setShown(false) }}>{x.major}</button>)}</div>
      {ref && <>
        <div className="mt-4 text-sm font-black">과목 고르기 ({comboPick.length} / 6)</div>
        <div className="mt-2 flex flex-wrap gap-1.5">{pool.map((x) => {
          const on = comboPick.includes(x.name)
          return <button key={x.name} aria-pressed={on} onClick={() => { setShown(false); if (on) upd({ comboPick: comboPick.filter((n) => n !== x.name) }); else if (comboPick.length >= 6) toast('최대 6개까지 고를 수 있어요'); else { play('click'); upd({ comboPick: [...comboPick, x.name] }) } }}
            className="rounded-full border-2 px-3 py-1 text-sm font-bold" style={on ? { background: areaColor(x.area).dot, color: '#fff', borderColor: areaColor(x.area).dot } : { background: areaColor(x.area).bg, color: areaColor(x.area).fg, borderColor: 'transparent' }}>{x.name}</button>
        })}</div>
        <button className="btn btn-lav mt-4" disabled={comboPick.length < 4} onClick={() => { setShown(true); play('ok'); onClear() }}>조합 확인하기</button>
        {shown && <div className="anim-rise mt-3 rounded-2xl bg-mint-100 p-4">
          <b className="text-lg">「{comboMajor}」 나의 조합</b>
          <p className="mt-1">참고 예시와 겹치는 과목: <b>{overlap.length ? overlap.join(', ') : '없음'}</b></p>
          <p className="mt-1">참고 예시 과목: {ref.rec.join(', ')}</p>
          <p className="mt-2 text-sm text-navy-500">※ 참고 예시는 정답이 아니에요. 대학마다 권장하는 과목이 다르니, 실제로는 대학의 안내 자료와 선생님 상담으로 확인해요. 내가 고른 이유를 설명할 수 있다면 좋은 조합이에요.</p>
        </div>}
      </>}
    </div>
  )
}

export default function M3() {
  const { s, set, award, complete, toast } = useStore()
  const m = s.m3
  const [step, setStep] = useState(() => startStep('m3', 0))
  const [area, setArea] = useState('전체')
  const [open, setOpen] = useState<string | null>(null)
  const [detail, setDetail] = useState<SubjectCard | null>(null)
  const [game, setGame] = useState<'match' | 'name' | 'combo'>('match')
  const tops = topTypes(s.m2.result, 2)
  const areas = ['전체', ...Array.from(new Set(SUBJECTS.map((x) => x.area)))]
  const list = SUBJECTS.filter((x) => area === '전체' || x.area === area)
  const favNames = Object.keys(m.favs)
  const favWritten = favNames.filter((n) => m.favs[n].trim().length >= 2).length
  const gamesDone = Object.values(m.games).filter(Boolean).length
  const ready = m.flipped.length >= 8 && favWritten >= 3 && gamesDone >= 3

  const flip = (c: SubjectCard) => {
    play('flip'); setOpen(open === c.name ? null : c.name)
    if (!m.flipped.includes(c.name)) {
      set((p) => ({ ...p, m3: { ...p.m3, flipped: [...p.m3.flipped, c.name] } }))
      if (m.flipped.length + 1 === 8) award('m3:cards', 40)
    }
  }
  const toggleFav = (name: string) => set((p) => {
    const favs = { ...p.m3.favs }
    if (name in favs) delete favs[name]; else { favs[name] = ''; toast(`⭐ 「${name}」 즐겨찾기에 담았어요`) }
    return { ...p, m3: { ...p.m3, favs } }
  })
  const clear = (g: 'match' | 'name' | 'combo') => () => { set((p) => ({ ...p, m3: { ...p.m3, games: { ...p.m3.games, [g]: true } } })); award(`m3:game:${g}`, 25) }

  return (
    <MissionShell id="m3" steps={['과목 카드 도감', '즐겨찾기와 선택 이유', '미니 게임', '완료 확인']} step={step} onStep={setStep}>
      {step === 0 && <>
        <Notice>카드를 누르면 뒤집혀요. 마음에 드는 과목은 ⭐를 눌러 즐겨찾기에 담아요. {tops.length > 0 && <>✨ 표시는 나의 관심 유형과 관련된 과목이에요.</>} <b>(뒤집은 카드 {m.flipped.length}장 · 즐겨찾기 {favNames.length}개)</b></Notice>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{areas.map((x) => <button key={x} className={`chip shrink-0 ${area === x ? 'on' : ''}`} onClick={() => setArea(x)}>{x}</button>)}</div>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {list.map((c) => {
            const col = areaColor(c.area), fav = c.name in m.favs, rel = c.t.some((t) => tops.includes(t))
            return (
              <div key={c.name} className={`flip h-80 ${open === c.name ? 'on' : ''}`}>
                <div className="flip-inner">
                  <button onClick={() => flip(c)} className="flip-face flex flex-col items-center justify-center border-0 p-3 text-center shadow-lg" style={{ background: `linear-gradient(160deg, ${col.bg}, #fff)` }} aria-label={`${c.name} 카드 뒤집기`}>
                    <span className="absolute left-3 top-3 rounded-full px-2 py-0.5 text-xs font-black text-white" style={{ background: col.dot }}>{c.area}</span>
                    {rel && <span className="absolute right-3 top-3 text-xl" title="나의 관심 유형 관련">✨</span>}
                    <span className="flex h-20 w-20 items-center justify-center rounded-full text-3xl font-black text-white shadow-inner" style={{ background: col.dot }}>{c.name[0]}</span>
                    <span className="mt-3 text-xl font-black" style={{ color: col.fg }}>{c.name}</span>
                    <span className="mt-1 text-sm font-bold text-navy-500">{TYPE_BADGE[c.type]}</span>
                    {c.track && <span className="mt-1 rounded-full bg-navy-800 px-2 py-0.5 text-[11px] font-bold text-white">{c.track}</span>}
                    <span className="mt-2 text-xs text-navy-500">{fav ? '⭐ 즐겨찾기' : m.flipped.includes(c.name) ? '읽음 ✓' : '눌러서 뒤집기'}</span>
                  </button>
                  <div className="flip-face flip-back flex flex-col bg-white p-3 text-[0.82rem] leading-snug shadow-lg" style={{ border: `3px solid ${col.dot}` }}>
                    <div className="flex items-center justify-between"><b className="text-base" style={{ color: col.fg }}>{c.name}</b>
                      <button onClick={() => toggleFav(c.name)} className="border-0 bg-transparent text-2xl" aria-label="즐겨찾기">{fav ? '⭐' : '☆'}</button></div>
                    <div className="text-xs text-navy-500">{c.area} · {c.type}{c.track ? ` · ${c.track}` : ''}</div>
                    <div className="mt-1.5 flex-1 space-y-1.5 overflow-auto">
                      <p><b>📘 주요 학습 내용</b><br />{c.learn}</p>
                      <p><b>🎯 관련 진로·학과</b><br />{c.careers}</p>
                      <p><b>💡 선택할 때 고려할 점</b><br />{c.tip}</p>
                    </div>
                    <div className="mt-1 flex gap-1.5"><button className="btn btn-sm btn-navy flex-1" onClick={() => { play('click'); setDetail(c) }}>🔍 자세히</button><button className="btn btn-sm btn-ghost flex-1" onClick={() => flip(c)}>앞면</button></div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-sm text-navy-500">※ 2022 개정 교육과정의 고등학교 과목 중 일부를 소개한 카드예요. 카드 뒷면의 「자세히」를 누르면 학점, 성적 기록 방식, 수능 범위, 배우는 내용을 볼 수 있어요. 「과학고 등」「특성화고」처럼 표시된 과목은 주로 그 학교에서 여는 과목이에요. 관련 진로·학과는 이해를 돕기 위한 예시이고, 실제 개설 과목은 학교마다 달라요.</p>
        {detail && (
          <Modal wide onClose={() => setDetail(null)}>
            <div className="text-sm font-black" style={{ color: areaColor(detail.area).fg }}>{detail.area} 교과</div>
            <h3 className="mb-3 text-2xl font-black">{detail.name}</h3>
            <SubjectDetail name={detail.name} area={detail.area} type={detail.type} />
            <div className="mt-4 flex gap-2">
              <button className="btn btn-mint flex-1" onClick={() => toggleFav(detail.name)}>{detail.name in m.favs ? '⭐ 즐겨찾기에서 빼기' : '☆ 즐겨찾기에 담기'}</button>
              <button className="btn btn-navy flex-1" onClick={() => setDetail(null)}>닫기</button>
            </div>
          </Modal>
        )}
      </>}

      {step === 1 && (
        <div className="clay p-5">
          <h3 className="text-xl font-black">⭐ 나의 관심 과목 ({favNames.length}개)</h3>
          <p className="text-navy-500">관심 과목 3개 이상에 "왜 관심이 생겼는지" 적어 보세요.</p>
          {favNames.length === 0 && <div className="mt-4 rounded-2xl bg-ivory p-6 text-center">아직 담은 과목이 없어요. <button className="btn btn-sm btn-mint ml-2" onClick={() => setStep(0)}>카드 보러 가기</button></div>}
          <div className="mt-3 grid gap-3 md:grid-cols-2">{favNames.map((n) => {
            const c = SUBJECTS.find((x) => x.name === n)!
            return <div key={n} className="rounded-2xl p-3" style={{ background: areaColor(c.area).bg }}>
              <div className="flex items-center justify-between"><b style={{ color: areaColor(c.area).fg }}>{n} <span className="text-xs font-bold">· {c.type}</span></b><button className="border-0 bg-transparent text-sm underline" onClick={() => toggleFav(n)}>빼기</button></div>
              <textarea className="field mt-2" rows={2} maxLength={80} placeholder="이 과목에 관심이 생긴 이유는?" value={m.favs[n]}
                onChange={(e) => { const v = e.target.value; set((p) => ({ ...p, m3: { ...p.m3, favs: { ...p.m3.favs, [n]: v } } })) }}
                onBlur={() => { if (favWritten >= 3) award('m3:favs', 40) }} />
            </div>
          })}</div>
        </div>
      )}

      {step === 2 && (
        <div className="clay p-5">
          <div className="flex flex-wrap gap-2">
            {([['match', '🔗 과목과 진로 연결하기'], ['name', '❓ 과목 이름 맞히기'], ['combo', '🧪 학과별 과목 조합 만들기']] as const).map(([g, label]) => (
              <button key={g} className={`chip ${game === g ? 'on' : ''}`} onClick={() => setGame(g)}>{label} {m.games[g] && '✓'}</button>
            ))}
          </div>
          <div className="mt-4">
            {game === 'match' && <MatchGame onClear={clear('match')} />}
            {game === 'name' && <NameGame onClear={clear('name')} />}
            {game === 'combo' && <ComboGame onClear={clear('combo')} />}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="clay p-6">
          <h3 className="text-2xl font-black">완료 확인</h3>
          <ul className="mt-4 space-y-2 text-lg">
            <Check ok={m.flipped.length >= 8}>과목 카드 8장 이상 뒤집어 보기 ({m.flipped.length}장)</Check>
            <Check ok={favWritten >= 3}>관심 과목 3개 이상에 선택 이유 쓰기 ({favWritten}개)</Check>
            <Check ok={gamesDone >= 3}>미니 게임 3종 해 보기 ({gamesDone} / 3)</Check>
          </ul>
          <button className="btn btn-mint mt-5 w-full py-3 text-lg" disabled={!ready || s.done.m3} onClick={() => { award('m3:favs', 40); complete('m3') }}>{s.done.m3 ? '미션 완료 ✓' : ready ? '🗺️ 미션 완료하고 배지 받기' : '위 활동을 모두 마치면 완료할 수 있어요'}</button>
        </div>
      )}
    </MissionShell>
  )
}
