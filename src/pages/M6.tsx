import { startStep } from '../lib/start'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../store'
import { Check, MissionShell, Notice } from '../components/ui'
import { Character } from '../components/Character'
import { MISSIONS, levelOf } from '../data/guide'
import { TYPES, JOBS, topTypes } from '../data/career'
import { areaColor } from '../data/curriculum'
import { schoolTypeInfo } from '../data/presets'
import { semKey } from '../lib/plan'
import { DAYS, FREE, tilesFor } from './M5'
import { downloadPdf, downloadPng, printNode } from '../lib/export'

const W = 1123, H = 794 // A4 가로 (96dpi)

/** 고정 크기 결과물을 화면 너비에 맞게 축소해서 보여 주는 틀 */
function Fit({ children, nodeRef }: { children: ReactNode; nodeRef: React.RefObject<HTMLDivElement> }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={box} className="w-full overflow-hidden rounded-2xl shadow-xl" style={{ height: H * scale }}>
      <div ref={nodeRef} style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left', background: '#fff' }}>{children}</div>
    </div>
  )
}

function Box({ title, color, children, className = '' }: { title: string; color: string; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl bg-white ${className}`} style={{ border: `2px solid ${color}` }}>
      <div className="px-3 py-1 text-[13px] font-black text-white" style={{ background: color }}>{title}</div>
      <div className="p-2.5 text-[13px] leading-snug">{children}</div>
    </div>
  )
}

export default function M6() {
  const { s, set, a, xp, award, complete, toast } = useStore()
  const m = s.m6, p = s.profile!
  const [tab, setTab] = useState(() => startStep('m6', 0))
  const [busy, setBusy] = useState(false)
  const planRef = useRef<HTMLDivElement>(null)
  const certRef = useRef<HTMLDivElement>(null)
  const upd = (patch: Partial<typeof m>) => set((x) => ({ ...x, m6: { ...x.m6, ...patch } }))
  const setArr = (k: 'strengths' | 'goals', i: number, v: string) => { const arr = [...m[k]]; arr[i] = v; upd({ [k]: arr } as any) }

  const tops = topTypes(s.m2.result, 2)
  const job = s.m4.job || s.m2.jobText || JOBS.filter((j) => s.m2.jobs.includes(j.id)).map((j) => j.label).join(', ')
  const major = s.m4.major || s.m3.comboMajor
  const favs = Object.keys(s.m3.favs)
  const chosen = a.curriculum.courses.filter((c) => !c.required && s.m4.picks.includes(c.id))
  const withReason = [...chosen].sort((x, y) => Number(!!s.m4.reasons[y.id]?.trim()) - Number(!!s.m4.reasons[x.id]?.trim())).slice(0, 6)
  const formOk = m.strengths.every((x) => x.trim()) && m.goals.every((x) => x.trim()) && m.plan.trim().length > 0 && m.cheer.trim().length > 0
  const lv = levelOf(xp).lv
  const today = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
  const fileBase = `고등학교생활설계서_${p.name}`

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try { await fn(); toast('저장했어요 ✓') } catch { toast('저장에 실패했어요. 다시 시도해 주세요') }
    setBusy(false)
  }
  const Exports = ({ node, name }: { node: React.RefObject<HTMLDivElement>; name: string }) => (
    <div className="mt-3 flex flex-wrap gap-2">
      <button className="btn btn-navy" disabled={busy} onClick={() => node.current && run(() => downloadPng(node.current!, name, W, H))}>🖼️ PNG 저장</button>
      <button className="btn btn-lav" disabled={busy} onClick={() => node.current && run(() => downloadPdf(node.current!, name, W, H))}>📄 PDF 저장</button>
      <button className="btn btn-ghost" disabled={busy} onClick={() => node.current && printNode(node.current)}>🖨️ 인쇄</button>
      {busy && <span className="self-center text-sm text-navy-500">만드는 중…</span>}
    </div>
  )

  const MiniTable = ({ sem }: { sem: number }) => {
    const table = s.m5.tables[semKey(m.grade, sem)] ?? {}
    const tiles = tilesFor(a, s.m4.picks, m.grade, sem)
    const P = a.timetable.periods
    const ch = Math.floor(315 / P) - 2
    return (
      <div className="flex-1">
        <div className="mb-0.5 text-center text-[12px] font-black">{m.grade}학년 {sem}학기</div>
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${DAYS.length}, minmax(0, 1fr))` }}>
          {DAYS.map((d) => <div key={d} className="rounded-sm bg-[#1f2a5c] text-center text-[10px] font-bold text-white">{d}</div>)}
          {Array.from({ length: P }, (_, i) => i + 1).map((pp) => DAYS.map((_, d) => {
            const token = table[`${d}-${pp}`]
            const t = token === FREE ? { name: '공강', area: '공강' } : tiles.find((x) => x.token === token)
            const col = t ? areaColor(t.area) : null
            return <div key={`${d}-${pp}`} className="flex items-center justify-center overflow-hidden rounded-[4px] px-[1px] text-center text-[10px] font-bold leading-[1.15]" style={{ height: ch, background: col?.bg ?? '#f4f5f9', color: col?.fg ?? '#a3a9b8' }}><span className="line-clamp-3">{t ? t.name : ''}</span></div>
          }))}
        </div>
      </div>
    )
  }

  return (
    <MissionShell id="m6" steps={['설계서 작성', '설계서 미리보기·저장', '수료증']} step={tab} onStep={setTab}>
      {tab === 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="clay p-5">
            <h3 className="text-xl font-black">💪 나의 강점 3가지</h3>
            {m.strengths.map((v, i) => <input key={i} className="field mt-2" maxLength={24} placeholder={['예: 끝까지 해내는 끈기', '예: 친구 이야기를 잘 들어 줌', '예: 새로운 것에 대한 호기심'][i]} value={v} onChange={(e) => setArr('strengths', i, e.target.value)} />)}
            <h3 className="mt-5 text-xl font-black">🎯 고등학교 생활 목표 3가지</h3>
            {m.goals.map((v, i) => <input key={i} className="field mt-2" maxLength={30} placeholder={['예: 관심 분야 동아리 활동하기', '예: 한 달에 책 두 권 읽기', '예: 선택 과목 수업에 적극 참여하기'][i]} value={v} onChange={(e) => setArr('goals', i, e.target.value)} />)}
          </section>
          <section className="clay p-5">
            <h3 className="text-xl font-black">🗒️ 실천 계획</h3>
            <textarea className="field mt-2" rows={4} maxLength={140} placeholder="목표를 이루기 위해 지금부터 할 수 있는 일을 적어 보세요." value={m.plan} onChange={(e) => upd({ plan: e.target.value })} />
            <h3 className="mt-5 text-xl font-black">💌 나에게 보내는 응원 메시지</h3>
            <textarea className="field mt-2" rows={3} maxLength={100} placeholder="고등학생이 된 나에게 한마디!" value={m.cheer} onChange={(e) => upd({ cheer: e.target.value })} />
            <h3 className="mt-5 text-xl font-black">🗓️ 설계서에 넣을 시간표 학년</h3>
            <div className="mt-2 flex gap-2">{[1, 2, 3].map((g) => <button key={g} className={`chip ${m.grade === g ? 'on' : ''}`} onClick={() => upd({ grade: g })}>{g}학년</button>)}</div>
          </section>
          <section className="clay p-5 lg:col-span-2">
            <h3 className="text-xl font-black">앞선 미션에서 가져오는 내용</h3>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              <Check ok={tops.length > 0}>나의 진로 유형 (MISSION 02)</Check>
              <Check ok={!!job && !!major}>희망 직업·학과 (MISSION 04)</Check>
              <Check ok={favs.length > 0}>관심 있는 과목 (MISSION 03)</Check>
              <Check ok={chosen.length > 0}>선택 과목과 선택 이유 (MISSION 04)</Check>
              <Check ok={Object.keys(s.m5.tables[semKey(m.grade, 1)] ?? {}).length > 0}>{m.grade}학년 1학기 시간표 (MISSION 05)</Check>
              <Check ok={Object.keys(s.m5.tables[semKey(m.grade, 2)] ?? {}).length > 0}>{m.grade}학년 2학기 시간표 (MISSION 05)</Check>
            </ul>
            <p className="mt-2 text-sm text-navy-500">비어 있는 항목은 해당 미션에서 활동하면 자동으로 채워져요.</p>
            <button className="btn btn-mint mt-4 w-full py-3 text-lg" disabled={!formOk} onClick={() => { award('m6:form', 60); setTab(1); window.scrollTo(0, 0) }}>{formOk ? '설계서 미리보기 →' : '강점·목표·실천 계획·응원 메시지를 모두 적어 주세요'}</button>
          </section>
        </div>
      )}

      {tab === 1 && (
        <>
          <Fit nodeRef={planRef}>
            <div className="flex h-full flex-col" style={{ background: '#fbf7ee', color: '#161e45', fontFamily: 'inherit' }}>
              <div className="relative flex items-center gap-4 px-7" style={{ height: 124, background: 'linear-gradient(120deg,#1f2a5c 0%,#2c3a7a 55%,#7c6ae0 100%)', color: '#fff' }}>
                <div className="rounded-3xl bg-white/15 px-2 pt-1"><Character id={p.char} size={96} level={lv} /></div>
                <div className="flex-1">
                  <div className="text-[13px] font-bold tracking-[0.25em] text-[#8fe6d0]">HIGH SCHOOL QUEST · 나의 고등학교, 내가 설계한다!</div>
                  <div className="text-[34px] font-black leading-tight">{p.name}의 고등학교 생활 설계서</div>
                  <div className="text-[14px] text-[#e6e9f6]">{[p.school, p.grade].filter(Boolean).join(' · ')} · 작성일 {today}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-bold text-[#c6bbf7]">획득 배지</div>
                  <div className="mt-1 flex gap-1.5">{MISSIONS.map((x) => <span key={x.id} title={x.badge} className="flex h-10 w-10 items-center justify-center rounded-xl text-[22px]" style={{ background: s.badges.includes(x.badge) ? '#fff' : 'rgba(255,255,255,.15)', opacity: s.badges.includes(x.badge) ? 1 : 0.35 }}>{x.badgeIcon}</span>)}</div>
                  <div className="mt-1 text-[11px] text-[#e6e9f6]">Lv.{lv} · {xp} XP</div>
                </div>
              </div>
              <div className="grid flex-1 gap-3 p-4" style={{ gridTemplateColumns: '270px 1fr 300px' }}>
                <div className="flex flex-col gap-3">
                  <Box title="🧭 나의 진로" color="#7c6ae0">
                    <div className="flex flex-wrap gap-1">{tops.length ? tops.map((t) => <span key={t} className="rounded-full px-2.5 py-0.5 text-[12px] font-black text-white" style={{ background: TYPES[t].color }}>{TYPES[t].icon} {TYPES[t].name}</span>) : <span className="text-[#a3a9b8]">진로 유형 미작성</span>}</div>
                    <div className="mt-1.5"><b>희망 직업</b> {job || '—'}</div>
                    <div><b>희망 학과</b> {major || '—'}</div>
                  </Box>
                  <Box title="💪 나의 강점 3가지" color="#24b796">
                    {m.strengths.map((v, i) => <div key={i} className="mb-1 rounded-lg bg-[#dcf7f0] px-2 py-1 font-bold">{i + 1}. {v || '—'}</div>)}
                  </Box>
                  <Box title="⭐ 관심 있는 고등학교 과목" color="#f0b541" className="flex-1">
                    {favs.length ? favs.slice(0, 7).map((n) => <div key={n} className="mb-1 rounded-lg bg-[#fef3c7] px-2 py-1"><b>{n}</b>{s.m3.favs[n]?.trim() && <div className="truncate text-[11px] text-[#78350f]">{s.m3.favs[n]}</div>}</div>) : <span className="text-[#a3a9b8]">—</span>}
                  </Box>
                </div>
                <div className="flex flex-col gap-3">
                  <Box title="📐 선택 과목과 선택 이유" color="#5b8def">
                    {withReason.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-1">{withReason.map((c) => (
                      <div key={c.id} className="overflow-hidden"><b style={{ color: areaColor(c.area).fg }}>● {c.name}</b> <span className="text-[10px] text-[#5565b0]">{c.grade}-{c.sem}</span><div className="truncate text-[11px] text-[#2c3a7a]">{s.m4.reasons[c.id]?.trim() || '선택 이유 미작성'}</div></div>
                    ))}</div> : <span className="text-[#a3a9b8]">선택 과목 미작성</span>}
                    {chosen.length > withReason.length && <div className="mt-1 text-[10px] text-[#5565b0]">그 밖의 선택 과목: {chosen.filter((c) => !withReason.includes(c)).map((c) => c.name).join(', ')}</div>}
                  </Box>
                  <Box title="🗓️ 학기별 시간표 (체험용 시뮬레이션)" color="#ec6fb0" className="flex-1">
                    <div className="flex gap-3"><MiniTable sem={1} /><MiniTable sem={2} /></div>
                  </Box>
                </div>
                <div className="flex flex-col gap-3">
                  <Box title="🎯 고등학교 생활 목표 3가지" color="#f59249">
                    {m.goals.map((v, i) => <div key={i} className="mb-1 flex gap-1.5"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f59249] text-[11px] font-black text-white">{i + 1}</span><b className="text-[14px]">{v || '—'}</b></div>)}
                  </Box>
                  <Box title="🗒️ 실천 계획" color="#2fb8a6" className="flex-1"><div className="whitespace-pre-wrap text-[15px] leading-relaxed">{m.plan || '—'}</div></Box>
                  <div className="rounded-2xl p-3 text-white" style={{ background: 'linear-gradient(140deg,#7c6ae0,#1f2a5c)' }}>
                    <div className="text-[12px] font-black text-[#8fe6d0]">💌 나에게 보내는 응원 메시지</div>
                    <div className="mt-1 whitespace-pre-wrap text-[14px] font-bold leading-snug">“{m.cheer || '—'}”</div>
                  </div>
                </div>
              </div>
              <div className="flex justify-between px-5 pb-2 text-[10px] text-[#5565b0]">
                <span>{a.curriculum.isExample ? `※ 과목과 시간표는 ${schoolTypeInfo(a.curriculum.schoolType).label.split(' (')[0]} 예시 교육과정을 바탕으로 한 체험 결과이며, 실제 학교의 개설 과목·시간표와 다를 수 있습니다.` : `※ ${a.curriculum.schoolName} 교육과정을 바탕으로 한 체험 결과입니다.`}</span>
                <span>기획: 소통하는 강사 오서정</span>
              </div>
            </div>
          </Fit>
          <Exports node={planRef} name={fileBase} />
          <p className="mt-2 text-sm text-navy-500">인쇄할 때는 용지 방향을 '가로'로, '배경 그래픽'을 켜 주세요. 인쇄 창에서 'PDF로 저장'을 골라도 PDF를 만들 수 있어요.</p>
          {!formOk && <div className="mt-3"><Notice tone="warn">1단계 「설계서 작성」에서 빈 항목을 채우면 미션을 완료할 수 있어요.</Notice></div>}
          <button className="btn btn-mint mt-4 w-full py-3 text-lg" disabled={!formOk || s.done.m6} onClick={() => complete('m6')}>{s.done.m6 ? '미션 완료 ✓ — 수료증 탭에서 수료증을 받아요' : '👑 설계서 완성하고 최종 배지 받기'}</button>
        </>
      )}

      {tab === 2 && (!s.done.m6 ? <Notice tone="warn">설계서를 완성하면 수료증이 발급돼요. 2단계에서 「설계서 완성하고 최종 배지 받기」를 눌러 주세요.</Notice> : (
        <>
          <Fit nodeRef={certRef}>
            <div className="relative h-full p-6" style={{ background: 'linear-gradient(135deg,#fbf7ee,#eeeafd)', color: '#161e45' }}>
              <div className="flex h-full flex-col items-center rounded-[28px] px-12 py-8 text-center" style={{ border: '6px double #1f2a5c', background: 'rgba(255,255,255,.75)' }}>
                <div className="text-[14px] font-bold tracking-[0.4em] text-[#7c6ae0]">HIGH SCHOOL QUEST</div>
                <div className="mt-1 text-[64px] font-black tracking-[0.3em] text-[#1f2a5c]">수 료 증</div>
                <div className="mt-2 flex items-center gap-5">
                  <Character id={p.char} size={120} level={Math.max(lv, 4)} />
                  <div className="text-left">
                    <div className="text-[15px] text-[#5565b0]">{[p.school, p.grade].filter(Boolean).join(' ')}</div>
                    <div className="text-[44px] font-black leading-tight">{p.name}</div>
                    <div className="mt-1 inline-block rounded-full bg-[#1f2a5c] px-4 py-1 text-[15px] font-black text-white">👑 HIGH SCHOOL MASTER</div>
                  </div>
                </div>
                <p className="mt-5 max-w-3xl text-[20px] font-bold leading-relaxed">위 학생은 「HIGH SCHOOL QUEST – 나의 고등학교, 내가 설계한다!」 과정에 참여하여 고교학점제를 이해하고, 자신의 진로에 맞는 과목과 시간표를 스스로 설계하였기에 이 수료증을 드립니다.</p>
                <div className="mt-4 flex gap-3">{MISSIONS.map((x) => (
                  <div key={x.id} className="w-[120px] rounded-2xl px-1 py-2" style={{ background: s.badges.includes(x.badge) ? '#dcf7f0' : '#f1f2f6', opacity: s.badges.includes(x.badge) ? 1 : 0.4 }}>
                    <div className="text-[26px]">{x.badgeIcon}</div><div className="text-[11px] font-black">{x.badge}</div></div>
                ))}</div>
                <div className="mt-auto flex w-full items-end justify-between">
                  <div className="text-left text-[15px]">{today}</div>
                  <div className="text-right"><div className="text-[13px] text-[#5565b0]">기획·진행</div><div className="text-[22px] font-black">소통하는 강사 오서정</div></div>
                </div>
              </div>
            </div>
          </Fit>
          <Exports node={certRef} name={`수료증_${p.name}`} />
        </>
      ))}
    </MissionShell>
  )
}
