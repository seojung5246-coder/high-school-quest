import { startStep } from '../lib/start'
import { useState } from 'react'
import { useStore } from '../store'
import { Bar, MissionShell, Notice } from '../components/ui'
import { ACTIVITIES, JOBS, QUESTIONS, SCHOOL_SUBJECTS, TYPES, TYPE_KEYS, VALUES, calcResult, topTypes } from '../data/career'
import { play } from '../lib/sound'

const SCALE = ['전혀 아니다', '아니다', '보통이다', '그렇다', '매우 그렇다']
const PAGE = 5

function Picker({ title, hint, opts, value, max, onChange }: { title: string; hint: string; opts: { id: string; label: string }[]; value: string[]; max: number; onChange: (v: string[]) => void }) {
  const { toast } = useStore()
  return (
    <div className="clay p-5">
      <h3 className="text-xl font-black">{title} <span className="text-sm font-bold text-navy-500">{value.length} / 최대 {max}개</span></h3>
      <p className="text-sm text-navy-500">{hint}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {opts.map((o) => {
          const on = value.includes(o.id)
          return <button key={o.id} className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => {
            if (on) onChange(value.filter((x) => x !== o.id))
            else if (value.length >= max) toast(`최대 ${max}개까지 고를 수 있어요`)
            else { play('click'); onChange([...value, o.id]) }
          }}>{o.label}</button>
        })}
      </div>
    </div>
  )
}

export default function M2() {
  const { s, set, award, complete, go } = useStore()
  const m = s.m2
  const [step, setStep] = useState(() => startStep('m2', m.result ? 2 : 0))
  const [page, setPage] = useState(0)
  const upd = (patch: Partial<typeof m>) => set((p) => ({ ...p, m2: { ...p.m2, ...patch } }))
  const answered = m.answers.filter((x) => x > 0).length
  const pageQs = QUESTIONS.slice(page * PAGE, page * PAGE + PAGE)
  const pageDone = pageQs.every((_, i) => m.answers[page * PAGE + i] > 0)
  const picksOk = m.activities.length > 0 && m.subjects.length > 0 && m.values.length > 0 && (m.jobs.length > 0 || m.jobText.trim())

  const makeResult = () => {
    const picks = [...ACTIVITIES.filter((o) => m.activities.includes(o.id)), ...SCHOOL_SUBJECTS.filter((o) => m.subjects.includes(o.id)),
      ...VALUES.filter((o) => m.values.includes(o.id)), ...JOBS.filter((o) => m.jobs.includes(o.id))]
    upd({ result: calcResult(m.answers, picks) })
    award('m2:result', 60)
    play('ok')
    setStep(2)
  }
  const tops = topTypes(m.result, 2)

  return (
    <MissionShell id="m2" steps={['흥미 탐색 20문항', '나에 대해 고르기', '결과 보기']} step={step} onStep={setStep}>
      {step === 0 && (
        <div className="clay p-5 sm:p-7">
          <div className="flex items-center justify-between text-sm font-bold"><span>응답 {answered} / 20</span><span>{page + 1} / 4 쪽</span></div>
          <div className="mt-2"><Bar value={answered} max={20} h={8} color="var(--color-lav-500)" /></div>
          <p className="mt-3 text-sm text-navy-500">정답이 없는 질문이에요. 평소의 나와 가장 가까운 것을 골라 주세요.</p>
          {pageQs.map((q, i) => {
            const idx = page * PAGE + i
            return (
              <div key={idx} className="mt-4 rounded-2xl bg-ivory p-4">
                <p className="text-lg font-bold"><span className="mr-1 text-lav-600">Q{idx + 1}.</span>{q.q}</p>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {SCALE.map((label, v) => {
                    const on = m.answers[idx] === v + 1
                    return <button key={v} aria-pressed={on} onClick={() => { const next = [...m.answers]; next[idx] = v + 1; upd({ answers: next }); play('click'); if (answered === 19 && !m.answers[idx]) award('m2:q', 40) }}
                      className={`rounded-xl border-2 px-1 py-2 text-xs font-bold transition sm:text-sm ${on ? 'border-lav-600 bg-lav-500 text-white' : 'border-navy-100 bg-white'}`}>
                      <span className="block text-lg">{['😶', '🙂', '😊', '😃', '🤩'][v]}</span>{label}</button>
                  })}
                </div>
              </div>
            )
          })}
          <div className="mt-5 flex justify-between">
            <button className="btn btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>← 이전</button>
            {page < 3 ? <button className="btn btn-navy" disabled={!pageDone} onClick={() => { setPage(page + 1); window.scrollTo(0, 0) }}>다음 →</button>
              : <button className="btn btn-mint" disabled={answered < 20} onClick={() => { setStep(1); window.scrollTo(0, 0) }}>다음 단계 →</button>}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-4">
          <Picker title="💖 좋아하는 활동" hint="시간 가는 줄 모르고 하는 활동은?" opts={ACTIVITIES} value={m.activities} max={4} onChange={(v) => upd({ activities: v })} />
          <Picker title="💪 자신 있는 교과" hint="성적이 아니라 '할 만하다'고 느끼는 교과를 골라요." opts={SCHOOL_SUBJECTS} value={m.subjects} max={3} onChange={(v) => upd({ subjects: v })} />
          <Picker title="🧭 중요하게 생각하는 가치" hint="미래의 일에서 무엇이 중요할까요?" opts={VALUES} value={m.values} max={3} onChange={(v) => upd({ values: v })} />
          <Picker title="👩‍🚀 관심 직업" hint="지금 떠오르는 직업을 골라요. 바뀌어도 괜찮아요." opts={JOBS} value={m.jobs} max={3} onChange={(v) => upd({ jobs: v })} />
          <div className="clay p-5"><label className="font-bold">목록에 없는 관심 직업이 있다면 적어 주세요 (선택)
            <input className="field mt-2" value={m.jobText} maxLength={20} onChange={(e) => upd({ jobText: e.target.value })} placeholder="예: 게임 기획자" /></label></div>
          <button className="btn btn-mint py-3 text-lg" disabled={answered < 20 || !picksOk} onClick={makeResult}>📊 나의 진로 유형 결과 보기</button>
          {(answered < 20 || !picksOk) && <p className="text-center text-sm text-navy-500">{answered < 20 ? '흥미 탐색 20문항에 먼저 응답해 주세요.' : '네 가지 항목에서 각각 1개 이상 골라 주세요.'}</p>}
        </div>
      )}

      {step === 2 && (!m.result ? <Notice tone="warn">아직 결과가 없어요. 1단계와 2단계를 먼저 완료해 주세요.</Notice> : (
        <div className="grid gap-4">
          <Notice>이 결과는 <b>확정적인 적성 판정이 아니에요.</b> 지금의 관심을 바탕으로 한 <b>진로 탐색 참고 자료</b>예요. 유형 사이에 좋고 나쁨은 없고, 경험이 쌓이면 얼마든지 달라질 수 있어요.</Notice>
          <div className="clay p-5 sm:p-7">
            <h3 className="text-2xl font-black">나의 진로 유형 그래프</h3>
            <div className="mt-4 space-y-2.5">
              {[...TYPE_KEYS].sort((x, y) => m.result![y] - m.result![x]).map((k, i) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="w-28 shrink-0 font-bold">{TYPES[k].icon} {TYPES[k].name}</span>
                  <div className="h-7 flex-1 overflow-hidden rounded-full bg-navy-100">
                    <div className="flex h-full items-center justify-end rounded-full pr-2 text-xs font-black text-white transition-all duration-700" style={{ width: `${Math.max(8, m.result![k])}%`, background: TYPES[k].color }}>{m.result![k]}</div>
                  </div>
                  {i < 2 && <span className="rounded-full bg-navy-800 px-2 py-0.5 text-xs font-black text-white">관심 {i + 1}</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {tops.map((k, i) => (
              <div key={k} className="clay anim-rise p-5" style={{ borderTop: `8px solid ${TYPES[k].color}` }}>
                <div className="text-sm font-black text-navy-500">추천 계열 {i + 1}</div>
                <h3 className="text-2xl font-black">{TYPES[k].icon} {TYPES[k].name} 계열</h3>
                <p className="mt-1 text-navy-500">{TYPES[k].desc}</p>
                <div className="mt-3 text-sm font-black">관련 학과</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{TYPES[k].majors.map((x) => <span key={x} className="rounded-full bg-ivory px-3 py-1 text-sm font-bold">{x}</span>)}</div>
                <div className="mt-3 text-sm font-black">함께 살펴볼 고등학교 과목</div>
                <div className="mt-1 flex flex-wrap gap-1.5">{TYPES[k].subjects.map((x) => <span key={x} className="rounded-full bg-mint-100 px-3 py-1 text-sm font-bold">{x}</span>)}</div>
              </div>
            ))}
          </div>
          <Notice tone="mint">🃏 <b>관련 과목 탐색 안내</b> — 다음 미션 「과목 카드 탐험」에서 위 과목들이 무엇을 배우는 과목인지 카드로 확인할 수 있어요. 나의 관심 유형과 관련된 카드에는 ✨ 표시가 붙어요.</Notice>
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-ghost" onClick={() => setStep(1)}>선택 다시 하기</button>
            <button className="btn btn-mint flex-1 py-3 text-lg" disabled={s.done.m2} onClick={() => complete('m2')}>{s.done.m2 ? '미션 완료 ✓' : '🌟 미션 완료하고 배지 받기'}</button>
            {s.done.m2 && <button className="btn btn-navy" onClick={() => go('m3')}>과목 카드 탐험으로 →</button>}
          </div>
        </div>
      ))}
    </MissionShell>
  )
}
