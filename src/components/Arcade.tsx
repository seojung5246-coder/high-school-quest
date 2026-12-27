import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { Type3D } from './Play3D'
import { useStore } from '../store'
import { MISSIONS } from '../data/guide'
import { play } from '../lib/sound'
import type { MissionId } from '../types'

/**
 * 오락실: 미션(차시)을 하나 끝낼 때마다 하나씩 열리는 놀이용 미니 게임.
 * 공부 내용과 상관없는 쉬는 시간용 게임이라 XP·배지를 주지 않고, 최고 기록은 이 기기에만 남는다.
 */
const GAMES: { id: string; mission: MissionId; icon: string; name: string; how: string; unit: string; lower?: boolean }[] = [
  { id: 'star', mission: 'm1', icon: '⭐', name: '별 잡기', how: '25초 동안 튀어나오는 별을 눌러요. 폭탄은 누르면 안 돼요!', unit: '점' },
  { id: 'pair', mission: 'm2', icon: '🃏', name: '짝 맞추기', how: '카드를 두 장씩 뒤집어 같은 그림을 찾아요.', unit: '번 만에', lower: true },
  { id: 'react', mission: 'm3', icon: '⚡', name: '번개 반응', how: '화면이 초록색으로 바뀌면 최대한 빨리 눌러요. 5번 해서 평균을 내요.', unit: 'ms', lower: true },
  { id: 'count', mission: 'm4', icon: '🔢', name: '숫자 빨리 누르기', how: '1부터 16까지 순서대로 빨리 눌러요.', unit: '초', lower: true },
  { id: 'dodge', mission: 'm5', icon: '☄️', name: '별똥별 피하기', how: '좌우로 움직여 떨어지는 별똥별을 피해요. 30초를 버티면 성공!', unit: '초' },
  { id: 'echo', mission: 'm6', icon: '🎹', name: '불빛 따라 하기', how: '불이 켜지는 순서를 기억했다가 똑같이 눌러요. 한 번에 하나씩 길어져요.', unit: '단계' },
]

const Play3D = lazy(() => import('./Play3D'))

/** 3D 게임 30종: 서로 유형이 다른 게임을 미션(차시)마다 5개씩 새로 연다 */
type G3 = [Type3D, string, string, string, string, boolean?]
const LIST: Record<MissionId, G3[]> = {
  m1: [
    ['coin', '🪙', '코인 줍기', '40초 동안 코인을 모아요. 굴러다니는 공과 따라오는 검은 공에 맞으면 코인을 잃어요.', '개'],
    ['obby', '☁️', '구름 점프 코스', '발판에서 발판으로 점프해 깃발까지 가요. 움직이는 발판, 깜빡이는 발판이 있어요.', '초', true],
    ['spin', '🌀', '빙글빙글 막대', '돌아오는 막대를 점프로 넘어요. 바닥은 점점 줄어들고 막대는 2개가 돼요.', '초'],
    ['soccer', '⚽', '골 넣기', '공에 달려가 부딪혀서 차요. 움직이는 골키퍼와 수비수를 피해 60초 동안 골을 넣어요.', '골'],
    ['paint', '🖌', '땅 칠하기', '내가 밟은 칸이 내 색이 돼요. 상대 3명이 덮어 칠하러 와요. 40초 뒤 내 칸 수가 점수!', '칸'],
  ],
  m2: [
    ['tag', '🏃', '술래 피하기', '점점 빨라지는 술래 4명에게 잡히지 않고 45초를 버텨요.', '초'],
    ['tiles', '🧊', '사라지는 바닥', '밟은 바닥은 곧 떨어지고, 안 밟은 바닥도 하나씩 떨어져요. 오래 버텨요.', '초'],
    ['maze', '🧭', '미로 탈출', '할 때마다 바뀌는 미로에서 깃발이 있는 출구를 찾아요.', '초', true],
    ['mole', '🔨', '두더지 밟기', '올라온 두더지를 점프해서 위에서 밟아요. 빨간 두더지는 밟으면 안 돼요.', '마리'],
    ['snow', '🎯', '눈덩이 과녁', '좌우로 움직이며 눈덩이를 던져 움직이는 초록 과녁을 맞혀요. 빨간 과녁은 감점!', '점'],
  ],
  m3: [
    ['balloon', '🎈', '풍선 터뜨리기', '떠다니는 풍선 아래에서 점프해 머리로 터뜨려요. 굴러오는 공은 피해요.', '개'],
    ['redlight', '🚦', '초록불 빨간불', '초록불에만 달려요. 빨간불에 움직이면 처음으로 돌아가요.', '초', true],
    ['sumo', '💥', '밀어내기', '달려가 부딪혀서 상대를 원 밖으로 밀어내요. 나도 밀리니까 가장자리는 조심!', '명'],
    ['lights', '💡', '불 켜기 퍼즐', '점프해서 칸을 누르면 그 칸과 옆 칸의 불이 바뀌어요. 16칸을 모두 켜요.', '초', true],
    ['runner', '🛹', '끝없는 달리기', '다가오는 장애물을 피해요. 주황 막대는 점프, 빨간 벽은 옆으로! 점점 빨라져요.', '초'],
  ],
  m4: [
    ['rain', '☄️', '공 소나기', '하늘에서 공이 쏟아져요. 바닥의 그림자를 보고 피해서 45초를 버텨요.', '초'],
    ['glass', '🪟', '유리 다리', '처음 4초 동안 진짜 유리가 노랗게 빛나요. 기억해서 진짜만 밟고 건너요.', '초', true],
    ['delivery', '📦', '택배 배달', '상자를 주워서 같은 색 발판에 배달해요. 공에 맞으면 상자를 떨어뜨려요.', '개'],
    ['breakout', '🧱', '벽돌 깨기', '좌우로 움직여 공을 받아쳐서 벽돌 40개를 깨요. 공을 3번 놓치면 끝!', '개'],
    ['treasure', '💎', '보물 찾기', '머리 위 구슬이 빨갛고 커질수록 보물이 가까워요. 숨은 보물 5개를 찾아요.', '초', true],
  ],
  m5: [
    ['color', '🎨', '색깔 바닥', '화면에 나온 색의 바닥으로 가요. 다른 색 바닥은 사라져요. 갈수록 시간이 짧아져요.', '단계'],
    ['race', '🏁', '허들 경주', '로봇 3명과 경주해요. 허들과 구덩이를 점프로 넘어요.', '초', true],
    ['herd', '🐑', '양 몰기', '양은 내가 다가가면 도망가요. 뒤에서 몰아서 60초 안에 우리에 넣어요.', '마리'],
    ['tron', '✨', '빛 꼬리 달리기', '멈출 수 없어요! 방향만 바꾸며 달리고, 누구의 빛 꼬리에도 닿으면 안 돼요.', '초'],
    ['slide', '🥌', '얼음 미끄럼 과녁', '달리다가 얼음 위에서 미끄러져 과녁 한가운데에 멈춰요. 5번의 합계 점수!', '점'],
  ],
  m6: [
    ['stealth', '🔦', '몰래 보물 가져오기', '경비의 손전등 불빛을 피해 끝에 있는 보물까지 가요. 들키면 처음부터!', '초', true],
    ['sokoban', '📥', '상자 밀기 퍼즐', '상자 3개를 밀어서 초록 칸에 올려요. 당길 수는 없으니 잘 생각해요.', '초', true],
    ['garden', '🪴', '화분 물 주기', '화분 6개가 계속 말라요. 뛰어다니며 물을 줘서 하나도 시들지 않게 60초를 버텨요.', '초'],
    ['odd', '🔍', '다른 친구 찾기', '옷 색이 살짝 다른 한 명을 찾아서 잡아요. 갈수록 사람이 늘고 색 차이가 줄어요.', '명'],
    ['jet', '🚀', '제트팩 고리 통과', '버튼을 누르고 있으면 올라가요. 높이를 조절해 고리 22개를 통과해요.', '개'],
  ],
}
const GAMES3D = (Object.keys(LIST) as MissionId[]).flatMap((mission) => LIST[mission].map(([type, icon, name, how, unit, lower]) => ({ id: `3d-${type}`, mission, type, icon, name, how, unit, lower })))

const BEST_KEY = 'hsq.arcade.best'
const loadBest = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') } catch { return {} } }
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

export function Arcade() {
  const { s } = useStore()
  const [best, setBest] = useState(loadBest)
  const [cur, setCur] = useState<string | null>(null)
  const [last, setLast] = useState<{ id: string; score: number; record: boolean } | null>(null)
  const teacher = sessionStorage.getItem('hsq.admin.ok') === '1'
  const g3 = GAMES3D.find((x) => x.id === cur)
  const g = g3 ?? GAMES.find((x) => x.id === cur)

  const finish = (score: number) => {
    if (!g) return
    const prev = best[g.id]
    const record = score > 0 && (prev === undefined || (g.lower ? score < prev : score > prev))
    if (record) { const nb = { ...best, [g.id]: score }; setBest(nb); localStorage.setItem(BEST_KEY, JSON.stringify(nb)) }
    play(record ? 'badge' : 'ok')
    setLast({ id: g.id, score, record })
  }

  if (g) {
    const Game = g3 ? null : { star: StarGame, pair: PairGame, react: ReactGame, count: CountGame, dodge: DodgeGame, echo: EchoGame }[g.id]!
    return (
      <div>
        <div className="flex items-center gap-2">
          <button className="btn btn-sm btn-ghost" onClick={() => { setCur(null); setLast(null) }}>← 오락실</button>
          <h3 className="text-xl font-black">{g.icon} {g.name}</h3>
          {best[g.id] !== undefined && <span className="ml-auto rounded-full bg-navy-100 px-2 py-0.5 text-xs font-bold">내 최고 {best[g.id]}{g.unit}</span>}
        </div>
        {last ? (
          <div className="mt-4 text-center">
            <div className="text-5xl">{last.record ? '🏆' : '🎉'}</div>
            <p className="mt-1 text-2xl font-black">{last.score > 0 ? `${last.score}${g.unit}` : '아쉬워요!'}</p>
            <p className="text-sm text-navy-500">{last.record ? '내 최고 기록이에요!' : '한 번 더 해 볼까요?'}</p>
            <div className="mt-3 flex gap-2"><button className="btn btn-mint flex-1" onClick={() => setLast(null)}>🔁 다시 하기</button><button className="btn btn-ghost flex-1" onClick={() => { setCur(null); setLast(null) }}>다른 게임</button></div>
          </div>
        ) : g3 ? <Go3D key={g3.id} how={g3.how} type={g3.type} char={s.profile?.char ?? 'boy'} name={s.profile?.name ?? ''} onEnd={finish} /> : Game && <Game key={g.id} how={g.how} onEnd={finish} />}
      </div>
    )
  }

  const card = (x: { id: string; mission: MissionId; icon: string; name: string; unit: string }) => {
    const ok = teacher || s.done[x.mission]
    return (
      <button key={x.id} disabled={!ok} onClick={() => { play('click'); setCur(x.id) }} className={`rounded-2xl border-4 p-2.5 text-left ${ok ? 'border-navy-100 bg-white' : 'border-navy-100 bg-navy-100 opacity-70'}`}>
        <span className={`text-2xl ${ok ? '' : 'grayscale'}`}>{ok ? x.icon : '🔒'}</span>
        <span className="mt-0.5 block text-sm font-black leading-tight">{x.name}</span>
        <span className="block text-[11px] text-navy-500">{ok ? (best[x.id] !== undefined ? `내 최고 ${best[x.id]}${x.unit}` : '도전!') : '잠김'}</span>
      </button>
    )
  }
  const done = MISSIONS.filter((m) => teacher || s.done[m.id]).length
  return (
    <div>
      <h3 className="text-center text-2xl font-black">🕹️ 오락실</h3>
      <p className="mt-1 text-center text-sm text-navy-500">미션을 하나 끝낼 때마다 새로운 3D 게임 5개와 보너스 게임 1개가 열려요. 같은 게임은 하나도 없어요. 지금 {done * 6} / 36개 열림 · 쉬는 시간용이라 점수(XP)와는 상관없어요.</p>
      {MISSIONS.map((m) => {
        const ok = teacher || s.done[m.id]
        return (
          <section key={m.id} className="mt-3">
            <h4 className="flex items-center gap-2 text-sm font-black"><span className="rounded-full px-2 py-0.5 text-white" style={{ background: ok ? m.color : '#9aa1b8' }}>MISSION {m.no}</span>{ok ? '열렸어요!' : `「${m.title}」을 끝내면 열려요`}</h4>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {GAMES3D.filter((x) => x.mission === m.id).map(card)}
              {GAMES.filter((x) => x.mission === m.id).map(card)}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** 3D 게임: 설명을 보고 시작하면 게임 화면을 불러온다 */
function Go3D({ how, type, char, name, onEnd }: { how: string; type: Type3D; char: import('../types').CharId; name: string; onEnd: (score: number) => void }) {
  const [on, setOn] = useState(false)
  if (!on) return <Ready how={how} onGo={() => setOn(true)} />
  return <Suspense fallback={<p className="mt-4 text-center font-bold">🎮 게임을 불러오는 중…</p>}><Play3D type={type} char={char} name={name} onEnd={onEnd} /></Suspense>
}

interface GP { how: string; onEnd: (score: number) => void }

/** 게임 시작 전 안내 */
function Ready({ how, onGo }: { how: string; onGo: () => void }) {
  return <div className="mt-4 text-center"><p className="rounded-2xl bg-ivory p-3">{how}</p><button className="btn btn-mint mt-3 w-full text-lg" autoFocus onClick={() => { play('ok'); onGo() }}>시작!</button></div>
}

/** 1. 별 잡기 */
function StarGame({ how, onEnd }: GP) {
  const [on, setOn] = useState(false)
  const [t, setT] = useState(25)
  const [cell, setCell] = useState<{ i: number; bomb: boolean; id: number } | null>(null)
  const [score, setScore] = useState(0)
  const sc = useRef(0)
  useEffect(() => {
    if (!on) return
    const pop = setInterval(() => setCell({ i: Math.floor(Math.random() * 9), bomb: Math.random() < 0.2, id: Math.random() }), 620)
    const tick = setInterval(() => setT((x) => x - 1), 1000)
    return () => { clearInterval(pop); clearInterval(tick) }
  }, [on])
  useEffect(() => { if (on && t <= 0) onEnd(Math.max(sc.current, 0)) }, [t, on])
  if (!on) return <Ready how={how} onGo={() => setOn(true)} />
  const hit = (i: number) => {
    if (!cell || cell.i !== i) return
    sc.current += cell.bomb ? -2 : 1
    play(cell.bomb ? 'no' : 'click')
    setScore(sc.current); setCell(null)
  }
  return (
    <div className="mt-3">
      <div className="flex justify-between font-black"><span>⏱ {t}초</span><span>⭐ {score}점</span></div>
      <div className="mx-auto mt-2 grid max-w-xs grid-cols-3 gap-2">
        {Array.from({ length: 9 }, (_, i) => (
          <button key={i} onPointerDown={() => hit(i)} className="flex aspect-square items-center justify-center rounded-2xl border-0 bg-navy-100 text-4xl" style={{ touchAction: 'manipulation' }}>
            {cell?.i === i && <span key={cell.id} className="anim-pop">{cell.bomb ? '💣' : '⭐'}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

/** 2. 짝 맞추기 */
function PairGame({ how, onEnd }: GP) {
  const [on, setOn] = useState(false)
  const [cards] = useState(() => shuffle(['🐶', '🐱', '🦊', '🐼', '🐸', '🐵', '🦄', '🐙'].flatMap((e) => [e, e])))
  const [open, setOpen] = useState<number[]>([])
  const [got, setGot] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  if (!on) return <Ready how={how} onGo={() => setOn(true)} />
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || got.includes(i)) return
    play('click')
    const o = [...open, i]
    setOpen(o)
    if (o.length < 2) return
    const mv = moves + 1
    setMoves(mv)
    if (cards[o[0]] === cards[o[1]]) {
      const ng = [...got, ...o]
      setTimeout(() => { setGot(ng); setOpen([]); play('ok'); if (ng.length === cards.length) onEnd(mv) }, 350)
    } else setTimeout(() => setOpen([]), 750)
  }
  return (
    <div className="mt-3">
      <div className="text-center font-black">뒤집은 횟수 {moves}번 · 찾은 짝 {got.length / 2} / 8</div>
      <div className="mx-auto mt-2 grid max-w-xs grid-cols-4 gap-2">
        {cards.map((c, i) => {
          const up = open.includes(i) || got.includes(i)
          return <button key={i} onClick={() => flip(i)} className={`flex aspect-square items-center justify-center rounded-xl border-0 text-3xl transition ${got.includes(i) ? 'bg-mint-100' : up ? 'bg-white shadow' : 'bg-navy-800'}`}>{up ? c : <span className="text-lg text-white/60">?</span>}</button>
        })}
      </div>
    </div>
  )
}

/** 3. 번개 반응 */
function ReactGame({ how, onEnd }: GP) {
  const [phase, setPhase] = useState<'ready' | 'wait' | 'go' | 'early' | 'shown'>('ready')
  const [times, setTimes] = useState<number[]>([])
  const t0 = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const arm = () => { setPhase('wait'); timer.current = setTimeout(() => { t0.current = performance.now(); setPhase('go') }, 1200 + Math.random() * 2600) }
  useEffect(() => () => clearTimeout(timer.current), [])
  if (phase === 'ready') return <Ready how={how} onGo={arm} />
  const tap = () => {
    if (phase === 'wait') { clearTimeout(timer.current); play('no'); setPhase('early') }
    else if (phase === 'go') { const ms = Math.round(performance.now() - t0.current); play('ok'); setTimes([...times, ms]); setPhase('shown') }
    else if (phase === 'early') arm()
    else if (times.length >= 5) onEnd(Math.round(times.reduce((a, b) => a + b, 0) / times.length))
    else arm()
  }
  const bg = phase === 'go' ? '#3ecfae' : phase === 'wait' ? '#f43f5e' : phase === 'early' ? '#f59e0b' : '#1f2a5c'
  return (
    <div className="mt-3">
      <div className="text-center font-black">{Math.min(times.length + (phase === 'shown' ? 0 : 1), 5)} / 5번째</div>
      <button onPointerDown={tap} className="mt-2 flex h-56 w-full flex-col items-center justify-center rounded-3xl border-0 text-white" style={{ background: bg, touchAction: 'manipulation' }}>
        <span className="text-3xl font-black">{phase === 'wait' ? '기다려요…' : phase === 'go' ? '지금! 눌러요!' : phase === 'early' ? '너무 빨랐어요!' : `${times[times.length - 1]} ms`}</span>
        <span className="mt-1 text-sm font-bold opacity-90">{phase === 'wait' ? '초록색이 되면 눌러요' : phase === 'early' ? '눌러서 다시 하기' : phase === 'shown' ? (times.length >= 5 ? '눌러서 결과 보기' : '눌러서 다음') : ''}</span>
      </button>
    </div>
  )
}

/** 4. 숫자 빨리 누르기 */
function CountGame({ how, onEnd }: GP) {
  const [on, setOn] = useState(false)
  const [nums] = useState(() => shuffle(Array.from({ length: 16 }, (_, i) => i + 1)))
  const [next, setNext] = useState(1)
  const [sec, setSec] = useState(0)
  const t0 = useRef(0)
  useEffect(() => {
    if (!on) return
    t0.current = performance.now()
    const id = setInterval(() => setSec(Math.round((performance.now() - t0.current) / 100) / 10), 100)
    return () => clearInterval(id)
  }, [on])
  if (!on) return <Ready how={how} onGo={() => setOn(true)} />
  const tap = (n: number) => {
    if (n !== next) { play('no'); return }
    play('click')
    if (n === 16) onEnd(Math.round((performance.now() - t0.current) / 100) / 10)
    else setNext(n + 1)
  }
  return (
    <div className="mt-3">
      <div className="flex justify-between font-black"><span>⏱ {sec.toFixed(1)}초</span><span>다음 숫자: {next}</span></div>
      <div className="mx-auto mt-2 grid max-w-xs grid-cols-4 gap-2">
        {nums.map((n) => <button key={n} onPointerDown={() => tap(n)} className={`flex aspect-square items-center justify-center rounded-xl border-0 text-2xl font-black ${n < next ? 'bg-mint-100 text-navy-500' : 'bg-white shadow'}`} style={{ touchAction: 'manipulation' }}>{n}</button>)}
      </div>
    </div>
  )
}

/** 5. 별똥별 피하기 */
function DodgeGame({ how, onEnd }: GP) {
  const COLS = 5, ROWS = 8
  const [on, setOn] = useState(false)
  const [, redraw] = useState(0)
  const st = useRef({ x: 2, rocks: [] as { c: number; r: number }[], t: 0, over: false })
  const move = (d: number) => { const s = st.current; s.x = Math.max(0, Math.min(COLS - 1, s.x + d)); redraw((n) => n + 1) }
  useEffect(() => {
    if (!on) return
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); move(-1) } if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); move(1) } }
    window.addEventListener('keydown', key)
    let n = 0
    const id = setInterval(() => {
      const s = st.current
      if (s.over) return
      n++
      s.t = n * 0.16
      s.rocks = s.rocks.map((k) => ({ ...k, r: k.r + 1 })).filter((k) => k.r < ROWS)
      // 시간이 지날수록 별똥별이 자주 떨어진다 (한 줄을 다 막지는 않는다)
      if (n % (s.t > 18 ? 2 : 3) === 0) s.rocks.push({ c: Math.floor(Math.random() * COLS), r: 0 })
      if (s.rocks.some((k) => k.r === ROWS - 1 && k.c === s.x)) { s.over = true; play('no'); onEnd(Math.floor(s.t)) }
      else if (s.t >= 30) { s.over = true; onEnd(30) }
      redraw((v) => v + 1)
    }, 160)
    return () => { clearInterval(id); window.removeEventListener('keydown', key) }
  }, [on])
  if (!on) return <Ready how={how} onGo={() => setOn(true)} />
  const s = st.current
  return (
    <div className="mt-3">
      <div className="text-center font-black">⏱ {Math.floor(s.t)} / 30초</div>
      <div className="mx-auto mt-2 grid max-w-xs gap-0.5 rounded-2xl bg-navy-900 p-2" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }}>
        {Array.from({ length: ROWS * COLS }, (_, i) => {
          const r = Math.floor(i / COLS), c = i % COLS
          const rock = s.rocks.some((k) => k.r === r && k.c === c), me = r === ROWS - 1 && c === s.x
          return <div key={i} className="flex aspect-square items-center justify-center text-2xl">{me ? '🚀' : rock ? '☄️' : ''}</div>
        })}
      </div>
      <div className="mx-auto mt-2 flex max-w-xs gap-2">
        <button className="btn btn-navy flex-1 text-2xl" onPointerDown={() => move(-1)} style={{ touchAction: 'manipulation' }}>◀</button>
        <button className="btn btn-navy flex-1 text-2xl" onPointerDown={() => move(1)} style={{ touchAction: 'manipulation' }}>▶</button>
      </div>
      <p className="mt-1 text-center text-xs text-navy-500">키보드는 ← → 키</p>
    </div>
  )
}

/** 6. 불빛 따라 하기 */
function EchoGame({ how, onEnd }: GP) {
  const COLORS = ['#f43f5e', '#f59e0b', '#3ecfae', '#3f5bd9', '#9b8af0', '#ec4899', '#22c55e', '#06b6d4', '#eab308']
  const [seq, setSeq] = useState<number[]>([])
  const [lit, setLit] = useState<number | null>(null)
  const [turn, setTurn] = useState<'ready' | 'show' | 'me'>('ready')
  const [at, setAt] = useState(0)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])
  const show = async (q: number[]) => {
    setTurn('show')
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    await wait(500)
    for (const i of q) { if (!alive.current) return; setLit(i); play('click'); await wait(430); setLit(null); await wait(170) }
    if (alive.current) { setAt(0); setTurn('me') }
  }
  const grow = (q: number[]) => { const n = [...q, Math.floor(Math.random() * 9)]; setSeq(n); show(n) }
  if (turn === 'ready') return <Ready how={how} onGo={() => grow([])} />
  const tap = (i: number) => {
    if (turn !== 'me') return
    setLit(i); setTimeout(() => setLit(null), 160)
    if (i !== seq[at]) { play('no'); onEnd(seq.length - 1); return }
    play('click')
    if (at + 1 === seq.length) { play('ok'); grow(seq) } else setAt(at + 1)
  }
  return (
    <div className="mt-3">
      <div className="text-center font-black">{seq.length}단계 · {turn === 'show' ? '잘 보세요 👀' : `내 차례! (${at} / ${seq.length})`}</div>
      <div className="mx-auto mt-2 grid max-w-xs grid-cols-3 gap-2">
        {COLORS.map((c, i) => <button key={i} onPointerDown={() => tap(i)} aria-label={`${i + 1}번 불빛`} className="aspect-square rounded-2xl border-0 transition" style={{ background: c, opacity: lit === i ? 1 : 0.3, transform: lit === i ? 'scale(1.06)' : undefined, boxShadow: lit === i ? `0 0 18px ${c}` : undefined, touchAction: 'manipulation' }} />)}
      </div>
    </div>
  )
}
