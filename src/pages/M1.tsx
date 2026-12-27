import { startStep } from '../lib/start'
import { useEffect, useState } from 'react'
import { useStore } from '../store'
import { Bar, Check, MissionShell, Notice } from '../components/ui'
import { CONCEPTS } from '../data/quiz'
import { play } from '../lib/sound'
import type { MCQ, OXQ } from '../types'

type Q = { id: string; q: string; options: string[]; a: number; ex: string }
const fromOX = (q: OXQ): Q => ({ id: q.id, q: q.q, options: ['O', 'X'], a: q.a ? 0 : 1, ex: q.ex })
const fromMC = (q: MCQ): Q => ({ ...q })

function Quiz({ title, qs, time, isOX, onFinish }: { title: string; qs: Q[]; time: number; isOX: boolean; onFinish: (firstScore: number, comboMax: number, cleared: boolean) => void }) {
  const [queue, setQueue] = useState<number[]>(() => qs.map((_, i) => i))
  const [pos, setPos] = useState(0)
  const [picked, setPicked] = useState<number | null>(null) // -1 = 시간 초과
  const [wrong, setWrong] = useState<number[]>([])
  const [round, setRound] = useState(1)
  const [firstScore, setFirstScore] = useState<number | null>(null)
  const [combo, setCombo] = useState(0)
  const [comboMax, setComboMax] = useState(0)
  const [left, setLeft] = useState(time)
  const finished = pos >= queue.length
  const q = finished ? null : qs[queue[pos]]

  useEffect(() => {
    if (!time || finished || picked !== null) return
    if (left <= 0) { answer(-1); return }
    const t = window.setTimeout(() => setLeft((v) => v - 1), 1000)
    return () => window.clearTimeout(t)
  })

  function answer(i: number) {
    if (picked !== null || !q) return
    setPicked(i)
    if (i === q.a) {
      play('ok')
      setCombo((c) => { const n = c + 1; setComboMax((m) => Math.max(m, n)); return n })
    } else {
      play('no'); setCombo(0); setWrong((w) => [...w, queue[pos]])
    }
  }
  function next() { setLeft(time); setPicked(null); setPos((p) => p + 1) }

  useEffect(() => {
    if (!finished) return
    const score = round === 1 ? queue.length - wrong.length : firstScore ?? 0
    if (round === 1) setFirstScore(score)
    onFinish(score, comboMax, wrong.length === 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  if (!qs.length) return <Notice tone="warn">등록된 문제가 없어요. 강사용 화면에서 문제를 추가해 주세요.</Notice>

  if (finished) {
    const total = qs.length
    return (
      <div className="clay anim-pop p-6 text-center">
        <div className="text-6xl">{wrong.length === 0 ? '🏆' : '💪'}</div>
        <h3 className="mt-2 text-2xl font-black">{title} {round > 1 ? `${round}번째 도전 ` : ''}결과</h3>
        <p className="mt-2 text-lg">첫 도전에서 <b className="text-mint-600">{firstScore ?? 0} / {total}</b>문제를 맞혔어요 · 최고 콤보 <b>🔥 {comboMax}</b></p>
        {wrong.length > 0 ? (
          <>
            <p className="mt-2 text-navy-500">아직 헷갈리는 문제가 {wrong.length}개 있어요. 다시 풀면 모두 내 것으로 만들 수 있어요!</p>
            <div className="mx-auto mt-3 max-w-xl text-left">
              {wrong.map((i) => <div key={i} className="mb-2 rounded-xl bg-ivory p-3 text-sm"><b>{qs[i].q}</b><div className="mt-1 text-navy-500">정답: {qs[i].options[qs[i].a]} · {qs[i].ex}</div></div>)}
            </div>
            <button className="btn btn-lav mt-3" onClick={() => { setLeft(time); setQueue(wrong); setWrong([]); setPos(0); setPicked(null); setCombo(0); setRound((r) => r + 1) }}>🔁 오답 다시 풀기 ({wrong.length}문제)</button>
          </>
        ) : <p className="mt-2 font-bold text-mint-600">모든 문제를 이해했어요. 멋져요!</p>}
        <div className="mt-3"><button className="btn btn-ghost" onClick={() => { setLeft(time); setQueue(qs.map((_, i) => i)); setWrong([]); setPos(0); setPicked(null); setCombo(0); setComboMax(0); setRound(1); setFirstScore(null) }}>처음부터 다시 풀기</button></div>
      </div>
    )
  }

  const correct = picked === q!.a
  return (
    <div className="clay p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
        <span>{title} · {pos + 1} / {queue.length}{round > 1 && ' (오답 다시 풀기)'}</span>
        <span className="flex items-center gap-3">
          {combo >= 2 && <span key={combo} className="anim-pop rounded-full bg-amber-100 px-3 py-1 text-amber-700">🔥 {combo} 콤보!</span>}
          {time > 0 && <span className={`rounded-full px-3 py-1 ${left <= 5 ? 'bg-rose-100 text-rose-700' : 'bg-navy-100'}`}>⏱ {Math.max(0, left)}초</span>}
        </span>
      </div>
      <div className="mt-2"><Bar value={pos} max={queue.length} h={8} /></div>
      <p className={`mt-5 text-xl font-black leading-snug sm:text-2xl ${picked !== null && !correct ? 'anim-shake' : ''}`}>{q!.q}</p>
      <div className={`mt-5 grid gap-3 ${isOX ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
        {q!.options.map((o, i) => {
          const state = picked === null ? '' : i === q!.a ? 'bg-mint-100 border-mint-500' : i === picked ? 'bg-rose-50 border-rose-400' : 'opacity-50'
          return (
            <button key={i} disabled={picked !== null} onClick={() => answer(i)}
              className={`rounded-2xl border-4 border-navy-100 bg-white p-4 font-black transition hover:border-lav-300 ${isOX ? 'text-6xl' : 'text-left text-lg'} ${state}`}>
              {isOX ? <span className={i === 0 ? 'text-mint-600' : 'text-rose-500'}>{o}</span> : <><span className="mr-2 text-lav-600">{'①②③④⑤'[i]}</span>{o}</>}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className={`anim-rise mt-4 rounded-2xl p-4 ${correct ? 'bg-mint-100' : 'bg-rose-50'}`}>
          <b className="text-lg">{correct ? '⭕ 정답이에요!' : picked === -1 ? '⏰ 시간이 지났어요' : '❌ 아쉬워요'}</b>
          <p className="mt-1">정답: <b>{q!.options[q!.a]}</b> — {q!.ex}</p>
          <button className="btn btn-navy mt-3" onClick={next} autoFocus>{pos + 1 === queue.length ? '결과 보기' : '다음 문제 →'}</button>
        </div>
      )}
    </div>
  )
}

export default function M1() {
  const { s, set, a, award, complete } = useStore()
  const [step, setStep] = useState(() => startStep('m1', 0))
  const [open, setOpen] = useState<number | null>(null)
  const m = s.m1
  const allSeen = m.seen.length >= CONCEPTS.length
  const ready = allSeen && m.oxDone && m.mcDone

  const flip = (i: number) => {
    play('flip')
    setOpen(open === i ? null : i)
    if (!m.seen.includes(i)) { set((p) => ({ ...p, m1: { ...p.m1, seen: [...p.m1.seen, i] } })); award(`m1:card:${i}`, 5) }
  }
  const finish = (kind: 'ox' | 'mc') => (score: number, comboMax: number, cleared: boolean) => {
    set((p) => ({ ...p, m1: { ...p.m1, [kind + 'Done']: true, [kind + 'Score']: Math.max(score, (p.m1 as any)[kind + 'Score']), comboMax: Math.max(p.m1.comboMax, comboMax) } }))
    award(`m1:${kind}`, 40)
    if (cleared) award(`m1:${kind}:clear`, 15)
  }

  return (
    <MissionShell id="m1" steps={['핵심 개념 카드', 'OX 퀴즈', '객관식 퀴즈', '결과']} step={step} onStep={setStep}>
      {step === 0 && (
        <>
          <Notice>카드를 눌러 뒤집어 보세요. 8장을 모두 읽으면 퀴즈에 도전할 준비 완료! <b>({m.seen.length} / {CONCEPTS.length})</b></Notice>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {CONCEPTS.map((c, i) => (
              <button key={i} onClick={() => flip(i)} className={`flip h-64 border-0 bg-transparent p-0 text-left ${open === i ? 'on' : ''}`} aria-label={`${c.title} 카드`}>
                <div className="flip-inner">
                  <div className="flip-face clay-dark flex flex-col items-center justify-center p-3 text-center">
                    <div className="text-5xl">{c.icon}</div>
                    <div className="mt-2 text-lg font-black">{c.title}</div>
                    <div className="mt-1 text-sm text-mint-300">{c.short}</div>
                    {m.seen.includes(i) && <span className="mt-2 rounded-full bg-mint-500 px-2 text-xs font-black text-navy-950">읽음 ✓</span>}
                  </div>
                  <div className="flip-face flip-back overflow-auto bg-mint-100 p-3 text-[0.9rem] leading-relaxed shadow-lg"><b className="block text-base">{c.icon} {c.title}</b>{c.body}</div>
                </div>
              </button>
            ))}
          </div>
          <div className="mt-5 text-center"><button className="btn btn-mint" disabled={!allSeen} onClick={() => setStep(1)}>OX 퀴즈 도전 →</button></div>
        </>
      )}
      {step === 1 && <Quiz key="ox" title="OX 퀴즈" isOX qs={a.ox.map(fromOX)} time={a.timer.enabled ? a.timer.ox : 0} onFinish={finish('ox')} />}
      {step === 2 && <Quiz key="mc" title="객관식 퀴즈" isOX={false} qs={a.mc.map(fromMC)} time={a.timer.enabled ? a.timer.mc : 0} onFinish={finish('mc')} />}
      {step === 3 && (
        <div className="clay p-6">
          <h3 className="text-2xl font-black">나의 도전 기록</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-ivory p-4 text-center"><div className="text-sm font-bold text-navy-500">OX 퀴즈 (첫 도전 최고)</div><div className="text-3xl font-black">{m.oxDone ? `${m.oxScore} / ${a.ox.length}` : '-'}</div></div>
            <div className="rounded-2xl bg-ivory p-4 text-center"><div className="text-sm font-bold text-navy-500">객관식 퀴즈 (첫 도전 최고)</div><div className="text-3xl font-black">{m.mcDone ? `${m.mcScore} / ${a.mc.length}` : '-'}</div></div>
            <div className="rounded-2xl bg-ivory p-4 text-center"><div className="text-sm font-bold text-navy-500">최고 콤보</div><div className="text-3xl font-black">🔥 {m.comboMax}</div></div>
          </div>
          <ul className="mt-5 space-y-2 text-lg">
            <Check ok={allSeen}>핵심 개념 카드 8장 읽기</Check>
            <Check ok={m.oxDone}>OX 퀴즈 끝까지 풀기</Check>
            <Check ok={m.mcDone}>객관식 퀴즈 끝까지 풀기</Check>
          </ul>
          <p className="mt-3 text-sm text-navy-500">점수는 나의 이해를 확인하는 용도예요. 틀린 문제는 다시 풀어서 내 것으로 만들면 충분해요.</p>
          <button className="btn btn-mint mt-4 w-full py-3 text-lg" disabled={!ready || s.done.m1} onClick={() => complete('m1')}>{s.done.m1 ? '미션 완료 ✓' : ready ? '🧭 미션 완료하고 배지 받기' : '위 활동을 모두 마치면 완료할 수 있어요'}</button>
        </div>
      )}
      {(step === 1 || step === 2) && <div className="mt-4 flex justify-between"><button className="btn btn-ghost" onClick={() => setStep(step - 1)}>← 이전</button><button className="btn btn-navy" onClick={() => setStep(step + 1)}>{step === 1 ? '객관식 퀴즈로 →' : '결과 보기 →'}</button></div>}
    </MissionShell>
  )
}
