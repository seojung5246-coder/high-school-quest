import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { Pick3D } from '../components/City3D'
import { useStore } from '../store'
import { Character } from '../components/Character'
import { MISSIONS, levelOf } from '../data/guide'
import { play } from '../lib/sound'
import type { MissionId } from '../types'
import { Modal } from '../components/ui'
import { Arcade } from '../components/Arcade'
import { CAMPUS_XP, COINS, FREE_TIME, GAME_IDS, GAME_ROADS, GAME_TREES, NPCS, OX_FIELD, OX_O, OX_X, ROOMS, SPOTS_TO_SEE, WORLD, type Npc, type Round, type Spot } from '../data/campus'
import { DEFAULT_OX } from '../data/quiz'
import { setStart, backRoom, setFromRoom } from '../lib/start'
import { SUBJECTS } from '../data/subjects'
import type { OXQ } from '../types'

/** 메타버스형 캠퍼스 맵: 캐릭터를 움직여 사람들과 대화하고, 장소를 살펴보고, 건물에 들어가 미션을 한다 (서버 없이 혼자 탐험하는 공간) */
const W = WORLD.w, H = WORLD.h, BW = 220, BH = 160, SPEED = 270, CELL = 20
const SPOTS: Record<MissionId, { x: number; y: number; name: string }> = {
  m1: { x: 90, y: 40, name: '학점제 본관' },
  m2: { x: 490, y: 40, name: '진로 상담실' },
  m3: { x: 890, y: 40, name: '과목 도서관' },
  m4: { x: 90, y: 330, name: '학점 설계 센터' },
  m5: { x: 490, y: 330, name: '시간표 제작소' },
  m6: { x: 890, y: 330, name: '미래 설계관' },
}
const FOUNTAIN = { x: 560, y: 615, w: 80, h: 56 }
const POND = { x: 940, y: 610, w: 190, h: 100 }
const OBSTACLES = [...Object.values(SPOTS).map((b) => ({ x: b.x, y: b.y, w: BW, h: BH })), FOUNTAIN, POND]
const START = { x: 545, y: 580 }
const door = (id: MissionId) => ({ x: SPOTS[id].x + BW / 2, y: SPOTS[id].y + BH + 28 })

/** 캐릭터의 발 위치(x, y)가 지나갈 수 없는 곳인지 */
const blocked = (x: number, y: number) =>
  x < 22 || x > W - 22 || y < 34 || y > H - 12 || OBSTACLES.some((o) => x > o.x - 18 && x < o.x + o.w + 18 && y > o.y - 6 && y < o.y + o.h + 14)

const clear = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8)
  for (let i = 1; i <= n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false
  return true
}

/** 격자 위 너비 우선 탐색으로 길을 찾고, 직선으로 갈 수 있는 구간은 줄인다 */
function findPath(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] {
  if (blocked(to.x, to.y)) return []
  if (clear(from, to)) return [to]
  const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL)
  const free = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && !blocked(c * CELL + CELL / 2, r * CELL + CELL / 2)
  const idx = (c: number, r: number) => r * cols + c
  const sc = Math.floor(from.x / CELL), sr = Math.floor(from.y / CELL), tc = Math.floor(to.x / CELL), tr = Math.floor(to.y / CELL)
  const prev = new Int32Array(cols * rows).fill(-1)
  const queue = [idx(sc, sr)]
  prev[idx(sc, sr)] = idx(sc, sr)
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h], c = cur % cols, r = Math.floor(cur / cols)
    if (c === tc && r === tr) break
    for (const [dc, dr] of DIRS) {
      const nc = c + dc, nr = r + dr
      if (!free(nc, nr) || prev[idx(nc, nr)] !== -1) continue
      if (dc && dr && (!free(c + dc, r) || !free(c, r + dr))) continue
      prev[idx(nc, nr)] = cur
      queue.push(idx(nc, nr))
    }
  }
  if (prev[idx(tc, tr)] === -1) return []
  const cells: { x: number; y: number }[] = []
  for (let cur = idx(tc, tr); cur !== idx(sc, sr); cur = prev[cur]) cells.unshift({ x: (cur % cols) * CELL + CELL / 2, y: Math.floor(cur / cols) * CELL + CELL / 2 })
  cells.push(to)
  const out: { x: number; y: number }[] = []
  let at = from, i = 0
  while (i < cells.length) {
    let j = cells.length - 1
    while (j > i && !clear(at, cells[j])) j--
    out.push(cells[j]); at = cells[j]; i = j + 1
  }
  return out
}

const OX_TIME = 9
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
/** 숫자 문제: 정답과 헷갈리는 답 두 개를 섞어서 보기로 만든다 */
const numRound = (q: string, ans: number, wrong: number[], ex: string): Round => {
  const options = shuffle([ans, ...[...new Set([...wrong, ans + 2, ans + 4])].filter((w) => w !== ans && w > 0).slice(0, 2)])
  return { q, options: options.map((n) => `${n}`), a: options.indexOf(ans), ex }
}
/** 학점 계산 게임 문제 (1학점 = 수업 16회, 졸업 192학점 = 교과 174 + 창의적 체험활동 18) */
function calcRounds(): Round[] {
  const n = pickOne([2, 3, 4, 5]), a = pickOne([2, 3, 4]), b = pickOne([1, 2, 3]), e = pickOne([64, 96, 128, 160]), k = pickOne([26, 27, 28, 29]), per = pickOne([30, 31, 32])
  return [
    numRound(`${n}학점 과목은 한 학기에 수업을 몇 회 할까요?`, 16 * n, [10 * n, 16 * n + 16, 8 * n], `1학점은 수업 16회예요. 16 × ${n} = ${16 * n}회.`),
    numRound(`4학점 과목 ${a}개와 3학점 과목 ${b}개를 들으면 모두 몇 학점일까요?`, 4 * a + 3 * b, [4 * a + 3 * b + 1, 4 * b + 3 * a === 4 * a + 3 * b ? 4 * a + 3 * b - 2 : 4 * b + 3 * a, 7 * (a + b)], `4 × ${a} + 3 × ${b} = ${4 * a + 3 * b}학점.`),
    numRound(`지금까지 ${e}학점을 땄어요. 졸업까지 몇 학점이 남았을까요?`, 192 - e, [174 - e, 200 - e], `졸업에는 192학점이 필요해요. 192 − ${e} = ${192 - e}학점.`),
    numRound(`한 학기에 교과 ${k}학점과 창의적 체험활동 3학점을 들으면 모두 몇 학점일까요?`, k + 3, [k, k + 18], `교과 ${k} + 창의적 체험활동 3 = ${k + 3}학점.`),
    numRound(`1학년 두 학기 동안 한 학기에 ${per}학점씩 땄다면 모두 몇 학점일까요?`, per * 2, [per, per * 3], `${per} × 2 = ${per * 2}학점.`),
  ]
}
/** 과목 분류 게임 문제 (과목 카드 도감의 과목 유형을 그대로 쓴다) */
function sortRounds(): Round[] {
  const TYPES = ['공통', '일반선택', '진로선택', '융합선택']
  const pool = SUBJECTS.filter((c) => TYPES.includes(c.type) && !c.track)
  const picks = TYPES.map((t) => pickOne(pool.filter((c) => c.type === t)))
  const rest = shuffle(pool.filter((c) => !picks.includes(c))).slice(0, 2)
  return shuffle([...picks, ...rest]).map((c) => ({ q: `「${c.name}」은(는) 어떤 유형의 과목일까요?`, options: TYPES, a: TYPES.indexOf(c.type), ex: `${c.name}은(는) ${c.area} 교과의 ${c.type} 과목이에요.` }))
}

const City3D = lazy(() => import('../components/City3D'))
const Room3D = lazy(() => import('../components/Room3D'))
const POS_KEY = 'hsq.campus.pos'
const loadPos = () => {
  try { const p = JSON.parse(sessionStorage.getItem(POS_KEY) ?? ''); if (typeof p.x === 'number' && !blocked(p.x, p.y)) return p as { x: number; y: number } } catch { /* 처음 방문 */ }
  return START
}

export default function CampusMap({ three = false, onNo3D }: { three?: boolean; onNo3D?: () => void }) {
  const [far, setFar] = useState(false)
  // 전체 화면: 지도 칸을 화면 가득 키우고, 가능한 기기에서는 브라우저 주소창도 숨긴다
  const [full, setFull] = useState(false)
  const toastRef = useRef<(m: string) => void>(() => {})
  const toggleFull = () => {
    if (!full) { setFull(true); document.documentElement.requestFullscreen?.().catch(() => {}) }
    else { setFull(false); unlockTurn(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }
  }
  // 가로로 보기: 세로로 든 휴대폰에서도 화면을 가로로 눕혀 크게 본다. 기기가 허용할 때만 되고(안드로이드), 안 되면 방법을 알려 준다
  type Turn = { lock?: (o: string) => Promise<void>; unlock?: () => void }
  const unlockTurn = () => { try { (screen.orientation as unknown as Turn | undefined)?.unlock?.() } catch { /* 지원하지 않는 기기 */ } }
  const turnWide = async () => {
    setFull(true)
    try {
      await document.documentElement.requestFullscreen?.()
      const o = screen.orientation as unknown as Turn | undefined
      if (!o?.lock) throw new Error('no lock')
      await o.lock('landscape')
    } catch {
      toastRef.current('이 기기는 자동으로 눕힐 수 없어요. 화면 자동 회전을 켜고 기기를 가로로 돌려 주세요')
    }
  }
  useEffect(() => {
    if (!full) return
    const onFs = () => { if (!document.fullscreenElement) { setFull(false); unlockTurn() } }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.fullscreenElement) setFull(false) }
    document.addEventListener('fullscreenchange', onFs)
    window.addEventListener('keydown', onKey)
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('fullscreenchange', onFs); window.removeEventListener('keydown', onKey); document.body.style.overflow = old }
  }, [full])
  useEffect(() => () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }, [])
  const yawRef = useRef(0)
  const spinRef = useRef(0)
  const tiltRef = useRef(0)
  const zoomRef = useRef(0)
  const runRef = useRef(false)
  const [runOn, setRunOn] = useState(false)
  const shiftRef = useRef(false)
  const emoteRef = useRef<'wave' | 'dance' | 'jump' | null>(null)
  const runOnRef = useRef(false)
  runOnRef.current = runOn
  const threeRef = useRef(three)
  /** 3D에서 들어가 있는 건물 (밖에 있으면 null) */
  const [inside, setInside] = useState<MissionId | null>(() => (three ? (backRoom() as MissionId | null) : null))
  const insideRef = useRef(false)
  insideRef.current = !!inside
  const { s, set, xp, isOpen, go, toast, award, celebrate } = useStore()
  toastRef.current = toast
  const oxActive = useRef(false)
  const oxNextRef = useRef<(() => void) | null>(null)
  const [talk, setTalk] = useState<Npc | null>(null)
  const [mapOpen, setMapOpen] = useState(false)
  const [emoOpen, setEmoOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [look, setLook] = useState<Spot | null>(null)
  const cp = s.campus
  const box = useRef<HTMLDivElement>(null)
  const [cw, setCw] = useState(900)
  const [vh, setVh] = useState(() => window.innerHeight)
  const [pos, setPos] = useState(loadPos)
  const [left, setLeft] = useState(false)
  const [walking, setWalking] = useState(false)
  const posRef = useRef(pos)
  const keys = useRef(new Set<string>())
  const pad = useRef({ x: 0, y: 0 })
  const path = useRef<{ x: number; y: number }[]>([])
  const auto = useRef<(() => void) | null>(null)
  const coinsRef = useRef(new Set(cp.coins))
  const collectRef = useRef<(id: string) => void>(() => {})
  const enterRef = useRef<(id: MissionId) => void>(() => {})

  const enter = (id: MissionId) => {
    const m = MISSIONS.find((x) => x.id === id)!
    if (!isOpen(id)) { play('no'); toast(`🔒 「${SPOTS[id].name}」은(는) 아직 잠겨 있어요. 앞 미션을 먼저 완료해요`); return }
    sessionStorage.setItem(POS_KEY, JSON.stringify(posRef.current))
    if (three) { play('ok'); path.current = []; auto.current = null; setInside(id); return }
    play('ok'); toast(`🚪 ${SPOTS[id].name} 입장! MISSION ${m.no}`); go(id)
  }
  enterRef.current = enter

  const near = useMemo(() => MISSIONS.map((m) => m.id).find((id) => Math.hypot(pos.x - door(id).x, pos.y - door(id).y) < 62) ?? null, [pos])
  const nearNpc = useMemo(() => (near ? null : NPCS.find((n) => Math.hypot(pos.x - n.x, pos.y - n.y) < 58) ?? null), [pos, near])
  const nearSpot = useMemo(() => (near || nearNpc ? null : SPOTS_TO_SEE.find((p) => Math.hypot(pos.x - p.standX, pos.y - p.standY) < 46) ?? null), [pos, near, nearNpc])

  /** 가까이 있는 것에 따라 「들어가기 / 말 걸기 / 살펴보기」를 한다 */
  const act = () => {
    if (insideRef.current) return
    if (oxActive.current) return
    if (near) enter(near)
    else if (nearNpc) { play('click'); setTalk(nearNpc) }
    else if (nearSpot) openSpot(nearSpot)
  }
  const openSpot = (p: Spot) => {
    play('click'); setLook(p)
    if (!cp.seen.includes(p.id)) { set((x) => ({ ...x, campus: { ...x.campus, seen: [...x.campus.seen, p.id] } })); award(`campus:spot:${p.id}`, CAMPUS_XP.spot) }
  }
  const talked = (id: string) => {
    if (cp.talked.includes(id)) return
    set((x) => ({ ...x, campus: { ...x.campus, talked: [...x.campus.talked, id] } }))
    award(`campus:npc:${id}`, CAMPUS_XP.npc)
  }
  collectRef.current = (id: string) => {
    play('ok')
    const all = coinsRef.current.size >= COINS.length
    set((x) => (x.campus.coins.includes(id) ? x : { ...x, campus: { ...x.campus, coins: [...x.campus.coins, id] } }))
    award(`campus:coin:${id}`, CAMPUS_XP.coin)
    if (all) { award('campus:allcoins', CAMPUS_XP.allCoins); celebrate({ title: '별 조각을 모두 모았어요!', sub: '캠퍼스 구석구석을 다 돌아봤네요', icon: '🌟' }) }
  }
  const actRef = useRef(act)
  actRef.current = act
  // OX 달리기: 문제를 보고 제한 시간 안에 O 칸이나 X 칸으로 걸어간다
  const [ox, setOx] = useState<{ qs: OXQ[]; i: number; phase: 'ask' | 'result'; t: number; right: number; chosen: 'O' | 'X' | null } | null>(null)
  const startOx = () => { setLook(null); play('ok'); setOx({ qs: shuffle(DEFAULT_OX).slice(0, 5), i: 0, phase: 'ask', t: OX_TIME, right: 0, chosen: null }) }
  const oxAsking = ox?.phase === 'ask', oxIdx = ox?.i
  useEffect(() => {
    if (!oxAsking) return
    const id = setInterval(() => setOx((o) => {
      if (!o || o.phase !== 'ask') return o
      if (o.t > 1) return { ...o, t: o.t - 1 }
      const p = posRef.current
      const inside = (r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
      const chosen = inside(OX_O) ? 'O' : inside(OX_X) ? 'X' : null
      const good = chosen !== null && (chosen === 'O') === o.qs[o.i].a
      play(good ? 'ok' : 'no')
      return { ...o, phase: 'result', t: 0, chosen, right: o.right + (good ? 1 : 0) }
    }), 1000)
    return () => clearInterval(id)
  }, [oxAsking, oxIdx])
  const oxNext = () => {
    if (!ox) return
    if (ox.i + 1 < ox.qs.length) { play('click'); setOx({ ...ox, i: ox.i + 1, phase: 'ask', t: OX_TIME, chosen: null }); return }
    setOx(null)
    award('campus:game:ox', CAMPUS_XP.game)
    celebrate({ title: 'OX 달리기 완주!', sub: `${ox.qs.length}문제 중 ${ox.right}문제를 맞혔어요. 몇 번이든 다시 할 수 있어요`, icon: '🏃' })
  }
  const gameDone = (id: string) => s.awarded[`campus:game:${id}`] !== undefined
  oxNextRef.current = ox?.phase === 'result' ? oxNext : null
  oxActive.current = !!ox
  // 이어지는 할 일 (퀘스트): 아직 안 한 첫 번째 일이 「지금 할 일」이 된다
  const qNpc = (id: string, why: string) => { const n = NPCS.find((x) => x.id === id)!; return { text: `${n.where}의 ${n.name}에게 말 걸기`, why, done: cp.talked.includes(id), at: { x: n.x + 48, y: n.y + 6 }, run: () => { play('click'); setTalk(n) } } }
  const qSpot = (id: string, text: string, why: string, done: boolean) => { const p = SPOTS_TO_SEE.find((x) => x.id === id)!; return { text, why, done, at: { x: p.standX, y: p.standY }, run: () => openSpotRef.current(p) } }
  const qDoor = (id: MissionId) => { const m = MISSIONS.find((x) => x.id === id)!; return { text: `${SPOTS[id].name}에서 MISSION ${m.no} 「${m.title}」 끝내기`, why: m.goal, done: !!s.done[id], at: door(id), run: () => enterRef.current(id) } }
  const quests = [
    qSpot('fountain', '중앙 광장 분수에서 다짐 적기', '고등학교에서 해 보고 싶은 것을 먼저 떠올려 봐요', cp.seen.includes('fountain')),
    qNpc('senior3', '졸업하려면 몇 학점이 필요한지 들어 봐요'), qDoor('m1'),
    qNpc('counselor', '진로 탐색 결과를 어떻게 쓰면 좋은지 들어 봐요'), qDoor('m2'),
    qNpc('librarian', '과목의 종류를 알아봐요'), qDoor('m3'),
    qSpot('ox', '게임 거리에서 OX 달리기 완주하기', '지금까지 배운 내용을 몸으로 확인해요', gameDone('ox')),
    qNpc('curri', '학점을 받는 기준을 들어 봐요'), qDoor('m4'),
    qSpot('calc', '게임 거리 학점 계산 게임방 완료하기', '학점 계산에 익숙해져요', gameDone('calc')),
    qNpc('senior2', '선배의 시간표 이야기를 들어 봐요'), qDoor('m5'),
    qSpot('sort', '게임 거리 과목 분류 게임방 완료하기', '과목 유형을 다시 확인해요', gameDone('sort')),
    qNpc('grad', '고등학교 유형 이야기를 들어 봐요'), qDoor('m6'),
    qNpc('pe', '운동장에서 체육 선생님을 만나 봐요'),
    qSpot('pond', '연못 쉼터에서 공강 시간 계획 고르기', '수업이 없는 시간을 어떻게 쓸지 생각해 봐요', !!cp.free),
  ]
  const qi = quests.findIndex((q) => !q.done)
  const quest = qi >= 0 ? quests[qi] : null
  const [guide, setGuide] = useState(() => localStorage.getItem('hsq.guide') !== 'off')
  const canAct = !ox && !!(near || nearNpc || nearSpot)
  const nearRef = useRef(canAct)
  nearRef.current = canAct

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => { setCw(el.clientWidth); setVh(window.innerHeight) })
    ro.observe(el)
    // 기기를 돌리거나 창 크기를 바꾸면 높이를 다시 잰다. 주소창이 접히는 정도의 작은 변화는 무시해 화면이 출렁이지 않게 한다
    let lastW = window.innerWidth
    const fit = () => {
      const w = window.innerWidth, h = window.innerHeight
      setVh((old) => (w !== lastW || Math.abs(h - old) > 100 ? h : old))
      lastW = w
    }
    const later = () => { fit(); setTimeout(fit, 350) }
    window.addEventListener('resize', fit)
    window.addEventListener('orientationchange', later)
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); window.removeEventListener('orientationchange', later) }
  }, [])
  // 가로로 돌렸을 때 게임 칸이 화면에 딱 들어오도록 그 자리로 옮겨 준다
  const wasLand = useRef(false)
  useEffect(() => {
    const land = window.innerWidth > vh && vh < 560
    if (land && !wasLand.current && !full) {
      const el = box.current, head = document.querySelector('header')?.getBoundingClientRect().height ?? 64
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - head - 4 })
    }
    wasLand.current = land
  }, [vh, full])

  useEffect(() => {
    const typing = (e: KeyboardEvent) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
    const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']
    const down = (e: KeyboardEvent) => {
      if (typing(e) || document.querySelector('.fixed.inset-0')) return
      const k = e.key.toLowerCase()
      if (MOVE.includes(k)) { keys.current.add(k); e.preventDefault() }
      if (k === 'shift') { shiftRef.current = true; runRef.current = true }
      if ((e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') { if (k === '1') emoteRef.current = 'wave'; if (k === '2') emoteRef.current = 'dance'; if (k === '3') emoteRef.current = 'jump' }
      if ((k === 'enter' || k === ' ') && nearRef.current && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); actRef.current() }
      if (k === 'enter' && oxNextRef.current) { e.preventDefault(); oxNextRef.current() }
    }
    const up = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); keys.current.delete(k); if (k === 'shift') { shiftRef.current = false; runRef.current = runOnRef.current } }
    const blur = () => keys.current.clear()
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    let raf = 0, last = performance.now(), moving = false
    // 프레임이 느린 기기에서도 같은 속도로 걷도록 짧은 단계로 나누어 계산한다
    // 3D에서는 캐릭터를 three.js가 직접 그리므로, 화면(React) 갱신은 1초에 12번 정도로 줄여 반응을 빠르게 한다
    let lastPush = 0
    const pushPos = (force = false) => {
      const now = performance.now()
      if (threeRef.current && !force && now - lastPush < 80) return
      lastPush = now
      setPos({ ...posRef.current })
    }
    const step = (dt: number) => {
      if (insideRef.current) return
      let { x, y } = posRef.current
      const k = keys.current
      let dx = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0) + pad.current.x
      let dy = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('w') ? 1 : 0) + pad.current.y
      if (dx || dy) {
        path.current = []; auto.current = null
        // 3D에서는 방향키가 「화면에서 보이는 방향」이 되도록 카메라 각도만큼 돌린다
        if (threeRef.current) { const c = Math.cos(yawRef.current), sn = Math.sin(yawRef.current), ix = dx, iy = dy; dx = ix * c + iy * sn; dy = -ix * sn + iy * c }
      }
      else if (path.current.length) {
        const to = path.current[0], d = Math.hypot(to.x - x, to.y - y)
        if (d <= SPEED * (runRef.current ? 1.75 : 1) * dt) {
          x = to.x; y = to.y; path.current.shift()
          posRef.current = { x, y }; pushPos()
          if (!path.current.length && auto.current) { const f = auto.current; auto.current = null; f() }
        } else { dx = (to.x - x) / d; dy = (to.y - y) / d }
      }
      if (dx || dy) {
        const len = Math.hypot(dx, dy)
        const nx = x + (dx / len) * SPEED * (runRef.current ? 1.75 : 1) * dt, ny = y + (dy / len) * SPEED * (runRef.current ? 1.75 : 1) * dt
        if (!blocked(nx, y)) x = nx
        if (!blocked(x, ny)) y = ny
        posRef.current = { x, y }; pushPos()
        for (const c of COINS) if (!coinsRef.current.has(c.id) && Math.hypot(c.x - x, c.y - y) < 30) { coinsRef.current.add(c.id); collectRef.current(c.id); emoteRef.current = 'jump' }
        if (dx) setLeft(dx < 0)
        if (!moving) { moving = true; setWalking(true) }
      } else if (moving) { moving = false; setWalking(false); pushPos(true) }
    }
    const tick = (t: number) => {
      let rem = Math.min(0.5, (t - last) / 1000); last = t
      while (rem > 0) { step(Math.min(0.03, rem)); rem -= 0.03 }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur) }
  }, [])

  // 화면이 좁으면 지도를 줄이지 않고 캐릭터를 따라가는 카메라로 보여 준다
  const scale = Math.min(1.1, Math.max(cw / W, 0.62))
  // 위쪽 머리띠를 뺀 화면 높이보다 커지지 않게 해서, 가로로 든 휴대폰에서도 한 화면에 다 보이게 한다
  const headH = typeof document !== 'undefined' ? document.querySelector('header')?.getBoundingClientRect().height ?? 64 : 64
  const fitH = Math.max(240, vh - headH - 10)
  const boxH = full ? vh : Math.min(fitH, three ? Math.max(380, Math.min(680, vh * 0.72)) : Math.min(H * scale, Math.max(320, vh * 0.7)))
  const coarse = useMemo(() => typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches, [])
  // 손으로 누르는 기기(휴대폰·태블릿)인지, 지금 화면이 가로로 넓은지
  const touch = coarse || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || (typeof window !== 'undefined' && 'ontouchstart' in window)
  const wide = typeof window !== 'undefined' && window.innerWidth > window.innerHeight
  const viewW = cw / scale, viewH = boxH / scale
  const camX = Math.max(0, Math.min(W - viewW, pos.x - viewW / 2))
  const camY = Math.max(0, Math.min(H - viewH, pos.y - viewH / 2))

  const walkTo = (e: React.MouseEvent) => {
    const r = box.current!.getBoundingClientRect()
    const wx = (e.clientX - r.left) / scale + camX, wy = (e.clientY - r.top) / scale + camY
    const npc = NPCS.find((n) => Math.abs(wx - n.x) < 34 && wy > n.y - 66 && wy < n.y + 14)
    const spot = npc ? undefined : SPOTS_TO_SEE.find((p) => Math.hypot(wx - p.x, wy - p.y) < 44)
    const hit = npc || spot ? undefined : MISSIONS.map((m) => m.id).find((id) => wx > SPOTS[id].x && wx < SPOTS[id].x + BW && wy > SPOTS[id].y && wy < SPOTS[id].y + BH + 40)
    if (npc) walkThen({ x: npc.x + 48, y: npc.y + 6 }, () => { play('click'); setTalk(npc) })
    else if (spot) walkThen({ x: spot.standX, y: spot.standY }, () => openSpot(spot))
    else if (hit) walkThen(door(hit), () => enter(hit))
    else walkThen({ x: wx, y: wy })
  }
  /** 그곳까지 걸어간 다음 할 일을 한다 (이미 그 자리에 있으면 바로 한다) */
  const walkThen = (target: { x: number; y: number }, then?: () => void) => {
    if (Math.hypot(posRef.current.x - target.x, posRef.current.y - target.y) < 6) { then?.(); return }
    const p = findPath(posRef.current, target)
    if (!p.length) return
    path.current = p
    auto.current = then ?? null
  }
  const openSpotRef = useRef(openSpot); openSpotRef.current = openSpot
  /** 3D 도시에서 누른 것 */
  const pick3d = (t: Pick3D) => {
    if (t.kind === 'ground') walkThen({ x: t.x, y: t.y })
    else if (t.kind === 'door') { const id = t.id as MissionId; walkThen(door(id), () => enter(id)) }
    else if (t.kind === 'npc') { const n = NPCS.find((x) => x.id === t.id)!; walkThen({ x: n.x + 48, y: n.y + 6 }, () => { play('click'); setTalk(n) }) }
    else { const p = SPOTS_TO_SEE.find((x) => x.id === t.id)!; walkThen({ x: p.standX, y: p.standY }, () => openSpotRef.current(p)) }
  }
  const explored = cp.talked.length + cp.seen.length
  /** 도시 전체를 위에서 본 지도. big이면 이름을 적고, 누르면 그곳으로 걸어간다 */
  const cityMap = (big: boolean) => {
    const goTo = (f: () => void) => big ? () => { setMapOpen(false); f() } : undefined
    const hit = big ? { cursor: 'pointer' as const } : undefined
    const txt = (x: number, y: number, t: string, o: { size?: number; fill?: string } = {}) => big && <text x={x} y={y} textAnchor="middle" fontSize={o.size ?? 30} fontWeight={800} fill={o.fill ?? '#1f2a5c'} stroke="#ffffff" strokeWidth={7} paintOrder="stroke" style={{ pointerEvents: 'none' }}>{t}</text>
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-full w-full" role="img" aria-label="도시 전체 지도">
        <rect width={W} height={H} rx={big ? 24 : 60} fill="#bfe8c8" />
        <g fill="#f3e9cf">
          <rect x="30" y="208" width={W - 60} height="96" rx="40" /><rect x="30" y="498" width={W - 60} height="80" rx="38" />
          <rect x="352" y="208" width="96" height="370" rx="30" /><rect x="752" y="208" width="96" height="370" rx="30" />
          <ellipse cx="600" cy="640" rx="190" ry="100" />
          {GAME_ROADS.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx="30" />)}
        </g>
        <rect x={OX_O.x} y={OX_O.y} width={OX_O.w} height={OX_O.h} fill="#8fe3c4" /><rect x={OX_X.x} y={OX_X.y} width={OX_X.w} height={OX_X.h} fill="#ff9aa8" />
        <ellipse cx={POND.x + POND.w / 2} cy={POND.y + POND.h / 2} rx={POND.w / 2} ry={POND.h / 2} fill="#7ccdea" />
        <rect x="515" y="792" width="170" height="16" rx="8" fill="#7c6ae0" />
        {txt(600, 770, '🎮 게임 거리 입구', { size: 26, fill: '#4c3fb0' })}
        {MISSIONS.map((m) => { const b = SPOTS[m.id], open = isOpen(m.id); return (
          <g key={m.id} style={hit} onClick={goTo(() => walkThen(door(m.id), () => enter(m.id)))}>
            <rect x={b.x} y={b.y} width={BW} height={BH} rx="18" fill={open ? m.color : '#aab0c4'} stroke="#ffffff" strokeWidth={big ? 5 : 10} />
            {big && <text x={b.x + BW / 2} y={b.y + 62} textAnchor="middle" fontSize="44">{s.done[m.id] ? '✅' : open ? m.icon : '🔒'}</text>}
            {big && <text x={b.x + BW / 2} y={b.y + 108} textAnchor="middle" fontSize="27" fontWeight={900} fill="#ffffff">{b.name}</text>}
            {big && <text x={b.x + BW / 2} y={b.y + 140} textAnchor="middle" fontSize="21" fontWeight={700} fill="#ffffff">MISSION {m.no}</text>}
          </g>
        ) })}
        {SPOTS_TO_SEE.map((p) => (
          <g key={p.id} style={hit} onClick={goTo(() => walkThen({ x: p.standX, y: p.standY }, () => openSpotRef.current(p)))}>
            <circle cx={p.x} cy={p.y} r={big ? 24 : 30} fill="#ffd66b" stroke="#ffffff" strokeWidth={big ? 4 : 8} />
            {big && <text x={p.x} y={p.y + 11} textAnchor="middle" fontSize="28">{p.icon}</text>}
            {txt(p.x, p.y + 56, p.name, { size: 23 })}
          </g>
        ))}
        {NPCS.map((n) => (
          <g key={n.id} style={hit} onClick={goTo(() => walkThen({ x: n.x + 48, y: n.y + 6 }, () => { play('click'); setTalk(n) }))}>
            <circle cx={n.x} cy={n.y} r={big ? 20 : 26} fill={cp.talked.includes(n.id) ? '#3ecfae' : '#ffffff'} stroke="#1f2a5c" strokeWidth={big ? 4 : 8} />
            {big && <text x={n.x} y={n.y + 9} textAnchor="middle" fontSize="23">{n.face}</text>}
            {txt(n.x, n.y - 30, n.name, { size: 21 })}
          </g>
        ))}
        {guide && quest && <text x={quest.at.x} y={quest.at.y - (big ? 52 : 20)} textAnchor="middle" fontSize={big ? 46 : 110} style={{ pointerEvents: 'none' }}>📍</text>}
        <circle cx={pos.x} cy={pos.y} r={big ? 26 : 46} fill="#f43f5e" stroke="#ffffff" strokeWidth={big ? 7 : 16} style={{ pointerEvents: 'none' }} />
        {txt(pos.x, pos.y + 62, '나', { size: 28, fill: '#e11d48' })}
      </svg>
    )
  }
  const exploreMax = NPCS.length + SPOTS_TO_SEE.length
  const padBtn = (x: number, y: number, label: string, aria: string) => (
    <button aria-label={aria} className="flex h-12 w-12 items-center justify-center rounded-2xl border-0 bg-navy-900/70 text-xl text-white active:bg-mint-600"
      style={{ touchAction: 'none', userSelect: 'none' }}
      onPointerDown={(e) => { e.preventDefault(); pad.current = { x, y } }} onPointerUp={() => { pad.current = { x: 0, y: 0 } }}
      onPointerLeave={() => { pad.current = { x: 0, y: 0 } }} onPointerCancel={() => { pad.current = { x: 0, y: 0 } }}>{label}</button>
  )
  const next = MISSIONS.find((m) => !s.done[m.id] && isOpen(m.id))
  const nearM = near ? MISSIONS.find((m) => m.id === near)! : null
  // 화면 높이가 낮으면(가로로 든 휴대폰) 동작 버튼을 맨 윗줄에 넣어 방향 버튼과 겹치지 않게 한다
  const low = vh < 560
  const emotes = <>
            <button aria-pressed={runOn} title="달리기 켜기/끄기 (Shift 키를 누르고 있어도 달려요)" onClick={() => { const v = !runOn; setRunOn(v); runRef.current = v }} className={`h-11 rounded-2xl border-0 px-3 text-sm font-bold text-white ${runOn ? 'bg-mint-600' : 'bg-navy-900/70'}`}>🏃 달리기</button>
            {([['wave', '👋', '손 흔들어 인사하기 (1 키)'], ['dance', '💃', '기뻐서 춤추기 (2 키)'], ['jump', '🤸', '신나게 점프하기 (3 키)']] as ['wave' | 'dance' | 'jump', string, string][]).map(([n, t, aria]) => (
              <button key={n} aria-label={aria} title={aria} onClick={() => { emoteRef.current = n }} className="flex h-11 w-11 items-center justify-center rounded-2xl border-0 bg-navy-900/70 text-xl active:bg-mint-600">{t}</button>
            ))}
  </>

  return (
    <div>
      <div ref={box} className={full ? 'fixed inset-0 z-[45] overflow-hidden' : 'relative w-full overflow-hidden rounded-3xl shadow-xl'} style={{ height: full ? '100dvh' : boxH, background: '#bfe6c4', touchAction: 'manipulation' }}>
        {three && inside ? (
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center font-bold text-navy-700">🚪 들어가는 중…</div>}>
            {(() => { const m = MISSIONS.find((x) => x.id === inside)!; return (
              <Room3D key={inside} title={SPOTS[inside].name} no={m.no} color={m.color} icon={m.icon} items={ROOMS[inside]} char={s.profile?.char ?? 'boy'} name={s.profile?.name ?? ''} pad={pad}
                onExit={() => { setFromRoom(null); setInside(null) }}
                onChoose={(i) => { const it = ROOMS[inside][i]; setStart(inside, { step: it.step, find: it.find }); setFromRoom(inside); toast(`${it.icon} ${it.label} 시작!`); go(inside) }} />
            ) })()}
          </Suspense>
        ) : three ? (
          <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center font-bold text-navy-700">🏙️ 도시를 불러오는 중…</div>}>
            <City3D posRef={posRef} char={s.profile?.char ?? 'boy'} name={s.profile?.name ?? ''} far={far} goal={guide && quest ? quest.at : null} yawRef={yawRef} spinRef={spinRef} tiltRef={tiltRef} zoomRef={zoomRef} runRef={runRef} emoteRef={emoteRef} onPick={pick3d} onFail={() => { toast('이 기기에서는 3D 화면을 열 수 없어 2D 지도로 보여 드려요'); onNo3D?.() }}
              buildings={MISSIONS.map((m) => ({ id: m.id, x: SPOTS[m.id].x, y: SPOTS[m.id].y, w: BW, h: BH, name: SPOTS[m.id].name, no: m.no, color: m.color, icon: m.icon, open: isOpen(m.id), done: !!s.done[m.id] }))}
              npcs={NPCS.map((n) => ({ id: n.id, name: n.name, face: n.face, x: n.x, y: n.y, done: cp.talked.includes(n.id), model: n.model }))}
              spots={SPOTS_TO_SEE.map((p) => { const game = (GAME_IDS as readonly string[]).includes(p.id); return { id: p.id, name: p.name, icon: p.icon, x: p.x, y: p.y, game: game || p.id === 'arcade', done: game ? gameDone(p.id) : cp.seen.includes(p.id) } })}
              coins={COINS.filter((c) => !cp.coins.includes(c.id))} />
          </Suspense>
        ) : (
        <div onClick={walkTo} style={{ width: W, height: H, transform: `scale(${scale}) translate(${-camX}px, ${-camY}px)`, transformOrigin: 'top left', position: 'absolute', cursor: 'pointer' }} aria-label="캠퍼스 지도. 누른 곳으로 캐릭터가 걸어갑니다">
          <svg width={W} height={H} className="absolute inset-0" aria-hidden>
            <defs>
              <linearGradient id="grass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c9efcc" /><stop offset="1" stopColor="#a9dfc0" /></linearGradient>
              <radialGradient id="tree" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#8fe6b0" /><stop offset="1" stopColor="#3ea877" /></radialGradient>
              <radialGradient id="water" cx="40%" cy="30%" r="90%"><stop offset="0" stopColor="#c9f1fb" /><stop offset="1" stopColor="#7ccdea" /></radialGradient>
            </defs>
            <rect width={W} height={H} fill="url(#grass)" />
            {/* 길 */}
            <g fill="#f3e9cf" stroke="#e6d8b4" strokeWidth="3">
              <rect x="30" y="208" width={W - 60} height="96" rx="40" />
              <rect x="30" y="498" width={W - 60} height="80" rx="38" />
              <rect x="352" y="208" width="96" height="370" rx="30" />
              <rect x="752" y="208" width="96" height="370" rx="30" />
              <ellipse cx="600" cy="640" rx="170" ry="100" />
            </g>
            <g fill="#f3e9cf"><rect x="356" y="212" width="88" height="362" /><rect x="756" y="212" width="88" height="362" /><rect x="470" y="540" width="260" height="60" /></g>
            {/* 게임 거리 */}
            <g fill="#f3e9cf" stroke="#e6d8b4" strokeWidth="3">{GAME_ROADS.map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="30" />)}</g>
            <g fill="#f3e9cf">{GAME_ROADS.map(([x, y, w, h]) => <rect key={`${x}-${y}`} x={x + 4} y={y + 4} width={w - 8} height={h - 8} rx="26" />)}</g>
            <rect x={OX_FIELD.x} y={OX_FIELD.y} width={OX_FIELD.w} height={OX_FIELD.h} rx="34" fill="#fffaf0" stroke="#e6d8b4" strokeWidth="4" />
            <rect x={OX_O.x} y={OX_O.y} width={OX_O.w} height={OX_O.h} rx="24" fill="#bff0dc" stroke="#3ecfae" strokeWidth="5" />
            <rect x={OX_X.x} y={OX_X.y} width={OX_X.w} height={OX_X.h} rx="24" fill="#ffd3d8" stroke="#f43f5e" strokeWidth="5" />
            <text x={OX_O.x + OX_O.w / 2} y={OX_O.y + 122} textAnchor="middle" fontSize="110" fontWeight="900" fill="#1fa883">O</text>
            <text x={OX_X.x + OX_X.w / 2} y={OX_X.y + 122} textAnchor="middle" fontSize="110" fontWeight="900" fill="#e11d48">X</text>
            <text x="600" y="792" textAnchor="middle" fontSize="26" fontWeight="900" fill="#1f2a5c" opacity=".55">🎮 게임 거리</text>
            {/* 운동장 */}
            <rect x="60" y="610" width="270" height="120" rx="60" fill="#f2a98a" stroke="#fff" strokeWidth="5" />
            <rect x="110" y="640" width="170" height="60" rx="30" fill="#8ed6a0" stroke="#fff" strokeWidth="4" />
            {/* 연못 */}
            <ellipse cx={POND.x + POND.w / 2} cy={POND.y + POND.h / 2} rx={POND.w / 2 + 6} ry={POND.h / 2 + 6} fill="#e6d8b4" />
            <ellipse cx={POND.x + POND.w / 2} cy={POND.y + POND.h / 2} rx={POND.w / 2} ry={POND.h / 2} fill="url(#water)" />
            <ellipse cx={POND.x + 70} cy={POND.y + 40} rx="16" ry="9" fill="#6cc48c" /><ellipse cx={POND.x + 130} cy={POND.y + 66} rx="12" ry="7" fill="#6cc48c" />
            {/* 분수 */}
            <ellipse cx="600" cy="648" rx="46" ry="28" fill="#e6e9f6" stroke="#a4aedb" strokeWidth="4" />
            <ellipse cx="600" cy="646" rx="34" ry="19" fill="url(#water)" />
            <circle cx="600" cy="628" r="9" fill="#fff" opacity=".9" /><circle cx="588" cy="636" r="5" fill="#fff" opacity=".8" /><circle cx="612" cy="636" r="5" fill="#fff" opacity=".8" />
            {/* 나무 */}
            {[[40, 24], [380, 60], [420, 140], [780, 70], [820, 150], [1160, 30], [44, 300], [1160, 300], [380, 380], [820, 400], [420, 450], [1150, 560], [360, 700], [820, 700], [36, 580], ...GAME_TREES].map(([x, y], i) => (
              <g key={i}><ellipse cx={x} cy={y + 30} rx="20" ry="7" fill="#161e45" opacity=".12" /><rect x={x - 4} y={y + 10} width="8" height="20" rx="3" fill="#a9785a" /><circle cx={x} cy={y} r="22" fill="url(#tree)" /></g>
            ))}
          </svg>

          {/* 건물 */}
          {MISSIONS.map((m) => {
            const b = SPOTS[m.id], open = isOpen(m.id), done = s.done[m.id], here = near === m.id
            return (
              <div key={m.id} className="absolute" style={{ left: b.x, top: b.y, width: BW, height: BH + 40 }}>
                <div className="absolute inset-x-2 bottom-8 h-3 rounded-full bg-navy-950/15" />
                <div className={`absolute inset-x-0 top-0 overflow-hidden rounded-3xl transition ${here ? 'ring-4 ring-white' : ''}`} style={{ height: BH, background: '#fffaf0', boxShadow: 'inset 0 -10px 16px rgba(31,42,92,.10), 0 10px 0 -3px rgba(31,42,92,.18)', filter: open ? undefined : 'grayscale(.75)' }}>
                  <div className="flex h-14 items-center gap-2 px-3 text-white" style={{ background: `linear-gradient(160deg, ${m.color}, ${m.color}cc)`, boxShadow: 'inset 0 -6px 10px rgba(0,0,0,.12)' }}>
                    <span className="text-3xl">{open ? m.icon : '🔒'}</span>
                    <span className="leading-tight"><span className="block text-[11px] font-black tracking-widest opacity-90">MISSION {m.no}</span><span className="block text-[17px] font-black" style={{ textShadow: '0 1px 2px rgba(0,0,0,.25)' }}>{b.name}</span></span>
                  </div>
                  <div className="flex justify-around px-4 pt-3">{[0, 1, 2, 3].map((i) => <span key={i} className="h-7 w-8 rounded-md" style={{ background: i % 2 ? '#dcf7f0' : '#eeeafd', boxShadow: 'inset 0 -3px 0 rgba(31,42,92,.12)' }} />)}</div>
                  <div className="absolute bottom-0 left-1/2 h-14 w-12 -translate-x-1/2 rounded-t-2xl" style={{ background: m.color, boxShadow: 'inset 0 -4px 8px rgba(0,0,0,.2)' }}><span className="absolute right-1.5 top-7 h-2 w-2 rounded-full bg-white" /></div>
                  <span className={`absolute bottom-2 right-2 rounded-full px-2 py-0.5 text-[12px] font-black ${done ? 'bg-mint-500 text-navy-950' : open ? 'bg-navy-800 text-white' : 'bg-navy-100 text-navy-500'}`}>{done ? '완료 ✓' : open ? '도전!' : '잠김'}</span>
                  <span className="absolute bottom-2 left-2 text-[11px] font-bold text-navy-500">{m.title}</span>
                </div>
                <div className="absolute left-1/2 h-6 w-16 -translate-x-1/2 rounded-b-xl" style={{ top: BH, background: '#f3e9cf' }} />
              </div>
            )
          })}

          {/* 살펴볼 장소 */}
          {SPOTS_TO_SEE.filter((p) => !['fountain', 'pond'].includes(p.id)).map((p) => (
            <div key={p.id} className="pointer-events-none absolute text-center" style={{ left: p.x - 30, top: p.y - 34, width: 60 }}>
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-2xl shadow-md" style={{ border: '3px solid #a9785a' }}>{p.icon}</div>
            </div>
          ))}
          {SPOTS_TO_SEE.map((p) => (
            <div key={p.id} className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-black" style={{ left: p.x, top: p.y + (p.id === 'pond' ? -64 : p.id === 'fountain' ? -52 : -56), background: cp.seen.includes(p.id) ? 'rgba(255,255,255,.8)' : '#ffd66b', color: '#1f2a5c' }}>
              {(GAME_IDS as readonly string[]).includes(p.id) ? (gameDone(p.id) ? '✓ ' : '🎮 ') : cp.seen.includes(p.id) ? '✓ ' : '🔍 '}{p.name}
            </div>
          ))}

          {/* 별 조각 */}
          {COINS.filter((c) => !cp.coins.includes(c.id)).map((c) => (
            <div key={c.id} className="anim-float pointer-events-none absolute text-2xl" style={{ left: c.x - 14, top: c.y - 30, filter: 'drop-shadow(0 3px 2px rgba(31,42,92,.3))' }}>⭐</div>
          ))}

          {/* 캠퍼스에서 만나는 사람들 */}
          {NPCS.map((n) => {
            const done = cp.talked.includes(n.id), here = nearNpc?.id === n.id
            return (
              <div key={n.id} className="pointer-events-none absolute text-center" style={{ left: n.x - 45, top: n.y - 62, width: 90 }}>
                <span className={`absolute left-1/2 top-[-14px] ml-3 flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-black shadow ${done ? 'bg-mint-500 text-navy-950' : 'anim-float bg-white text-rose-500'}`}>{done ? '✓' : '!'}</span>
                <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-3xl shadow-md ${here ? 'ring-4 ring-mint-500' : ''}`}>{n.face}</div>
                <div className="mx-auto mt-0.5 w-fit whitespace-nowrap rounded-full bg-white/85 px-1.5 text-[11px] font-black text-navy-800">{n.name}</div>
              </div>
            )
          })}

          {/* 안내 로봇 */}
          <div className="pointer-events-none absolute" style={{ left: 690, top: 548 }}>
            <div className="absolute -top-14 left-10 w-56 rounded-2xl bg-white px-3 py-2 text-[13px] font-bold leading-snug shadow-lg">
              {next ? <>다음 미션은 <b style={{ color: next.color }}>{SPOTS[next.id].name}</b>! 가는 길에 사람들한테 말도 걸어 봐.</> : explored < exploreMax ? <>미션 완료! 아직 못 만난 사람이 있어 👀</> : <>캠퍼스를 전부 탐험했어! 정말 멋져 👏</>}
            </div>
            <Character id={s.profile?.char === 'robot' ? 'girl' : 'robot'} size={44} level={4} className="anim-float" />
            <div className="-mt-1 text-center text-[11px] font-black text-navy-700">안내 도우미</div>
          </div>

          {/* 길 안내: 목적지 표시와 방향 화살표 */}
          {guide && quest && <>
            <div className="anim-float pointer-events-none absolute z-10 text-3xl" style={{ left: quest.at.x - 15, top: quest.at.y - 92 }}>📍</div>
            {Math.hypot(quest.at.x - pos.x, quest.at.y - pos.y) > 90 && (
              <div className="pointer-events-none absolute z-10 text-2xl font-black text-amber-500" style={{ left: pos.x - 12 + Math.cos(Math.atan2(quest.at.y - pos.y, quest.at.x - pos.x)) * 46, top: pos.y - 44 + Math.sin(Math.atan2(quest.at.y - pos.y, quest.at.x - pos.x)) * 46, transform: `rotate(${Math.atan2(quest.at.y - pos.y, quest.at.x - pos.x)}rad)`, textShadow: '0 0 4px #fff, 0 0 4px #fff' }}>➤</div>
            )}
          </>}

          {/* 나의 캐릭터 */}
          <div className="pointer-events-none absolute z-10" style={{ left: pos.x - 26, top: pos.y - 66, width: 52 }}>
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy-900/85 px-2 py-0.5 text-[11px] font-black text-white">{s.profile?.name}</div>
            <div className="absolute bottom-0 left-1/2 h-2.5 w-9 -translate-x-1/2 rounded-full bg-navy-950/25" />
            <div style={{ transform: left ? 'scaleX(-1)' : undefined }}><Character id={s.profile?.char ?? 'boy'} size={52} level={levelOf(xp).lv} className={walking ? 'anim-walk' : ''} /></div>
          </div>
        </div>
        )}
        {three && !inside && (
          <div className="absolute bottom-3 right-3 grid grid-cols-2 gap-1">
            {([[zoomRef, 1, '＋', '확대 (가까이 보기)'], [zoomRef, -1, '－', '축소 (멀리 보기)'], [tiltRef, 1, '⤒', '시선을 위로 올리기 (낮은 눈높이)'], [tiltRef, -1, '⤓', '시선을 아래로 내리기 (위에서 내려다보기)'], [spinRef, 1, '⟲', '시점을 왼쪽으로 돌리기'], [spinRef, -1, '⟳', '시점을 오른쪽으로 돌리기']] as [typeof spinRef, number, string, string][]).map(([ref, d, t, aria]) => (
              <button key={t} aria-label={aria} title={aria} className="flex h-11 w-11 items-center justify-center rounded-2xl border-0 bg-navy-900/70 text-2xl text-white active:bg-mint-600" style={{ touchAction: 'none', userSelect: 'none' }}
                onPointerDown={(e) => { e.preventDefault(); ref.current = d }} onPointerUp={() => { ref.current = 0 }} onPointerLeave={() => { ref.current = 0 }} onPointerCancel={() => { ref.current = 0 }}>{t}</button>
            ))}
          </div>
        )}

        {/* 조작 버튼 */}
        <div className="absolute bottom-3 left-3 hidden grid-cols-3 gap-1 [@media(pointer:coarse)]:grid">
          <span />{padBtn(0, -1, '▲', '위로')}<span />
          {padBtn(-1, 0, '◀', '왼쪽으로')}<span />{padBtn(1, 0, '▶', '오른쪽으로')}
          <span />{padBtn(0, 1, '▼', '아래로')}<span />
        </div>
        {/* 위쪽 버튼 묶음: 위에서부터 차례로 놓여서, 화면이 좁거나 낮아도 서로 겹치지 않는다 */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-col gap-1.5 [&_button]:pointer-events-auto">
          <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
            {three && !inside && <button onClick={() => { play('click'); setFar(!far) }} aria-label={far ? '가까이 보기' : '멀리 보기'} title={far ? '가까이 보기' : '멀리 보기'} className="rounded-full border-0 bg-white/85 px-2 py-1 text-xs sm:px-3 font-bold text-navy-700">{far ? '🔍' : '🔭'}<span className="hidden sm:inline">{far ? ' 가까이' : ' 멀리'}</span></button>}
            {three && !inside && <button onClick={() => { play('click'); setMapOpen(true) }} aria-label="도시 전체 지도 보기" title="도시 전체 지도 보기" className="rounded-full border-0 bg-white/85 px-2 py-1 text-xs sm:px-3 font-bold text-navy-700">🗺️<span className="hidden sm:inline"> 지도</span></button>}
            {three && !inside && <button aria-pressed={emoOpen} aria-label="동작 버튼 열기/닫기" title="달리기·인사·춤·점프" onClick={() => { play('click'); setEmoOpen(!emoOpen) }} className={`rounded-full border-0 px-2 py-1 text-xs sm:px-3 font-bold ${emoOpen || runOn ? 'bg-mint-500 text-navy-950' : 'bg-white/85 text-navy-700'}`}>😀<span className="hidden sm:inline"> 동작</span></button>}
            {!inside && <div className="ml-auto rounded-full bg-white/85 px-2 py-1 text-xs sm:px-3 font-bold text-navy-700">🧭 {explored}/{exploreMax}<span className="hidden min-[430px]:inline"> · ⭐ {cp.coins.length}/{COINS.length}</span></div>}
            {touch && !wide && <button onClick={() => { play('click'); turnWide() }} title="화면을 가로로 눕혀 크게 보기" className="rounded-full border-0 bg-mint-500 px-2 py-1 text-xs sm:px-3 font-black text-navy-950">🔄 가로</button>}
            <button onClick={() => { play('click'); toggleFull() }} aria-pressed={full} aria-label={full ? '전체 화면 끝내기' : '전체 화면으로 보기'} title={full ? '전체 화면 끝내기' : '전체 화면으로 보기'} className="rounded-full border-0 bg-navy-900/80 px-2 py-1 text-xs sm:px-3 font-bold text-white">{full ? '✕' : '⛶'}<span className="hidden sm:inline">{full ? ' 끝내기' : ' 전체 화면'}</span></button>
          </div>
          {ox && (
            <div className="clay anim-rise pointer-events-auto mx-auto w-full max-w-xl p-3 text-center" role="status">
              <div className="text-xs font-black text-navy-500">🏃 OX 달리기 · {ox.i + 1} / {ox.qs.length}</div>
              <div className="mt-0.5 text-lg font-black leading-snug">{ox.qs[ox.i].q}</div>
              {ox.phase === 'ask' ? (
                <div className="mt-1 text-sm font-bold">맞으면 <span className="text-mint-600">O 칸(왼쪽)</span>, 틀리면 <span className="text-rose-500">X 칸(오른쪽)</span>으로 걸어가요 · 남은 시간 <b className="text-xl">{ox.t}</b>초</div>
              ) : (
                <>
                  <div className="mt-1 text-sm"><b className={ox.chosen !== null && (ox.chosen === 'O') === ox.qs[ox.i].a ? 'text-mint-600' : 'text-rose-500'}>{ox.chosen === null ? '칸 안에 들어가지 못했어요.' : (ox.chosen === 'O') === ox.qs[ox.i].a ? '정답!' : '아쉬워요.'}</b> 정답은 <b>{ox.qs[ox.i].a ? 'O' : 'X'}</b> — {ox.qs[ox.i].ex}</div>
                  <div className="mt-2 flex justify-center gap-2"><button className="btn btn-sm btn-mint" onClick={oxNext}>{ox.i + 1 < ox.qs.length ? '다음 문제 ▶' : '결과 보기'}</button><button className="btn btn-sm btn-ghost" onClick={() => setOx(null)}>그만하기</button></div>
                </>
              )}
            </div>
          )}
          {!inside && !ox && (
            <div className="flex justify-center">
              {quest ? (
                <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl bg-navy-900/85 py-1.5 pl-3 pr-1.5 text-white shadow-lg">
                  <button className="min-w-0 border-0 bg-transparent p-0 text-left text-white" onClick={() => { play('click'); walkThen(quest.at, quest.run) }} title="누르면 그곳으로 걸어가요">
                    <span className="block text-[11px] font-black text-mint-300">📍 할 일 {qi + 1} / {quests.length}</span>
                    <span className="block text-sm font-black leading-tight">{quest.text}</span>
                  </button>
                  <button aria-pressed={guide} aria-label={guide ? '길 안내 화살표 끄기' : '길 안내 화살표 켜기'} title={guide ? '길 안내 화살표 끄기' : '길 안내 화살표 켜기'} className="shrink-0 rounded-xl border-0 bg-white/15 px-2 py-1.5 text-xs font-bold text-white" onClick={() => { const v = !guide; setGuide(v); localStorage.setItem('hsq.guide', v ? 'on' : 'off') }}><span className={guide ? '' : 'opacity-40'}>➤</span></button>
                </div>
              ) : <div className="rounded-2xl bg-mint-500 px-3 py-1.5 text-sm font-black text-navy-950 shadow-lg">🎉 도시의 할 일을 모두 끝냈어요!</div>}
            </div>
          )}
          {coarse && !inside && !ox && !nearM && (nearNpc || nearSpot) && (
            <button onClick={act} className="btn btn-mint anim-pop self-center whitespace-nowrap px-4 py-2 text-base">
              {nearNpc ? `💬 ${nearNpc.name}에게 말 걸기` : (GAME_IDS as readonly string[]).includes(nearSpot!.id) ? `🎮 ${nearSpot!.name} 하기` : `🔍 ${nearSpot!.name} 살펴보기`}
            </button>
          )}
          {coarse && !inside && !ox && nearM && (
            <button onClick={() => enter(near!)} className="btn anim-pop self-center whitespace-nowrap px-4 py-2 text-base" style={{ background: isOpen(near!) ? 'var(--color-mint-500)' : '#e6e9f6', color: '#0f1533' }}>
              {isOpen(near!) ? `🚪 ${SPOTS[near!].name} 들어가기` : `🔒 ${SPOTS[near!].name} (잠김)`}
            </button>
          )}
          {three && !inside && emoOpen && <div className="flex flex-wrap items-center gap-1 self-start">{emotes}</div>}
        </div>
        {!coarse && !inside && !ox && !nearM && (nearNpc || nearSpot) && (
          <button onClick={act} className="btn btn-mint anim-pop absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-5 py-3 text-lg">
            {nearNpc ? `💬 ${nearNpc.name}에게 말 걸기` : (GAME_IDS as readonly string[]).includes(nearSpot!.id) ? `🎮 ${nearSpot!.name} 하기` : `🔍 ${nearSpot!.name} 살펴보기`}
          </button>
        )}
        {!coarse && !inside && !ox && nearM && (
          <button onClick={() => enter(near!)} className="btn anim-pop absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-5 py-3 text-lg" style={{ background: isOpen(near!) ? 'var(--color-mint-500)' : '#e6e9f6', color: '#0f1533' }}>
            {isOpen(near!) ? `🚪 ${SPOTS[near!].name} 들어가기` : `🔒 ${SPOTS[near!].name} (잠김)`}
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap justify-end gap-1.5">
        <button className="chip" onClick={() => { play('click'); setHelpOpen(true) }}>❓ 조작법</button>
        <button className="chip" onClick={() => { play('click'); setNoteOpen(true) }}>📒 탐험 수첩 {explored}/{exploreMax}</button>
      </div>

      {helpOpen && (
        <Modal onClose={() => setHelpOpen(false)}>
          <h3 className="text-center text-xl font-black">❓ 조작법</h3>
          <dl className="mt-3 grid gap-2 text-sm">
            {([
              ['🚶 이동', '방향키 또는 W·A·S·D · 가고 싶은 곳·사람·건물 누르기 · 화면의 방향 버튼'],
              ['💬 말 걸기·살펴보기·입장', '가까이 가서 Enter 키 또는 화면에 뜨는 버튼'],
              ...(three ? [
                ['👀 시점 돌리기', '화면 끌기 · Q·E 키(좌우) · R·F 키(위아래) · 오른쪽 아래 버튼'],
                ['🔍 확대·축소', '마우스 휠 · 두 손가락 벌리기 · Z·X 키 · ＋－ 버튼'],
                ['😀 동작', '😀 버튼을 누르면 달리기·인사·춤·점프 (Shift, 1·2·3 키)'],
              ] : []),
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-ivory p-2.5"><dt className="font-black">{k}</dt><dd className="mt-0.5 text-navy-500">{v}</dd></div>
            ))}
          </dl>
          <button className="btn btn-navy mt-4 w-full" onClick={() => setHelpOpen(false)}>닫기</button>
        </Modal>
      )}
      {noteOpen && (
        <Modal wide onClose={() => setNoteOpen(false)}>
          <h3 className="text-center text-xl font-black">📒 캠퍼스 탐험 수첩</h3>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-sm font-bold sm:grid-cols-4">
            <span className="rounded-2xl bg-navy-100 p-2">만난 사람<br />{cp.talked.length}/{NPCS.length}</span>
            <span className="rounded-2xl bg-navy-100 p-2">살펴본 곳<br />{cp.seen.length}/{SPOTS_TO_SEE.length}</span>
            <span className="rounded-2xl bg-navy-100 p-2">거리 게임<br />{GAME_IDS.filter(gameDone).length}/{GAME_IDS.length}</span>
            <span className="rounded-2xl bg-navy-100 p-2">별 조각<br />{cp.coins.length}/{COINS.length}</span>
          </div>
        <p className="mt-2 text-sm text-navy-500">이름을 누르면 그곳으로 걸어가요. 사람들과 이야기하면 고등학교 생활의 힌트를 얻을 수 있어요. (순서도, 정답 수도 상관없어요)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {NPCS.map((n) => {
            const done = cp.talked.includes(n.id)
            return <button key={n.id} onClick={() => { setNoteOpen(false); walkThen({ x: n.x + 48, y: n.y + 6 }, () => { play('click'); setTalk(n) }) }} className={`rounded-full border-0 px-3 py-1.5 text-sm font-bold ${done ? 'bg-mint-100 text-navy-800' : 'bg-white text-navy-800 shadow'}`}>{done ? '✓' : n.face} {n.name} <span className="font-normal text-navy-500">· {n.where}</span></button>
          })}
          {SPOTS_TO_SEE.map((p) => {
            const done = cp.seen.includes(p.id)
            const isGame = (GAME_IDS as readonly string[]).includes(p.id), fin = isGame ? gameDone(p.id) : done
            return <button key={p.id} onClick={() => { setNoteOpen(false); walkThen({ x: p.standX, y: p.standY }, () => openSpotRef.current(p)) }} className={`rounded-full border-0 px-3 py-1.5 text-sm font-bold ${fin ? 'bg-mint-100 text-navy-800' : 'bg-white text-navy-800 shadow'}`}>{fin ? '✓' : p.icon} {p.name} <span className="font-normal text-navy-500">· {p.where}</span></button>
          })}
        </div>
          <button className="btn btn-navy mt-4 w-full" onClick={() => setNoteOpen(false)}>닫기</button>
        </Modal>
      )}

      {mapOpen && (
        <Modal wide onClose={() => setMapOpen(false)}>
          <h3 className="text-center text-xl font-black">🗺️ 도시 전체 지도</h3>
          <p className="mt-1 text-center text-sm text-navy-500">가고 싶은 건물·사람·장소를 누르면 그곳으로 걸어가요. <b className="text-rose-500">빨간 점</b>이 나, 📍가 지금 할 일이에요.</p>
          <div className="mx-auto mt-2 w-full max-w-[25rem]">{cityMap(true)}</div>
          <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs font-bold text-navy-700">
            <span>🟦 건물(미션)</span><span>🟡 살펴볼 곳·게임</span><span>⚪ 말 걸 사람 (🟢 만남)</span><span>🔴 나</span>
          </div>
          <button className="btn btn-navy mt-3 w-full" onClick={() => setMapOpen(false)}>닫기</button>
        </Modal>
      )}
      {talk && <NpcTalk npc={talk} done={cp.talked.includes(talk.id)} onCorrect={() => talked(talk.id)} onClose={() => setTalk(null)} />}
      {look && (
        <Modal wide={look.id === 'arcade'} onClose={() => setLook(null)}>
          {look.id !== 'arcade' && <><div className="text-center text-5xl">{look.icon}</div>
          <h3 className="mt-1 text-center text-2xl font-black">{look.name}</h3></>}
          {look.id === 'fountain' && (
            <div className="mt-3">
              <p>분수 앞에서 다짐을 하나 적어 볼까요? <b>고등학교에 가면 꼭 해 보고 싶은 것</b>을 써 보세요.</p>
              <textarea className="field mt-2" rows={3} maxLength={80} placeholder="예: 동아리에서 직접 만든 작품 발표하기" value={cp.wish} onChange={(e) => set((x) => ({ ...x, campus: { ...x.campus, wish: e.target.value } }))} />
              <p className="mt-1 text-xs text-navy-500">적은 내용은 이 기기에만 저장되고, 「나의 설계 게시판」에서 다시 볼 수 있어요.</p>
            </div>
          )}
          {look.id === 'pond' && (
            <div className="mt-3">
              <p>고등학교에서는 과목을 골라 듣다 보니 수업이 없는 <b>공강 시간</b>이 생길 수 있어요. 나라면 그 시간에 무엇을 할까요? (정답은 없어요)</p>
              <div className="mt-2 grid gap-2">{FREE_TIME.map((f) => (
                <button key={f} aria-pressed={cp.free === f} onClick={() => { play('ok'); set((x) => ({ ...x, campus: { ...x.campus, free: f } })) }} className={`rounded-2xl border-4 px-3 py-2 text-left font-bold ${cp.free === f ? 'border-mint-500 bg-mint-100' : 'border-navy-100 bg-white'}`}>{f}</button>
              ))}</div>
              <p className="mt-2 text-xs text-navy-500">공강 시간을 어떻게 운영하는지는 학교마다 달라요.</p>
            </div>
          )}
          {look.id === 'board' && (
            <dl className="mt-3 space-y-2 text-[0.95rem]">
              <div><dt className="font-black">🎯 희망 진로</dt><dd>{[s.m4.job, s.m4.major].filter(Boolean).join(' · ') || s.m2.jobText || '아직 정하지 않았어요 (진로 상담실, 학점 설계 센터에서 적어요)'}</dd></div>
              <div><dt className="font-black">⭐ 관심 과목</dt><dd>{Object.keys(s.m3.favs).join(', ') || '아직 없어요 (과목 도서관에서 즐겨찾기를 담아요)'}</dd></div>
              <div><dt className="font-black">📐 고른 선택 과목</dt><dd>{s.m4.picks.length ? `${s.m4.picks.length}과목을 골랐어요` : '아직 없어요 (학점 설계 센터에서 골라요)'}</dd></div>
              <div><dt className="font-black">⛲ 분수 앞의 다짐</dt><dd>{cp.wish || '아직 없어요 (중앙 광장 분수에서 적어요)'}</dd></div>
              <div><dt className="font-black">🪷 공강 시간 계획</dt><dd>{cp.free || '아직 없어요 (연못 쉼터에서 골라요)'}</dd></div>
            </dl>
          )}
          {look.id === 'ox' && (
            <div className="mt-3">
              <p>화면에 OX 문제가 나오면 <b>{OX_TIME}초 안에</b> 맞다고 생각하는 칸으로 직접 걸어가요. 왼쪽 초록 칸이 <b>O</b>, 오른쪽 빨간 칸이 <b>X</b>예요. 모두 5문제이고, 틀려도 괜찮아요.</p>
              <button className="btn btn-mint mt-3 w-full text-lg" onClick={startOx}>🏃 시작!</button>
            </div>
          )}
          {look.id === 'calc' && <MiniQuiz key="calc" intro="학점을 계산해 보는 게임이에요. 1학점은 한 학기에 수업 16회, 졸업에는 192학점이 필요해요." make={calcRounds} done={gameDone('calc')} onDone={() => award('campus:game:calc', CAMPUS_XP.game)} />}
          {look.id === 'sort' && <MiniQuiz key="sort" intro="과목 이름을 보고 어떤 유형의 과목인지 맞혀 보세요. 과목 도서관에서 본 카드를 떠올려 봐요." make={sortRounds} done={gameDone('sort')} onDone={() => award('campus:game:sort', CAMPUS_XP.game)} />}
          {look.id === 'arcade' && <Arcade />}
          {look.id === 'trophy' && (
            <div className="mt-3">
              <div className="grid grid-cols-3 gap-2">{MISSIONS.map((m) => {
                const got = s.badges.includes(m.badge)
                return <div key={m.id} className={`rounded-2xl p-2 text-center ${got ? 'bg-mint-100' : 'bg-navy-100 opacity-60'}`}><div className={`text-3xl ${got ? '' : 'grayscale'}`}>{m.badgeIcon}</div><div className="text-xs font-bold">{m.badge}</div></div>
              })}</div>
              <p className="mt-3 text-center font-bold">배지 {s.badges.length}/6 · 만난 사람 {cp.talked.length}/{NPCS.length} · 거리 게임 {GAME_IDS.filter(gameDone).length}/{GAME_IDS.length} · 별 조각 {cp.coins.length}/{COINS.length}</p>
              <p className="mt-1 text-center text-xs text-navy-500">배지는 미션을 끝낼 때마다 하나씩 받아요. 친구와 비교하는 점수가 아니에요.</p>
            </div>
          )}
          <button className="btn btn-navy mt-4 w-full" onClick={() => setLook(null)}>닫기</button>
        </Modal>
      )}
    </div>
  )
}

/** 캠퍼스에서 만난 사람과의 대화: 이야기를 듣고 한 문제를 풀어 본다 (틀려도 다시 고를 수 있다) */
function NpcTalk({ npc, done, onCorrect, onClose }: { npc: Npc; done: boolean; onCorrect: () => void; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [wrong, setWrong] = useState<number[]>([])
  const [ok, setOk] = useState(false)
  // 질문 10개 가운데 하나를 고른다. 바로 전에 나온 질문은 피하고, 보기 순서도 섞는다
  const draw = () => {
    const pool: Round[] = [{ q: npc.q, options: npc.options, a: npc.a, ex: npc.ex }, ...npc.more]
    const key = `hsq.npc.last.${npc.id}`, last = Number(sessionStorage.getItem(key) ?? -1)
    let n = Math.floor(Math.random() * pool.length)
    if (pool.length > 1 && n === last) n = (n + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length
    sessionStorage.setItem(key, String(n))
    const r = pool[n], order = r.options.map((_, k) => k).sort(() => Math.random() - 0.5)
    return { q: r.q, options: order.map((k) => r.options[k]), a: order.indexOf(r.a), ex: r.ex }
  }
  const [cur, setCur] = useState(draw)
  const another = () => { play('click'); setCur(draw()); setWrong([]); setOk(false) }
  const asking = i >= npc.lines.length
  const pick = (k: number) => {
    if (k === cur.a) { play('ok'); setOk(true); onCorrect() }
    else { play('no'); setWrong((w) => [...w, k]) }
  }
  return (
    <Modal onClose={onClose}>
      <div className="flex items-center gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-ivory text-4xl">{npc.face}</span>
        <div><div className="text-xl font-black">{npc.name}</div><div className="text-sm text-navy-500">{npc.where}{done && !ok ? ' · 이미 이야기한 사람이에요' : ''}</div></div>
      </div>
      {!asking ? (
        <>
          <p className="anim-rise mt-3 rounded-2xl bg-ivory p-4 text-lg font-bold leading-relaxed" key={i}>“{npc.lines[i]}”</p>
          <div className="mt-3 flex items-center justify-between"><span className="text-sm text-navy-500">{i + 1} / {npc.lines.length + 1}</span><button className="btn btn-mint" autoFocus onClick={() => { play('click'); setI(i + 1) }}>다음 ▶</button></div>
        </>
      ) : (
        <>
          <p className="mt-3 rounded-2xl bg-ivory p-4 text-lg font-bold leading-relaxed">“{cur.q}”</p>
          <div className="mt-2 grid gap-2">{cur.options.map((o, k) => {
            const right = ok && k === cur.a, bad = wrong.includes(k)
            return <button key={o} disabled={ok || bad} onClick={() => pick(k)} className={`rounded-2xl border-4 px-3 py-2 text-left font-bold ${right ? 'border-mint-500 bg-mint-100' : bad ? 'border-navy-100 bg-navy-100 text-navy-500 line-through' : 'border-navy-100 bg-white'}`}>{right ? '✓ ' : ''}{o}</button>
          })}</div>
          {!ok && wrong.length > 0 && <p className="mt-2 text-sm font-bold text-rose-500">괜찮아요, 다시 골라 보세요!</p>}
          {ok && <p className="anim-rise mt-2 rounded-2xl bg-mint-100 p-3 text-[0.95rem]"><b>맞아요!</b> {cur.ex}{!done && <b> (+{CAMPUS_XP.npc} XP)</b>}</p>}
          {ok && <button className="btn btn-mint mt-3 w-full" onClick={another}>🔄 다른 질문도 풀어 볼래요</button>}
          <button className={`btn ${ok ? 'mt-2 btn-navy' : 'mt-3 btn-ghost'} w-full`} onClick={onClose}>{ok ? '고마워요! 👋' : '나중에 다시 올게요'}</button>
        </>
      )}
    </Modal>
  )
}

/** 게임방에서 하는 문제 풀이 게임 (틀려도 다시 고를 수 있고, 끝까지 풀면 완료) */
function MiniQuiz({ intro, make, done, onDone }: { intro: string; make: () => Round[]; done: boolean; onDone: () => void }) {
  const [rounds, setRounds] = useState(make)
  const [i, setI] = useState(-1)
  const [wrong, setWrong] = useState<number[]>([])
  const [ok, setOk] = useState(false)
  const [first, setFirst] = useState(0)
  if (i < 0) return (
    <div className="mt-3">
      <p>{intro}</p>
      <p className="mt-1 text-sm text-navy-500">모두 {rounds.length}문제예요. 틀리면 다시 고를 수 있어요.{done ? ' (이미 한 번 완료했어요. 다시 해도 좋아요!)' : ''}</p>
      <button className="btn btn-mint mt-3 w-full text-lg" onClick={() => { play('ok'); setI(0) }}>🎮 시작!</button>
    </div>
  )
  if (i >= rounds.length) return (
    <div className="mt-3 text-center">
      <div className="text-5xl">🎉</div>
      <p className="mt-1 text-lg font-black">게임 완료!</p>
      <p className="text-sm text-navy-500">한 번에 맞힌 문제 {first} / {rounds.length}{!done ? ` · +${CAMPUS_XP.game} XP` : ''}</p>
      <button className="btn btn-ghost mt-3 w-full" onClick={() => { setRounds(make()); setI(0); setWrong([]); setOk(false); setFirst(0) }}>🔁 새 문제로 다시 하기</button>
    </div>
  )
  const r = rounds[i]
  const pick = (k: number) => {
    if (k === r.a) { play('ok'); setOk(true); if (!wrong.length) setFirst(first + 1) }
    else { play('no'); setWrong([...wrong, k]) }
  }
  const next = () => { play('click'); if (i + 1 >= rounds.length) onDone(); setI(i + 1); setWrong([]); setOk(false) }
  return (
    <div className="mt-3">
      <div className="text-sm font-bold text-navy-500">{i + 1} / {rounds.length}</div>
      <p className="mt-1 rounded-2xl bg-ivory p-3 text-lg font-bold leading-snug">{r.q}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">{r.options.map((o, k) => {
        const right = ok && k === r.a, bad = wrong.includes(k)
        return <button key={k} disabled={ok || bad} onClick={() => pick(k)} className={`rounded-2xl border-4 px-3 py-2.5 text-lg font-black ${right ? 'border-mint-500 bg-mint-100' : bad ? 'border-navy-100 bg-navy-100 text-navy-500 line-through' : 'border-navy-100 bg-white'}`}>{o}</button>
      })}</div>
      {!ok && wrong.length > 0 && <p className="mt-2 text-sm font-bold text-rose-500">다시 골라 보세요!</p>}
      {ok && <><p className="anim-rise mt-2 rounded-2xl bg-mint-100 p-3 text-[0.95rem]"><b>맞아요!</b> {r.ex}</p><button className="btn btn-mint mt-2 w-full" autoFocus onClick={next}>{i + 1 < rounds.length ? '다음 문제 ▶' : '결과 보기'}</button></>}
    </div>
  )
}
