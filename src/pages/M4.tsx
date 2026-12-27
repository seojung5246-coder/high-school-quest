import { useStartScroll } from '../lib/start'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { Bar, Check, MissionShell, Modal, Notice } from '../components/ui'
import { areaColor } from '../data/curriculum'
import { subjectByName } from '../data/subjects'
import { SCHOOL_TYPES, schoolTypeInfo } from '../data/presets'
import { SubjectDetail } from '../components/SubjectDetail'
import { TYPES, topTypes } from '../data/career'
import { checkPlan } from '../lib/plan'
import { useDragDrop } from '../lib/drag'
import { play } from '../lib/sound'
import type { Course } from '../types'

export default function M4() {
  useStartScroll('m4')
  const { s, set, a, rawA, award, complete, toast } = useStore()
  const cur = a.curriculum
  const base = rawA.curriculum
  const baseKey = base.schoolType ?? 'general'
  const curKey = cur.schoolType ?? 'general'
  const typeInfo = schoolTypeInfo(curKey)
  const options = rawA.allowTypeChoice === false ? [] : [baseKey, ...SCHOOL_TYPES.map((t) => t.key as string).filter((k) => k !== baseKey)]
  const tagName = cur.tagRule?.label ?? ''
  const m = s.m4
  const [grade, setGrade] = useState<1 | 2 | 3>(2)
  const [info, setInfo] = useState<Course | null>(null)
  const tops = topTypes(s.m2.result, 2)
  const chk = useMemo(() => checkPlan(cur, m.picks), [cur, m.picks])
  const upd = (patch: Partial<typeof m>) => set((p) => ({ ...p, m4: { ...p.m4, ...patch } }))
  const byId = (id: string) => cur.courses.find((c) => c.id === id)
  const chosen = cur.courses.filter((c) => !c.required && m.picks.includes(c.id))
  const reasonCount = chosen.filter((c) => (m.reasons[c.id] ?? '').trim().length >= 2).length
  const needReasons = Math.min(cur.minReasons, Math.max(chosen.length, 1))
  const goalOk = m.job.trim().length > 0 && m.major.trim().length > 0
  const ready = goalOk && chk.groupsOk && chk.totalOk && chk.semOk && chk.tagOk && reasonCount >= needReasons
  const chooseType = (key: string) => {
    if (key === curKey) return
    if (m.picks.length && !confirm('학교 유형을 바꾸면 지금까지 고른 과목과 시간표가 지워져요. 바꿀까요?')) return
    play('ok')
    set((p) => ({ ...p, m4: { ...p.m4, schoolType: key === baseKey ? '' : key, picks: [], reasons: {}, confirmed: false }, m5: { tables: {} } }))
    toast(`${schoolTypeInfo(key).icon} ${schoolTypeInfo(key).label} 예시로 바꿨어요`)
  }
  const majorHints = tops.flatMap((t) => TYPES[t].majors)

  const add = (id: string, zoneGroup?: string) => {
    const c = byId(id)
    if (!c || c.required) return
    if (zoneGroup && c.group !== zoneGroup) { play('no'); toast('이 과목은 다른 학기(또는 다른 선택 그룹)의 과목이에요'); return }
    if (m.picks.includes(id)) return
    const gr = cur.groups.find((g) => g.id === c.group)
    if (!gr) { play('no'); toast('선택 그룹이 지정되지 않은 과목이에요. 강사용 화면에서 확인해 주세요'); return }
    const taken = cur.courses.filter((x) => x.required || m.picks.includes(x.id))
    if (taken.some((x) => x.name === c.name)) { play('no'); toast(`「${c.name}」은(는) 이미 선택한 과목이에요 (중복 선택 불가)`); return }
    const cnt = cur.courses.filter((x) => x.group === gr.id && m.picks.includes(x.id)).length
    if (cnt >= gr.pick) { play('no'); toast(`${gr.name}은(는) ${gr.pick}과목까지 고를 수 있어요. 먼저 하나를 빼 주세요`); return }
    play('ok')
    upd({ picks: [...m.picks, id] })
  }
  const remove = (id: string) => { if (m.picks.includes(id)) { play('click'); upd({ picks: m.picks.filter((x) => x !== id) }) } }
  const dd = useDragDrop((payload, zone) => {
    if (zone.startsWith('g:')) add(payload, zone.slice(2))
    else if (zone.startsWith('pool:')) remove(payload)
  })

  const Card = ({ c, picked }: { c: Course; picked: boolean }) => {
    const col = areaColor(c.area)
    const rel = subjectByName(c.name)?.t.some((t) => tops.includes(t))
    return (
      <div {...dd.bind(c.id, { onTap: () => (picked ? setInfo(c) : add(c.id)) })}
        className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-bold shadow-sm" style={{ background: col.bg, color: col.fg, borderLeft: `6px solid ${col.dot}`, touchAction: 'none', userSelect: 'none', cursor: 'grab' }}>
        <span className="min-w-0 flex-1"><span className="block truncate text-[0.95rem]">{rel && '✨ '}{c.name}</span><span className="text-xs font-normal opacity-80">{c.area} · {c.type} · {c.credits}학점{c.major && tagName ? ` · ★${tagName}` : ''}</span></span>
        <button data-nodrag className="h-7 w-7 shrink-0 rounded-full border-0 bg-white/70 text-xs" onClick={() => setInfo(c)} aria-label={`${c.name} 자세히`}>ⓘ</button>
        {picked && <button data-nodrag className="h-7 w-7 shrink-0 rounded-full border-0 bg-white/70 text-xs font-black" onClick={() => remove(c.id)} aria-label={`${c.name} 빼기`}>✕</button>}
      </div>
    )
  }

  const Semester = ({ sem }: { sem: 1 | 2 }) => {
    const all = cur.courses.filter((c) => c.grade === grade && c.sem === sem)
    const req = all.filter((c) => c.required)
    const groups = cur.groups.filter((g) => g.grade === grade && g.sem === sem)
    const ps = chk.perSem.find((p) => p.g === grade && p.s === sem)!
    return (
      <section className="clay p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-black">{grade}학년 {sem}학기</h3>
          <span className={`rounded-full px-3 py-1 text-sm font-black ${ps.over ? 'bg-rose-100 text-rose-700' : 'bg-navy-100'}`}>교과 {ps.subject} + 창체 {cur.changchePerSem} = {ps.total}학점</span>
        </div>
        <div className="mt-3 text-sm font-black text-navy-500">🔒 필수 과목 (학교 지정 · {req.reduce((x, c) => x + c.credits, 0)}학점)</div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {req.map((c) => <button key={c.id} onClick={() => setInfo(c)} className="rounded-full border-0 px-3 py-1 text-sm font-bold" style={{ background: areaColor(c.area).bg, color: areaColor(c.area).fg }}>{c.major && tagName ? '★ ' : ''}{c.name} <span className="font-normal">{c.credits}</span></button>)}
          {req.length === 0 && <span className="text-sm text-navy-500">없음</span>}
        </div>
        {groups.length === 0 && <p className="mt-3 rounded-xl bg-ivory p-3 text-sm">이 학기는 모두가 함께 배우는 과목으로 구성돼 있어요. 선택은 다른 학년에서 해요.</p>}
        {groups.map((g) => {
          const inG = all.filter((c) => c.group === g.id && !c.required)
          const picked = inG.filter((c) => m.picks.includes(c.id))
          const rest = inG.filter((c) => !m.picks.includes(c.id))
          const ok = picked.length === g.pick
          return (
            <div key={g.id} className="mt-4">
              <div className="flex items-center justify-between text-sm font-black"><span>🎯 {g.name} — {g.pick}과목 선택</span><span className={`rounded-full px-2 py-0.5 ${ok ? 'bg-mint-500 text-navy-950' : 'bg-amber-100 text-amber-800'}`}>{picked.length} / {g.pick}{ok && ' ✓'}</span></div>
              <div {...dd.zone(`g:${g.id}`)} className="mt-1.5 grid min-h-16 gap-1.5 rounded-2xl border-2 border-dashed border-navy-300 bg-ivory p-2 sm:grid-cols-2">
                {picked.map((c) => <Card key={c.id} c={c} picked />)}
                {picked.length < g.pick && <div className="flex items-center justify-center rounded-xl p-2 text-sm text-navy-500">여기에 과목 카드를 끌어다 놓거나, 아래 카드를 눌러요</div>}
              </div>
              <div {...dd.zone(`pool:${g.id}`)} className="mt-1.5 grid gap-1.5 rounded-2xl p-1 sm:grid-cols-2">{rest.map((c) => <Card key={c.id} c={c} picked={false} />)}</div>
            </div>
          )
        })}
      </section>
    )
  }

  return (
    <MissionShell id="m4">
      {cur.isExample
        ? <Notice tone="warn">📌 지금 보이는 편제표는 <b>{typeInfo.label} 예시 교육과정</b>({cur.schoolName})이에요. 실제 고등학교의 과목, 학점, 선택 조건은 학교마다 달라요.</Notice>
        : <Notice tone="mint">🏫 <b>{cur.schoolName}</b>의 교육과정 편제표를 바탕으로 한 설계 화면이에요.</Notice>}

      {options.length > 1 && (
        <section className="clay mt-4 p-4">
          <h3 className="text-xl font-black">🏫 어떤 고등학교를 설계해 볼까요?</h3>
          <p className="text-sm text-navy-500">고등학교는 유형에 따라 배우는 과목과 기준이 달라요. 유형을 골라 3년 과목을 설계해 보세요. (모두 가상의 예시 학교예요)</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{options.map((k) => {
            const t = schoolTypeInfo(k), on = k === curKey, mine = k === baseKey && !base.isExample
            return (
              <button key={k} aria-pressed={on} onClick={() => chooseType(k)} className={`rounded-2xl border-4 p-3 text-left transition ${on ? 'border-mint-500 bg-mint-100' : 'border-navy-100 bg-white'}`}>
                <span className="text-3xl">{t.icon}</span>
                <span className="mt-1 block font-black leading-tight">{mine ? base.schoolName : t.label}</span>
                <span className="mt-1 block text-xs text-navy-500">{mine ? '선생님이 넣은 실제 편제표' : t.school}</span>
              </button>
            )
          })}</div>
          <div className="anim-rise mt-3 rounded-2xl bg-ivory p-3 text-sm">
            <b className="text-base">{typeInfo.icon} {typeInfo.label}</b>
            <p className="mt-1">{typeInfo.summary}</p>
            <ul className="mt-1.5 space-y-0.5">{typeInfo.facts.map((f) => <li key={f}>✔️ {f}</li>)}</ul>
            <p className="mt-1.5 text-navy-500">※ {typeInfo.note}</p>
          </div>
        </section>
      )}

      <section className="clay mt-4 p-4">
        <h3 className="text-xl font-black">1. 희망 진로 설정</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <label className="font-bold">희망 직업<input className="field mt-1" value={m.job} maxLength={20} placeholder="예: 간호사" onChange={(e) => upd({ job: e.target.value })} onBlur={() => goalOk && award('m4:goal', 20)} /></label>
          <label className="font-bold">희망 학과<input className="field mt-1" list="major-hints" value={m.major} maxLength={20} placeholder="예: 간호학과" onChange={(e) => upd({ major: e.target.value })} onBlur={() => goalOk && award('m4:goal', 20)} />
            <datalist id="major-hints">{majorHints.map((x) => <option key={x} value={x} />)}</datalist></label>
        </div>
        {tops.length > 0 && <p className="mt-2 text-sm text-navy-500">나의 관심 유형: {tops.map((t) => `${TYPES[t].icon} ${TYPES[t].name}`).join(', ')} · ✨ 표시가 붙은 과목은 관심 유형과 관련된 과목이에요.</p>}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="mr-2 text-xl font-black">2. 과목 선택</h3>
            {([1, 2, 3] as const).map((g) => {
              const ok = chk.groups.filter((x) => x.g === g).every((x) => x.ok)
              return <button key={g} className={`chip ${grade === g ? 'on' : ''}`} onClick={() => setGrade(g)}>{g}학년 {ok ? '✓' : '•'}</button>
            })}
          </div>
          <div className="grid gap-4 xl:grid-cols-2"><Semester sem={1} /><Semester sem={2} /></div>
        </div>

        <aside className="clay h-fit p-4 lg:sticky lg:top-16">
          <h3 className="text-lg font-black">📊 실시간 학점 현황</h3>
          <div className="mt-2 flex items-end justify-between"><span className="text-sm font-bold">3년 합계</span><span className={`text-2xl font-black ${chk.totalOk ? 'text-mint-600' : ''}`}>{chk.total} <span className="text-base text-navy-500">/ {cur.gradTotal}</span></span></div>
          <Bar value={chk.total} max={cur.gradTotal} />
          <div className="mt-1 text-xs text-navy-500">교과 {chk.subjectTotal}학점 + 창의적 체험활동 {cur.changchePerSem * 6}학점</div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 text-sm">
            {chk.perSem.map((p) => <button key={`${p.g}${p.s}`} onClick={() => setGrade(p.g as 1 | 2 | 3)} className={`rounded-xl border-0 px-2 py-1.5 text-left font-bold ${p.over ? 'bg-rose-100' : 'bg-ivory'}`}>{p.g}-{p.s} <span className="float-right">{p.total}학점</span></button>)}
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            <Check ok={goalOk}>희망 직업·학과 입력</Check>
            <Check ok={chk.groupsOk}>모든 선택 그룹 채우기 ({chk.groups.filter((g) => g.ok).length} / {chk.groups.length})</Check>
            <Check ok={chk.totalOk}>졸업 학점 {cur.gradTotal}학점 이상</Check>
            <Check ok={chk.semOk}>학기당 {cur.semMax}학점 이하</Check>
            {cur.tagRule && <Check ok={chk.tagOk}>★ {cur.tagRule.label} {cur.tagRule.min}학점 이상 (지금 {chk.tagCredits}학점)</Check>}
            <Check ok={reasonCount >= needReasons}>선택 이유 {needReasons}개 이상 쓰기 ({reasonCount}개)</Check>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-sm btn-ghost" onClick={() => { const ids = cur.courses.filter((c) => c.grade === grade).map((c) => c.id); upd({ picks: m.picks.filter((id) => !ids.includes(id)) }); toast(`${grade}학년 선택을 초기화했어요`) }}>{grade}학년 초기화</button>
            <button className="btn btn-sm btn-ghost" onClick={() => { if (confirm('모든 과목 선택과 선택 이유를 지울까요?')) upd({ picks: [], reasons: {}, confirmed: false }) }}>전체 초기화</button>
          </div>
        </aside>
      </div>

      <section className="clay mt-4 p-4">
        <h3 className="text-xl font-black">3. 선택 이유 쓰기 <span className="text-sm text-navy-500">({reasonCount}개 작성)</span></h3>
        {chosen.length === 0 ? <p className="mt-2 text-navy-500">과목을 선택하면 여기에 이유를 쓸 수 있어요.</p> : (
          <div className="mt-2 grid gap-2 md:grid-cols-2">{chosen.map((c) => (
            <label key={c.id} className="rounded-xl p-2.5 text-sm font-bold" style={{ background: areaColor(c.area).bg, color: areaColor(c.area).fg }}>{c.grade}-{c.sem} · {c.name}
              <input className="field mt-1 font-normal" maxLength={60} placeholder="이 과목을 고른 이유" value={m.reasons[c.id] ?? ''} onChange={(e) => upd({ reasons: { ...m.reasons, [c.id]: e.target.value } })} /></label>
          ))}</div>
        )}
      </section>

      <button className="btn btn-mint mt-4 w-full py-3 text-lg" disabled={!ready} onClick={() => { upd({ confirmed: true }); award('m4:plan', 50); if (!s.done.m4) complete('m4'); else toast('설계를 저장했어요 ✓') }}>
        {ready ? (s.done.m4 ? '📐 수정한 설계 저장하기' : '📐 학점 설계 완료하고 배지 받기') : '오른쪽 체크 항목을 모두 채우면 완료할 수 있어요'}
      </button>

      {info && (
        <Modal wide onClose={() => setInfo(null)}>
          <div className="text-sm font-black" style={{ color: areaColor(info.area).fg }}>{info.area} · {info.grade}학년 {info.sem}학기 · {info.required ? '필수(학교 지정)' : '선택'}{info.major && tagName ? ` · ★${tagName}` : ''}</div>
          <h3 className="mb-3 text-2xl font-black">{info.name}</h3>
          <SubjectDetail name={info.name} area={info.area} type={info.type} credits={info.credits} />
          {!info.required && m.picks.includes(info.id) && (
            <label className="mt-3 block font-bold">선택 이유<textarea className="field mt-1 font-normal" rows={2} maxLength={60} value={m.reasons[info.id] ?? ''} onChange={(e) => upd({ reasons: { ...m.reasons, [info.id]: e.target.value } })} /></label>
          )}
          <div className="mt-4 flex gap-2">
            {!info.required && (m.picks.includes(info.id)
              ? <button className="btn btn-ghost flex-1" onClick={() => { remove(info.id); setInfo(null) }}>선택에서 빼기</button>
              : <button className="btn btn-mint flex-1" onClick={() => { add(info.id); setInfo(null) }}>이 과목 선택하기</button>)}
            <button className="btn btn-navy flex-1" onClick={() => setInfo(null)}>닫기</button>
          </div>
        </Modal>
      )}
    </MissionShell>
  )
}
