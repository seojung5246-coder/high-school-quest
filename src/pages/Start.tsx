import { useState } from 'react'
import { useStore } from '../store'
import { Character, CHAR_NAMES } from '../components/Character'
import type { CharId } from '../types'
import { play } from '../lib/sound'

const CHARS: CharId[] = ['boy', 'girl', 'robot']

export default function Start() {
  const { set, go, award } = useStore()
  const [school, setSchool] = useState('')
  const [grade, setGrade] = useState('')
  const [name, setName] = useState('')
  const [char, setChar] = useState<CharId | null>(null)
  const ready = grade && name.trim() && char

  const start = () => {
    if (!ready) return
    set((s) => ({ ...s, profile: { school: school.trim(), grade, name: name.trim(), char: char! } }))
    award('start', 20)
    play('ok')
    go('home')
  }

  return (
    <main className="mx-auto max-w-5xl px-3 pb-12 pt-6">
      <section className="clay-dark relative overflow-hidden p-6 sm:p-9">
        <div className="relative z-10 max-w-xl sm:pr-40 lg:pr-0">
          <span className="rounded-full bg-mint-500 px-3 py-1 text-sm font-black text-navy-950">중학생을 위한 고교학점제 게임</span>
          <h1 className="mt-3 text-4xl font-black leading-tight sm:text-5xl">HIGH SCHOOL<br /><span className="text-mint-300">QUEST</span></h1>
          <p className="mt-2 text-xl font-bold text-lav-300">나의 고등학교, 내가 설계한다!</p>
          <p className="mt-3 text-navy-100">6개의 미션을 완료하고 나만의 고등학교 생활 설계서를 완성해요. 회원가입 없이 바로 시작할 수 있어요.</p>
        </div>
        <div className="pointer-events-none absolute -bottom-3 right-2 hidden items-end sm:flex">
          <Character id="girl" size={120} className="anim-float" />
          <Character id="robot" size={150} level={4} className="anim-float -mx-5" />
          <Character id="boy" size={120} className="anim-float" />
        </div>
      </section>

      <section className="clay mt-5 p-5 sm:p-7">
        <h2 className="text-2xl font-black">탐험가 등록</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="block"><span className="mb-1 block font-bold">학교명 <span className="font-normal text-navy-500">(선택)</span></span>
            <input className="field" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="예: ○○중학교" maxLength={20} /></label>
          <div><span className="mb-1 block font-bold">학년</span>
            <div className="flex gap-2">{['1학년', '2학년', '3학년'].map((g) => (
              <button key={g} type="button" className={`chip flex-1 justify-center ${grade === g ? 'on' : ''}`} onClick={() => setGrade(g)}>{g}</button>
            ))}</div></div>
          <label className="block"><span className="mb-1 block font-bold">이름 또는 닉네임</span>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 별빛탐험가" maxLength={12} /></label>
        </div>

        <h3 className="mt-6 font-bold">나의 캐릭터 선택</h3>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {CHARS.map((c) => (
            <button key={c} type="button" onClick={() => { setChar(c); play('click') }} aria-pressed={char === c}
              className={`rounded-3xl border-4 bg-ivory p-2 transition sm:p-4 ${char === c ? 'border-mint-500 bg-mint-100 shadow-lg' : 'border-transparent'}`}>
              <div className="flex justify-center"><Character id={c} size={96} className={char === c ? 'anim-float' : ''} /></div>
              <div className="mt-1 font-black">{CHAR_NAMES[c]}</div>
              <div className="text-sm text-navy-500">{c === 'boy' ? '남학생' : c === 'girl' ? '여학생' : '로봇 가이드'}</div>
            </button>
          ))}
        </div>
        <button className="btn btn-mint mt-6 w-full py-4 text-xl" disabled={!ready} onClick={start}>🚀 탐험 시작하기</button>
        <p className="mt-3 text-center text-sm text-navy-500">입력한 내용은 이 기기 안에만 저장되고, 외부로 전송되지 않아요.</p>
      </section>
      <div className="mt-4 text-center"><button className="border-0 bg-transparent text-sm font-bold text-navy-500 underline" onClick={() => go('admin')}>강사용 화면</button></div>
    </main>
  )
}
