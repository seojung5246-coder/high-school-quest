import { useState } from 'react'
import { useStore, defaultAdmin } from '../store'
import { Notice } from '../components/ui'
import { LESSONS, MISSIONS } from '../data/guide'
import { AREAS, COURSE_TYPES, coursesToCSV, csvToCourses } from '../data/curriculum'
import { SCHOOL_TYPES, buildPreset, schoolTypeInfo, type SchoolTypeKey } from '../data/presets'
import { CHECKED, SOURCES, APPLY_NOTE } from '../data/sources'
import { checkPlan, examplePicks } from '../lib/plan'
import { downloadText, pickFile } from '../lib/export'
import type { AdminConfig, Course, Curriculum, Group, LockMode, MCQ, OXQ } from '../types'

const TABS = ['수업 가이드', '미션 잠금', '퀴즈 관리', '교육과정', '시간표 조건', '백업·초기화', '출처·확장']
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
const num = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)))
const cell = 'rounded-lg border border-navy-100 px-2 py-1.5 bg-white w-full text-sm'

function Gate({ onOk }: { onOk: () => void }) {
  const { a, go } = useStore()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const submit = () => { if (pin === a.pin) onOk(); else setErr(true) }
  return (
    <main className="mx-auto max-w-md px-3 pt-14">
      <div className="clay p-7 text-center">
        <div className="text-5xl">🧑‍🏫</div>
        <h1 className="mt-2 text-2xl font-black">강사용 화면</h1>
        <p className="mt-1 text-navy-500">강사 비밀번호(PIN)를 입력하세요. 처음 설정값은 <b>0000</b>입니다.</p>
        <input className={`field mt-4 text-center text-2xl tracking-[0.5em] ${err ? 'anim-shake border-rose-400' : ''}`} type="password" inputMode="numeric" maxLength={8} value={pin} autoFocus
          onChange={(e) => { setPin(e.target.value); setErr(false) }} onKeyDown={(e) => e.key === 'Enter' && submit()} aria-label="강사 PIN" />
        {err && <p className="mt-2 font-bold text-rose-600">PIN이 맞지 않습니다.</p>}
        <div className="mt-4 flex gap-2"><button className="btn btn-ghost flex-1" onClick={() => go('home')}>학생 화면으로</button><button className="btn btn-navy flex-1" onClick={submit}>들어가기</button></div>
        <p className="mt-3 text-xs text-navy-500">PIN은 학생의 실수를 막기 위한 간단한 잠금이며, 이 기기에만 저장됩니다.</p>
      </div>
    </main>
  )
}

export default function Admin() {
  const { rawA: a, setA, s, set, go, toast, resetStudent } = useStore()
  const [ok, setOk] = useState(() => sessionStorage.getItem('hsq.admin.ok') === '1')
  const [tab, setTab] = useState(0)
  const [qKind, setQKind] = useState<'ox' | 'mc'>('ox')
  const [fGrade, setFGrade] = useState(0)
  const [newPin, setNewPin] = useState('')
  if (!ok) return <Gate onOk={() => { sessionStorage.setItem('hsq.admin.ok', '1'); setOk(true) }} />

  const cur = a.curriculum
  const setCur = (fn: (c: Curriculum) => Curriculum) => setA((x) => ({ ...x, curriculum: fn(x.curriculum) }))
  const updCourse = (id: string, patch: Partial<Course>) => setCur((c) => ({ ...c, courses: c.courses.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  const updGroup = (id: string, patch: Partial<Group>) => setCur((c) => ({ ...c, groups: c.groups.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))
  const updOX = (id: string, patch: Partial<OXQ>) => setA((x) => ({ ...x, ox: x.ox.map((q) => (q.id === id ? { ...q, ...patch } : q)) }))
  const updMC = (id: string, patch: Partial<MCQ>) => setA((x) => ({ ...x, mc: x.mc.map((q) => (q.id === id ? { ...q, ...patch } : q)) }))
  const chk = checkPlan(cur, examplePicks(cur))
  const badGroupRefs = cur.courses.filter((c) => !c.required && !cur.groups.some((g) => g.id === c.group && g.grade === c.grade && g.sem === c.sem))
  const shown = cur.courses.filter((c) => !fGrade || c.grade === fGrade)

  const importFile = async (kind: 'json' | 'csv') => {
    try {
      const text = await pickFile(kind === 'json' ? '.json,application/json' : '.csv,text/csv')
      if (kind === 'json') {
        const v = JSON.parse(text)
        const c: Curriculum = v.curriculum ?? v
        if (!Array.isArray(c.courses) || !Array.isArray(c.groups)) throw new Error('courses, groups 항목이 필요합니다.')
        setCur((old) => ({ ...old, ...c }))
      } else {
        const courses = csvToCourses(text)
        setCur((old) => {
          const groups = [...old.groups]
          for (const c of courses) if (!c.required && c.group && !groups.some((g) => g.id === c.group)) groups.push({ id: c.group, name: `선택 ${c.group}`, grade: c.grade, sem: c.sem, pick: 1 })
          return { ...old, courses, groups: groups.filter((g) => courses.some((c) => c.group === g.id)), isExample: false }
        })
      }
      toast('교육과정을 불러왔습니다. 선택 그룹과 학점을 확인하세요')
    } catch (e) { alert(`불러오기 실패: ${(e as Error).message}`) }
  }
  const restore = async () => {
    try {
      const v = JSON.parse(await pickFile('.json,application/json')) as AdminConfig
      if (!v.curriculum || !Array.isArray(v.ox) || !Array.isArray(v.mc)) throw new Error('관리자 설정 백업 파일이 아닙니다.')
      setA(() => ({ ...defaultAdmin(), ...v }))
      toast('관리자 설정을 복원했습니다')
    } catch (e) { alert(`복원 실패: ${(e as Error).message}`) }
  }

  return (
    <main className="mx-auto max-w-6xl px-3 pb-16 pt-5">
      <div className="clay-dark flex flex-wrap items-center gap-3 p-4">
        <span className="text-3xl">🧑‍🏫</span>
        <div className="flex-1"><h1 className="text-2xl font-black">강사용 관리자 화면</h1><p className="text-sm text-navy-100">설정은 이 기기에 저장됩니다. 학생 기기마다 같은 설정을 쓰려면 「백업·초기화」에서 파일로 내보내 불러오세요.</p></div>
        <button className="btn btn-sm btn-mint" onClick={() => go('home')}>학생 화면</button>
        <button className="btn btn-sm btn-ghost" onClick={() => { sessionStorage.removeItem('hsq.admin.ok'); setOk(false) }}>잠그기</button>
      </div>
      <nav className="my-4 flex gap-2 overflow-x-auto pb-1">{TABS.map((t, i) => <button key={t} className={`chip shrink-0 ${tab === i ? 'on' : ''}`} onClick={() => setTab(i)}>{t}</button>)}</nav>

      {tab === 0 && <div className="grid gap-4">
        <Notice>6차시(45분 × 6) 운영 가이드입니다. 「이 미션 열고 이동」을 누르면 순서와 관계없이 해당 미션을 바로 열 수 있습니다.</Notice>
        {LESSONS.map((l, i) => {
          const m = MISSIONS[i]
          return (
            <section key={l.id} className="clay p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex-1 text-xl font-black">{i + 1}차시 · MISSION {m.no} {m.title} {m.icon}</h2>
                <button className="btn btn-sm btn-navy" onClick={() => { setA((x) => ({ ...x, locks: { ...x.locks, [l.id]: 'open' } })); go(l.id) }}>이 미션 열고 이동</button>
              </div>
              <div className="mt-2 font-bold">학습 목표</div>
              <ul className="list-disc pl-5">{l.goal.map((g) => <li key={g}>{g}</li>)}</ul>
              <div className="mt-3 font-bold">45분 운영 흐름</div>
              <div className="mt-1 overflow-x-auto"><table className="w-full min-w-[520px] text-sm"><tbody>
                {l.flow.map((f) => <tr key={f[0]} className="border-t border-navy-100"><td className="w-20 py-1.5 font-black">{f[0]}</td><td className="w-14 py-1.5 font-bold text-lav-600">{f[1]}</td><td className="py-1.5">{f[2]}</td></tr>)}
              </tbody></table></div>
              <div className="mt-3 font-bold">활동 안내·유의점</div>
              <ul className="list-disc pl-5 text-sm">{l.tips.map((t) => <li key={t}>{t}</li>)}<li>완료 배지: {m.badgeIcon} {m.badge}</li></ul>
            </section>
          )
        })}
      </div>}

      {tab === 1 && <section className="clay p-5">
        <h2 className="text-xl font-black">미션 잠금 및 해제</h2>
        <p className="text-navy-500">「순서대로」는 앞 미션을 완료해야 열립니다. 「항상 열기」는 바로 시작할 수 있고, 「잠금」은 완료 여부와 관계없이 닫습니다.</p>
        <div className="mt-3 grid gap-2">{MISSIONS.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-ivory p-3">
            <b className="min-w-48 flex-1">{m.icon} MISSION {m.no} {m.title}</b>
            {([['auto', '순서대로'], ['open', '항상 열기'], ['locked', '잠금']] as [LockMode, string][]).map(([v, label]) => (
              <button key={v} className={`chip ${a.locks[m.id] === v ? 'on' : ''}`} onClick={() => setA((x) => ({ ...x, locks: { ...x.locks, [m.id]: v } }))}>{label}</button>
            ))}
            <button className="btn btn-sm btn-ghost" onClick={() => go(m.id)}>이동</button>
          </div>
        ))}</div>
        <div className="mt-3 flex gap-2">
          <button className="btn btn-sm btn-navy" onClick={() => setA((x) => ({ ...x, locks: { m1: 'open', m2: 'open', m3: 'open', m4: 'open', m5: 'open', m6: 'open' } }))}>모두 열기</button>
          <button className="btn btn-sm btn-ghost" onClick={() => setA((x) => ({ ...x, locks: defaultAdmin().locks }))}>모두 순서대로</button>
        </div>
      </section>}

      {tab === 2 && <section className="clay p-5">
        <h2 className="text-xl font-black">퀴즈 제한 시간</h2>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={a.timer.enabled} onChange={(e) => setA((x) => ({ ...x, timer: { ...x.timer, enabled: e.target.checked } }))} /> 제한 시간 사용</label>
          <label className="font-bold">OX 문항당 <input type="number" className="field inline-block w-24" min={5} max={120} value={a.timer.ox} onChange={(e) => setA((x) => ({ ...x, timer: { ...x.timer, ox: num(e.target.value, 5, 120) } }))} /> 초</label>
          <label className="font-bold">객관식 문항당 <input type="number" className="field inline-block w-24" min={5} max={180} value={a.timer.mc} onChange={(e) => setA((x) => ({ ...x, timer: { ...x.timer, mc: num(e.target.value, 5, 180) } }))} /> 초</label>
        </div>
        <h2 className="mt-6 text-xl font-black">퀴즈 문제 추가·수정·삭제</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <button className={`chip ${qKind === 'ox' ? 'on' : ''}`} onClick={() => setQKind('ox')}>OX 퀴즈 ({a.ox.length})</button>
          <button className={`chip ${qKind === 'mc' ? 'on' : ''}`} onClick={() => setQKind('mc')}>객관식 퀴즈 ({a.mc.length})</button>
          <button className="btn btn-sm btn-mint ml-auto" onClick={() => qKind === 'ox'
            ? setA((x) => ({ ...x, ox: [...x.ox, { id: uid('ox'), q: '새 문제를 입력하세요', a: true, ex: '해설을 입력하세요' }] }))
            : setA((x) => ({ ...x, mc: [...x.mc, { id: uid('mc'), q: '새 문제를 입력하세요', options: ['보기 1', '보기 2', '보기 3', '보기 4'], a: 0, ex: '해설을 입력하세요' }] }))}>+ 문제 추가</button>
          <button className="btn btn-sm btn-ghost" onClick={() => { if (confirm('퀴즈를 기본 문제로 되돌릴까요?')) setA((x) => ({ ...x, ox: defaultAdmin().ox, mc: defaultAdmin().mc })) }}>기본 문제로</button>
        </div>
        <div className="mt-3 grid gap-3">
          {qKind === 'ox' && a.ox.map((q, i) => (
            <div key={q.id} className="rounded-2xl bg-ivory p-3">
              <div className="flex items-center gap-2"><b className="w-8">{i + 1}</b><input className={cell} value={q.q} onChange={(e) => updOX(q.id, { q: e.target.value })} aria-label="문제" />
                <button className={`chip ${q.a ? 'on' : ''}`} onClick={() => updOX(q.id, { a: true })}>O</button><button className={`chip ${!q.a ? 'on' : ''}`} onClick={() => updOX(q.id, { a: false })}>X</button>
                <button className="btn btn-sm btn-ghost" onClick={() => setA((x) => ({ ...x, ox: x.ox.filter((y) => y.id !== q.id) }))}>삭제</button></div>
              <input className={`${cell} mt-2`} value={q.ex} onChange={(e) => updOX(q.id, { ex: e.target.value })} placeholder="해설" aria-label="해설" />
            </div>
          ))}
          {qKind === 'mc' && a.mc.map((q, i) => (
            <div key={q.id} className="rounded-2xl bg-ivory p-3">
              <div className="flex items-center gap-2"><b className="w-8">{i + 1}</b><input className={cell} value={q.q} onChange={(e) => updMC(q.id, { q: e.target.value })} aria-label="문제" />
                <button className="btn btn-sm btn-ghost" onClick={() => setA((x) => ({ ...x, mc: x.mc.filter((y) => y.id !== q.id) }))}>삭제</button></div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">{q.options.map((o, oi) => (
                <label key={oi} className="flex items-center gap-2 text-sm"><input type="radio" name={`ans-${q.id}`} checked={q.a === oi} onChange={() => updMC(q.id, { a: oi })} aria-label={`${oi + 1}번을 정답으로`} />
                  <input className={cell} value={o} onChange={(e) => updMC(q.id, { options: q.options.map((x, xi) => (xi === oi ? e.target.value : x)) })} /></label>
              ))}</div>
              <input className={`${cell} mt-2`} value={q.ex} onChange={(e) => updMC(q.id, { ex: e.target.value })} placeholder="해설" aria-label="해설" />
              <p className="mt-1 text-xs text-navy-500">동그라미를 선택한 보기가 정답입니다.</p>
            </div>
          ))}
        </div>
      </section>}

      {tab === 3 && <div className="grid gap-4">
        {cur.isExample && <Notice tone="warn">현재 <b>예시 교육과정</b>입니다. 실제 고등학교의 편제표를 받으면 아래에서 과목명·학점·개설 학기·선택 그룹·필수 여부를 수정하고 「예시 교육과정」 체크를 해제하세요. 학교별 조건은 프로그램이 임의로 확정하지 않습니다.</Notice>}
        <section className="clay p-5">
          <h2 className="text-xl font-black">학교 유형별 예시 교육과정</h2>
          <p className="text-sm text-navy-500">아래 버튼을 누르면 지금 편제표를 그 학교 유형의 예시 교육과정으로 바꿉니다. 현재: <b>{schoolTypeInfo(cur.schoolType).label}</b> · {cur.schoolName}{cur.isExample ? ' (예시)' : ''}</p>
          <div className="mt-2 flex flex-wrap gap-2">{SCHOOL_TYPES.map((t) => (
            <button key={t.key} className="btn btn-sm btn-ghost" onClick={() => { if (confirm(`편제표를 「${t.label}」 예시 교육과정으로 바꿀까요? 지금 편제표의 수정 내용은 사라집니다.`)) setCur(() => buildPreset(t.key as SchoolTypeKey)) }}>{t.icon} {t.label}</button>
          ))}</div>
          <label className="mt-3 flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={a.allowTypeChoice !== false} onChange={(e) => setA((x) => ({ ...x, allowTypeChoice: e.target.checked }))} /> 학생이 「학점 설계 센터」에서 다른 학교 유형의 예시도 골라 볼 수 있게 하기</label>
          <p className="mt-1 text-xs text-navy-500">체크를 풀면 모든 학생이 위에서 정한 편제표 하나로만 설계합니다. 예시 교육과정은 모두 가상의 학교이며, 과목명·과목 유형·유형별 편성 기준만 2022 개정 교육과정을 따릅니다.</p>
        </section>

        <section className="clay p-5">
          <h2 className="text-xl font-black">학교 정보와 학점 조건</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="text-sm font-bold sm:col-span-2">학교명<input className="field mt-1" value={cur.schoolName} onChange={(e) => setCur((c) => ({ ...c, schoolName: e.target.value }))} /></label>
            <label className="text-sm font-bold">졸업 최소 학점<input type="number" className="field mt-1" value={cur.gradTotal} onChange={(e) => setCur((c) => ({ ...c, gradTotal: num(e.target.value, 1, 400) }))} /></label>
            <label className="text-sm font-bold">학기당 창체 학점<input type="number" className="field mt-1" value={cur.changchePerSem} onChange={(e) => setCur((c) => ({ ...c, changchePerSem: num(e.target.value, 0, 10) }))} /></label>
            <label className="text-sm font-bold">학기당 최대 학점<input type="number" className="field mt-1" value={cur.semMax} onChange={(e) => setCur((c) => ({ ...c, semMax: num(e.target.value, 1, 60) }))} /></label>
            <label className="text-sm font-bold">선택 이유 최소 개수<input type="number" className="field mt-1" value={cur.minReasons} onChange={(e) => setCur((c) => ({ ...c, minReasons: num(e.target.value, 0, 30) }))} /></label>
          </div>
          <label className="mt-3 flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5" checked={cur.isExample} onChange={(e) => setCur((c) => ({ ...c, isExample: e.target.checked }))} /> 예시 교육과정으로 표시 (학생 화면에 "예시 교육과정" 안내가 나옵니다)</label>
          <div className="mt-3 grid gap-3 rounded-2xl bg-ivory p-3 sm:grid-cols-3">
            <label className="text-sm font-bold">학교 유형<select className="field mt-1" value={cur.schoolType ?? 'general'} onChange={(e) => setCur((c) => ({ ...c, schoolType: e.target.value }))}>{SCHOOL_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
            <label className="text-sm font-bold">전공 기준 이름<input className="field mt-1" placeholder="예: 전공 관련 과목, 전문 교과" value={cur.tagRule?.label ?? ''} onChange={(e) => setCur((c) => ({ ...c, tagRule: e.target.value ? { label: e.target.value, min: c.tagRule?.min ?? 68 } : undefined }))} /></label>
            <label className="text-sm font-bold">전공 기준 최소 학점<input type="number" className="field mt-1" disabled={!cur.tagRule} value={cur.tagRule?.min ?? 0} onChange={(e) => setCur((c) => (c.tagRule ? { ...c, tagRule: { ...c.tagRule, min: num(e.target.value, 0, 174) } } : c))} /></label>
            <p className="text-xs text-navy-500 sm:col-span-3">전공 기준은 특목고(전공 관련 과목 68학점 이상)·특성화고(전문 교과 80학점 이상)처럼 특정 과목을 일정 학점 이상 들어야 하는 학교에서 씁니다. 과목 편제표의 「전공」에 체크한 과목의 학점을 더해 검사합니다. 이름을 비우면 검사하지 않습니다.</p>
          </div>
          <div className={`mt-3 rounded-2xl p-3 text-sm ${chk.totalOk && chk.semOk && chk.tagOk && !badGroupRefs.length ? 'bg-mint-100' : 'bg-rose-50'}`}>
            <b>편제표 점검</b> · 모든 선택 그룹을 채웠을 때 3년 합계 <b>{chk.total}학점</b> (교과 {chk.subjectTotal} + 창체 {cur.changchePerSem * 6}) / 졸업 기준 {cur.gradTotal}학점 {chk.totalOk ? '✓' : '✗ 부족'}
            {cur.tagRule && <div className="mt-1">{cur.tagRule.label}: 예시 선택 기준 <b>{chk.tagCredits}학점</b> / 기준 {cur.tagRule.min}학점 {chk.tagOk ? '✓' : '✗ 부족'}</div>}
            <div className="mt-1">학기별: {chk.perSem.map((p) => `${p.g}-${p.s} ${p.total}${p.over ? '(초과)' : ''}`).join(' · ')}</div>
            {badGroupRefs.length > 0 && <div className="mt-1 font-bold text-rose-700">선택 그룹이 맞지 않는 과목 {badGroupRefs.length}개: {badGroupRefs.slice(0, 5).map((c) => c.name).join(', ')} — 그룹 ID와 학년·학기를 확인하세요.</div>}
            <div className="mt-1 text-xs text-navy-500">※ 그룹 안의 과목 학점이 서로 다르면 학생 선택에 따라 합계가 달라질 수 있습니다.</div>
          </div>
        </section>

        <section className="clay p-5">
          <div className="flex flex-wrap items-center gap-2"><h2 className="flex-1 text-xl font-black">선택 그룹 (선택 조건)</h2>
            <button className="btn btn-sm btn-mint" onClick={() => setCur((c) => ({ ...c, groups: [...c.groups, { id: uid('g'), name: '새 선택 그룹', grade: 2, sem: 1, pick: 1 }] }))}>+ 그룹 추가</button></div>
          <p className="text-sm text-navy-500">학생은 각 그룹에서 정해진 수만큼 과목을 골라야 합니다. 과목의 「그룹 ID」에 아래 ID를 넣으면 연결됩니다.</p>
          <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="text-left"><th>그룹 ID</th><th>이름</th><th>학년</th><th>학기</th><th>선택 수</th><th>과목 수</th><th /></tr></thead><tbody>
            {cur.groups.map((g) => (
              <tr key={g.id} className="border-t border-navy-100">
                <td className="py-1 pr-1 font-mono text-xs">{g.id}</td>
                <td className="py-1 pr-1"><input className={cell} value={g.name} onChange={(e) => updGroup(g.id, { name: e.target.value })} /></td>
                <td className="py-1 pr-1"><select className={cell} value={g.grade} onChange={(e) => updGroup(g.id, { grade: Number(e.target.value) as 1 | 2 | 3 })}>{[1, 2, 3].map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="py-1 pr-1"><select className={cell} value={g.sem} onChange={(e) => updGroup(g.id, { sem: Number(e.target.value) as 1 | 2 })}>{[1, 2].map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="py-1 pr-1"><input type="number" min={1} className={cell} value={g.pick} onChange={(e) => updGroup(g.id, { pick: num(e.target.value, 1, 20) })} /></td>
                <td className="py-1 pr-1">{cur.courses.filter((c) => c.group === g.id).length}</td>
                <td className="py-1"><button className="btn btn-sm btn-ghost" onClick={() => { if (confirm('이 그룹을 삭제할까요? 그룹에 속한 과목은 그대로 남습니다.')) setCur((c) => ({ ...c, groups: c.groups.filter((x) => x.id !== g.id) })) }}>삭제</button></td>
              </tr>
            ))}
          </tbody></table></div>
        </section>

        <section className="clay p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-xl font-black">과목 편제표 ({cur.courses.length}과목)</h2>
            {[0, 1, 2, 3].map((g) => <button key={g} className={`chip ${fGrade === g ? 'on' : ''}`} onClick={() => setFGrade(g)}>{g ? `${g}학년` : '전체'}</button>)}
            <button className="btn btn-sm btn-mint" onClick={() => setCur((c) => ({ ...c, courses: [...c.courses, { id: uid('c'), name: '새 과목', area: '교양', type: '일반선택', credits: 3, grade: (fGrade || 2) as 1 | 2 | 3, sem: 1, required: true, group: '' }] }))}>+ 과목 추가</button>
          </div>
          <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[900px] text-sm"><thead><tr className="text-left"><th>과목명</th><th>교과 영역</th><th>과목 유형</th><th>학점</th><th>학년</th><th>학기</th><th>필수</th><th>전공</th><th>그룹 ID</th><th /></tr></thead><tbody>
            {shown.map((c) => (
              <tr key={c.id} className="border-t border-navy-100">
                <td className="py-1 pr-1"><input className={cell} value={c.name} onChange={(e) => updCourse(c.id, { name: e.target.value })} /></td>
                <td className="py-1 pr-1"><select className={cell} value={c.area} onChange={(e) => updCourse(c.id, { area: e.target.value })}>{[...new Set([...AREAS, c.area])].map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="py-1 pr-1"><select className={cell} value={c.type} onChange={(e) => updCourse(c.id, { type: e.target.value as Course['type'] })}>{COURSE_TYPES.map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="w-16 py-1 pr-1"><input type="number" min={1} className={cell} value={c.credits} onChange={(e) => updCourse(c.id, { credits: num(e.target.value, 1, 12) })} /></td>
                <td className="w-16 py-1 pr-1"><select className={cell} value={c.grade} onChange={(e) => updCourse(c.id, { grade: Number(e.target.value) as 1 | 2 | 3 })}>{[1, 2, 3].map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="w-16 py-1 pr-1"><select className={cell} value={c.sem} onChange={(e) => updCourse(c.id, { sem: Number(e.target.value) as 1 | 2 })}>{[1, 2].map((x) => <option key={x}>{x}</option>)}</select></td>
                <td className="w-12 py-1 pr-1 text-center"><input type="checkbox" className="h-5 w-5" checked={c.required} onChange={(e) => updCourse(c.id, { required: e.target.checked, group: e.target.checked ? '' : c.group })} aria-label="필수 여부" /></td>
                <td className="w-12 py-1 pr-1 text-center"><input type="checkbox" className="h-5 w-5" checked={!!c.major} onChange={(e) => updCourse(c.id, { major: e.target.checked })} aria-label="전공 관련 과목 또는 전문 교과 여부" /></td>
                <td className="py-1 pr-1"><select className={cell} disabled={c.required} value={c.group} onChange={(e) => updCourse(c.id, { group: e.target.value })}><option value="">(없음)</option>{cur.groups.filter((g) => g.grade === c.grade && g.sem === c.sem).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></td>
                <td className="py-1"><button className="btn btn-sm btn-ghost" onClick={() => setCur((x) => ({ ...x, courses: x.courses.filter((y) => y.id !== c.id) }))}>삭제</button></td>
              </tr>
            ))}
          </tbody></table></div>
        </section>

        <section className="clay p-5">
          <h2 className="text-xl font-black">교육과정 데이터 불러오기·내보내기</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-navy" onClick={() => downloadText(JSON.stringify(cur, null, 2), `교육과정_${cur.schoolName}.json`)}>JSON 내보내기</button>
            <button className="btn btn-ghost" onClick={() => importFile('json')}>JSON 불러오기</button>
            <button className="btn btn-navy" onClick={() => downloadText(coursesToCSV(cur.courses), `과목편제표_${cur.schoolName}.csv`, 'text/csv')}>CSV 내보내기 (과목)</button>
            <button className="btn btn-ghost" onClick={() => importFile('csv')}>CSV 불러오기 (과목)</button>
          </div>
          <p className="mt-2 text-sm text-navy-500">CSV 열: id, name(과목명), area(교과 영역), type(공통/일반선택/진로선택/융합선택/전문공통/전공일반/전공실무), credits(학점), grade(1~3), sem(1~2), required(Y/N), group(그룹 ID), major(전공 관련 과목·전문 교과이면 Y). 엑셀에서 편집할 수 있도록 CSV 내보내기 파일을 양식으로 쓰세요. CSV에 있는 새 그룹 ID는 선택 수 1로 자동 생성되니, 불러온 뒤 선택 수를 수정하세요.</p>
        </section>
      </div>}

      {tab === 4 && <section className="clay p-5">
        <h2 className="text-xl font-black">시간표 조건</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="font-bold">하루 교시 수<input type="number" className="field mt-1" min={5} max={9} value={a.timetable.periods} onChange={(e) => setA((x) => ({ ...x, timetable: { ...x.timetable, periods: num(e.target.value, 5, 9) } }))} /></label>
          <label className="font-bold">공강 최대 칸 수<input type="number" className="field mt-1" min={0} max={20} value={a.timetable.maxFree} onChange={(e) => setA((x) => ({ ...x, timetable: { ...x.timetable, maxFree: num(e.target.value, 0, 20) } }))} /></label>
          <label className="font-bold">같은 과목 하루 최대 시간<input type="number" className="field mt-1" min={1} max={4} value={a.timetable.maxSamePerDay} onChange={(e) => setA((x) => ({ ...x, timetable: { ...x.timetable, maxSamePerDay: num(e.target.value, 1, 4) } }))} /></label>
        </div>
        <div className="mt-3 rounded-2xl bg-ivory p-3 text-sm">
          주간 칸 수: <b>{5 * a.timetable.periods}칸</b> (월~금 × {a.timetable.periods}교시) · 학기별 주당 수업 시간: {chk.perSem.map((p) => `${p.g}-${p.s} ${p.total}시간`).join(' · ')}
          {chk.perSem.some((p) => p.total > 5 * a.timetable.periods) && <div className="mt-1 font-bold text-rose-700">수업 시간이 칸 수보다 많은 학기가 있습니다. 교시 수를 늘리거나 학점을 조정하세요.</div>}
          {chk.perSem.some((p) => 5 * a.timetable.periods - p.total > a.timetable.maxFree) && <div className="mt-1 font-bold text-rose-700">남는 칸이 공강 최대 칸 수보다 많은 학기가 있습니다. 공강 최대 칸 수를 늘려 주세요.</div>}
        </div>
        <p className="mt-2 text-sm text-navy-500">1학점 = 주당 1시간으로 배치합니다. 창의적 체험활동은 「교육과정 &gt; 학기당 창체 학점」만큼 배치됩니다.</p>
      </section>}

      {tab === 5 && <div className="grid gap-4 md:grid-cols-2">
        <section className="clay p-5">
          <h2 className="text-xl font-black">관리자 설정 백업 및 복원</h2>
          <p className="text-sm text-navy-500">퀴즈, 교육과정, 잠금, 시간표 조건을 파일 하나로 저장합니다. 학생 기기에서 같은 파일을 복원하면 설정이 똑같아집니다.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-navy" onClick={() => downloadText(JSON.stringify(a, null, 2), `HSQ_관리자설정_${new Date().toISOString().slice(0, 10)}.json`)}>설정 백업 (내보내기)</button>
            <button className="btn btn-ghost" onClick={restore}>설정 복원 (불러오기)</button>
            <button className="btn btn-ghost" onClick={() => { if (confirm('모든 관리자 설정을 처음 상태로 되돌릴까요?')) setA(() => defaultAdmin()) }}>처음 설정으로</button>
          </div>
          <h3 className="mt-5 font-black">강사 PIN 변경</h3>
          <div className="mt-1 flex gap-2"><input className="field" inputMode="numeric" maxLength={8} placeholder="새 PIN (숫자 4~8자리)" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-navy shrink-0" disabled={newPin.length < 4} onClick={() => { setA((x) => ({ ...x, pin: newPin })); setNewPin(''); toast('PIN을 변경했습니다') }}>변경</button></div>
        </section>
        <section className="clay p-5">
          <h2 className="text-xl font-black">학생 활동 데이터</h2>
          <p className="text-sm text-navy-500">이 기기에 저장된 학생: <b>{s.profile ? `${s.profile.name} (${s.profile.grade})` : '없음'}</b> · 완료 미션 {Object.values(s.done).filter(Boolean).length} / 6</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => downloadText(JSON.stringify(s, null, 2), `HSQ_학생활동_${s.profile?.name ?? '기록'}.json`)}>학생 활동 내보내기</button>
            <button className="btn btn-ghost" onClick={async () => { try { const v = JSON.parse(await pickFile('.json')); if (!v.done || !v.m1) throw new Error('학생 활동 파일이 아닙니다.'); set(() => v); toast('학생 활동을 불러왔습니다') } catch (e) { alert(`불러오기 실패: ${(e as Error).message}`) } }}>학생 활동 불러오기</button>
            <button className="btn btn-navy" onClick={() => { if (confirm('이 기기의 학생 활동 데이터를 모두 지울까요? 되돌릴 수 없습니다.')) { resetStudent(); toast('학생 활동 데이터를 초기화했습니다') } }}>학생 활동 데이터 초기화</button>
          </div>
          <p className="mt-3 text-sm text-navy-500">공용 기기는 수업이 끝나면 초기화하세요. 학생 화면에서도 새 학생이 시작할 수 있게 됩니다.</p>
        </section>
      </div>}

      {tab === 6 && <div className="grid gap-4">
        <section className="clay p-5">
          <h2 className="text-xl font-black">교육 내용의 근거 자료 (확인일 {CHECKED})</h2>
          <p className="mt-1 text-sm">{APPLY_NOTE}</p>
          <ul className="mt-3 space-y-3">{SOURCES.map((x) => (
            <li key={x.url} className="rounded-2xl bg-ivory p-3 text-sm"><b>{x.org}</b> — {x.title}<div className="text-navy-500">반영 내용: {x.used}</div><a className="break-all text-lav-600 underline" href={x.url} target="_blank" rel="noreferrer">{x.url}</a></li>
          ))}</ul>
        </section>
        <section className="clay p-5">
          <h2 className="text-xl font-black">별도 확장 기능 (서버 필요)</h2>
          <p className="mt-1">이 프로그램은 서버 없이 작동하며, 학생의 진행 상황은 <b>각 학생의 기기에서만</b> 확인할 수 있습니다.</p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            <li><b>전체 학생 결과 실시간 확인(강사 대시보드)</b>은 학생 데이터를 모으는 서버(예: Supabase, Firebase)와 개인정보 수집 동의 절차가 필요한 별도 확장 기능입니다. 현재 버전에는 포함되어 있지 않습니다.</li>
            <li>서버 없이 결과를 모으려면 학생이 저장한 설계서 PNG·PDF를 제출받거나, 「백업·초기화 &gt; 학생 활동 내보내기」 파일을 받는 방법을 쓸 수 있습니다.</li>
          </ul>
        </section>
      </div>}
    </main>
  )
}
