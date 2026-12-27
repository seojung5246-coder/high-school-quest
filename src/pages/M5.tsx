import { useStartScroll } from '../lib/start'
import { useMemo, useRef, useState } from 'react'
import { useStore } from '../store'
import { Check, MissionShell, Notice } from '../components/ui'
import { areaColor } from '../data/curriculum'
import { checkPlan, examplePicks, semCourses, semKey } from '../lib/plan'
import { useDragDrop } from '../lib/drag'
import { downloadPng } from '../lib/export'
import { play } from '../lib/sound'
import type { AdminConfig, Course } from '../types'

export const DAYS = ['월', '화', '수', '목', '금']
export const CC = 'CC', FREE = 'FREE'

export interface Tile { token: string; name: string; area: string; need: number }
export function tilesFor(a: AdminConfig, picks: string[], g: number, s: number): Tile[] {
  const cs: Course[] = semCourses(a.curriculum, g, s, picks)
  return [...cs.map((c) => ({ token: c.id, name: c.name, area: c.area, need: c.credits })),
    { token: CC, name: '창의적 체험활동', area: '창체', need: a.curriculum.changchePerSem }]
}
export interface TableCheck { missing: { name: string; n: number }[]; extra: { name: string; n: number }[]; stale: number; empty: number; free: number; valid: boolean; overflow: boolean }
export function checkTable(a: AdminConfig, picks: string[], g: number, s: number, table: Record<string, string>): TableCheck {
  const tiles = tilesFor(a, picks, g, s)
  const slots = DAYS.length * a.timetable.periods
  const vals = Object.values(table)
  const count = (t: string) => vals.filter((v) => v === t).length
  const missing = tiles.filter((t) => count(t.token) < t.need).map((t) => ({ name: t.name, n: t.need - count(t.token) }))
  const extra = tiles.filter((t) => count(t.token) > t.need).map((t) => ({ name: t.name, n: count(t.token) - t.need }))
  const stale = vals.filter((v) => v !== FREE && !tiles.some((t) => t.token === v)).length
  const empty = slots - vals.length
  const overflow = tiles.reduce((x, t) => x + t.need, 0) > slots
  return { missing, extra, stale, empty, free: count(FREE), overflow, valid: !missing.length && !extra.length && !stale && empty === 0 && !overflow }
}

export default function M5() {
  useStartScroll('m5')
  const { s, set, a, award, complete, toast } = useStore()
  const cur = a.curriculum
  const P = a.timetable.periods
  const [grade, setGrade] = useState(2)
  const [sem, setSem] = useState(1)
  const [block, setBlock] = useState(false)
  const [saving, setSaving] = useState(false)
  const shot = useRef<HTMLDivElement>(null)
  const key = semKey(grade, sem)
  const table = s.m5.tables[key] ?? {}
  const tiles = useMemo(() => tilesFor(a, s.m4.picks, grade, sem), [a, s.m4.picks, grade, sem])
  const plan = useMemo(() => checkPlan(cur, s.m4.picks), [cur, s.m4.picks])
  const semGroupsOk = plan.groups.filter((g) => g.g === grade && g.s === sem).every((g) => g.ok)
  const chk = checkTable(a, s.m4.picks, grade, sem, table)
  const otherChk = checkTable(a, s.m4.picks, grade, sem === 1 ? 2 : 1, s.m5.tables[semKey(grade, sem === 1 ? 2 : 1)] ?? {})
  const count = (t: string, tb = table) => Object.values(tb).filter((v) => v === t).length
  const tileOf = (token: string) => (token === FREE ? { token: FREE, name: '공강', area: '공강', need: 0 } : tiles.find((t) => t.token === token))
  const setTable = (tb: Record<string, string>) => set((p) => ({ ...p, m5: { tables: { ...p.m5.tables, [key]: tb } } }))

  const canPlace = (token: string, d: number, tb: Record<string, string>): string | null => {
    if (token === FREE) return count(FREE, tb) >= a.timetable.maxFree ? `공강은 최대 ${a.timetable.maxFree}칸까지 둘 수 있어요` : null
    const t = tiles.find((x) => x.token === token)
    if (!t) return '이 학기에 선택하지 않은 과목이에요'
    if (count(token, tb) >= t.need) return `「${t.name}」의 배정 시간(${t.need}시간)을 모두 사용했어요`
    let same = 0
    for (let p = 1; p <= P; p++) if (tb[`${d}-${p}`] === token) same++
    if (token !== CC && same >= a.timetable.maxSamePerDay) return `같은 과목은 하루에 ${a.timetable.maxSamePerDay}시간까지 놓을 수 있어요`
    return null
  }
  const place = (token: string, d: number, p: number) => {
    const tb = { ...table }
    delete tb[`${d}-${p}`]
    const err = canPlace(token, d, tb)
    if (err) { play('no'); toast(err); return }
    tb[`${d}-${p}`] = token
    if (block && token !== FREE && p < P && !tb[`${d}-${p + 1}`]) {
      if (!canPlace(token, d, tb)) tb[`${d}-${p + 1}`] = token
      else toast('연속으로 놓을 수 없어 1시간만 배치했어요')
    }
    play('ok'); setTable(tb); award('m5:first', 20)
  }
  const clearCell = (cell: string) => { const tb = { ...table }; delete tb[cell]; setTable(tb); play('click') }

  const dd = useDragDrop((payload, zone) => {
    if (payload.startsWith('t:') && zone.startsWith('cell:')) {
      const [d, p] = zone.slice(5).split('-').map(Number)
      place(payload.slice(2), d, p)
    } else if (payload.startsWith('c:')) {
      const from = payload.slice(2)
      if (zone === 'tray') clearCell(from)
      else if (zone.startsWith('cell:')) {
        const to = zone.slice(5)
        if (to === from) return
        const tb = { ...table }
        const x = tb[from], y = tb[to]
        if (y) tb[from] = y; else delete tb[from]
        tb[to] = x
        setTable(tb); play('ok')
      }
    }
  })
  const selToken = dd.selected?.startsWith('t:') ? dd.selected.slice(2) : null

  const fillFree = () => {
    const tb = { ...table }
    let n = count(FREE)
    for (let p = P; p >= 1; p--) for (let d = DAYS.length - 1; d >= 0; d--) if (!tb[`${d}-${p}`] && n < a.timetable.maxFree) { tb[`${d}-${p}`] = FREE; n++ }
    setTable(tb)
  }
  const finish = () => {
    award(`m5:valid:${key}`, 30)
    if (!s.done.m5) complete('m5'); else toast('시간표를 저장했어요 ✓')
  }
  const save = async () => {
    if (!shot.current) return
    setSaving(true)
    try { await downloadPng(shot.current, `시간표_${grade}학년_${sem}학기_${s.profile?.name ?? ''}`); toast('이미지를 저장했어요 📷') }
    catch { toast('이미지 저장에 실패했어요. 다시 시도해 주세요') }
    setSaving(false)
  }

  return (
    <MissionShell id="m5">
      <Notice tone="warn">🧪 이 시간표는 고등학교 생활을 이해하기 위한 <b>체험용 시뮬레이션</b>이에요. 실제 시간표는 학교가 편성하며, 학생이 임의로 확정할 수 없어요.</Notice>

      <div className="clay mt-4 flex flex-wrap items-center gap-2 p-3">
        {[1, 2, 3].map((g) => <button key={g} className={`chip ${grade === g ? 'on' : ''}`} onClick={() => setGrade(g)}>{g}학년</button>)}
        <span className="mx-1 h-6 w-px bg-navy-100" />
        <div className="flex overflow-hidden rounded-full border-2 border-navy-800">
          {[1, 2].map((x) => <button key={x} className={`border-0 px-4 py-1.5 font-black ${sem === x ? 'bg-navy-800 text-white' : 'bg-white text-navy-800'}`} onClick={() => setSem(x)}>{x}학기</button>)}
        </div>
        <label className="ml-auto flex cursor-pointer items-center gap-2 rounded-full bg-ivory px-3 py-1.5 text-sm font-bold">
          <input type="checkbox" className="h-5 w-5 accent-[#3ecfae]" checked={block} onChange={(e) => setBlock(e.target.checked)} /> 연속 수업(2시간 붙여 놓기)
        </label>
      </div>

      {!semGroupsOk && (
        <div className="mt-3"><Notice>이 학기는 아직 「학점 설계 센터」에서 선택 과목을 다 고르지 않았어요. 지금 고른 과목만 카드로 나와요.
          <button className="btn btn-sm btn-lav ml-2" onClick={() => { set((p) => ({ ...p, m4: { ...p.m4, picks: examplePicks(cur, p.m4.picks) } })); toast('예시 선택으로 채웠어요. 학점 설계 센터에서 바꿀 수 있어요') }}>예시 선택으로 채워서 체험하기</button></Notice></div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside {...dd.zone('tray')} className="clay h-fit p-3 lg:sticky lg:top-16">
          <h3 className="font-black">🃏 과목 카드 <span className="text-xs font-bold text-navy-500">(남은 시간 / 배정 시간)</span></h3>
          <p className="text-xs text-navy-500">카드를 끌어 시간표에 놓거나, 카드를 누른 뒤 칸을 눌러요.</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 lg:grid-cols-1">
            {[...tiles, { token: FREE, name: '공강', area: '공강', need: a.timetable.maxFree }].map((t) => {
              const used = count(t.token), left = t.need - used, col = areaColor(t.area)
              return (
                <div key={t.token} {...dd.bind(`t:${t.token}`)} aria-pressed={selToken === t.token}
                  className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-bold ${selToken === t.token ? 'sel-ring' : ''} ${left <= 0 ? 'opacity-40' : ''}`}
                  style={{ background: col.bg, color: col.fg, borderLeft: `6px solid ${col.dot}`, touchAction: 'none', userSelect: 'none', cursor: 'grab' }}>
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="shrink-0 rounded-full bg-white/80 px-2 text-xs">{Math.max(0, left)} / {t.need}</span>
                </div>
              )
            })}
          </div>
        </aside>

        <div>
          <div ref={shot} className="clay p-3 sm:p-4">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-1">
              <h3 className="text-lg font-black">{s.profile?.name}의 {grade}학년 {sem}학기 시간표</h3>
              <span className="text-xs text-navy-500">{cur.isExample ? '예시 교육과정' : cur.schoolName} · 체험용 시뮬레이션</span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: `2rem repeat(${DAYS.length}, minmax(0, 1fr))` }}>
              <div />
              {DAYS.map((d) => <div key={d} className="rounded-lg bg-navy-800 py-1 text-center font-black text-white">{d}</div>)}
              {Array.from({ length: P }, (_, pi) => pi + 1).map((p) => (
                <div key={p} className="contents">
                  <div className="flex items-center justify-center rounded-lg bg-navy-100 text-sm font-black">{p}</div>
                  {DAYS.map((_, d) => {
                    const cell = `${d}-${p}`, token = table[cell], t = token ? tileOf(token) : null
                    const col = t ? areaColor(t.area) : null
                    return (
                      <div key={cell} {...dd.zone(`cell:${cell}`)} className={`flex h-14 items-stretch rounded-lg border-2 sm:h-16 ${token ? 'border-transparent' : 'border-dashed border-navy-300 bg-white'} ${selToken && !token ? 'bg-lav-100' : ''}`}>
                        {token && (
                          <div {...dd.bind(`c:${cell}`, { onTap: () => (selToken ? place(selToken, d, p) : clearCell(cell)) })} title="누르면 비워져요"
                            className="flex w-full items-center justify-center rounded-md p-0.5 text-center text-[0.7rem] font-bold leading-tight sm:text-sm"
                            style={{ background: col?.bg ?? '#fee2e2', color: col?.fg ?? '#991b1b', touchAction: 'none', userSelect: 'none', cursor: 'grab' }}>
                            <span className="line-clamp-2">{t?.name ?? '?'}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {Array.from(new Set([...tiles.map((t) => t.area), '공강'])).map((ar) => <span key={ar} className="flex items-center gap-1"><i className="inline-block h-3 w-3 rounded-full" style={{ background: areaColor(ar).dot }} />{ar}</span>)}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-sm btn-ghost" onClick={fillFree}>빈 칸을 공강으로 채우기</button>
            <button className="btn btn-sm btn-ghost" onClick={() => { if (confirm('이 학기 시간표를 모두 비울까요?')) setTable({}) }}>시간표 초기화</button>
            <button className="btn btn-sm btn-navy" disabled={saving} onClick={save}>{saving ? '저장 중…' : '📷 시간표 이미지 다운로드'}</button>
          </div>

          <section className="clay mt-3 p-4">
            <h3 className="font-black">🔎 시간표 검사 (중복·누락)</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              <Check ok>같은 시간에 겹친 수업 없음 (한 칸에는 한 과목만 놓여요)</Check>
              <Check ok={!chk.missing.length}>{chk.missing.length ? <>누락: {chk.missing.map((x) => `${x.name} ${x.n}시간`).join(', ')}</> : '모든 과목의 배정 시간을 채웠어요'}</Check>
              {(chk.extra.length > 0 || chk.stale > 0) && <Check ok={false}>초과 또는 선택하지 않은 과목이 {chk.extra.reduce((x, e) => x + e.n, 0) + chk.stale}칸 있어요. 해당 칸을 눌러 비워 주세요</Check>}
              <Check ok={chk.empty === 0}>{chk.empty ? `빈 칸 ${chk.empty}개 — 공강으로 표시해 주세요` : `빈 칸 없음 (공강 ${chk.free}칸)`}</Check>
              {chk.overflow && <Check ok={false}>수업 시간이 시간표 칸 수보다 많아요. 선생님께 알려 주세요 (강사용 화면 &gt; 시간표 조건)</Check>}
            </ul>
            <p className="mt-2 text-xs text-navy-500">{grade}학년 {sem === 1 ? 2 : 1}학기 시간표: {otherChk.valid ? '완성 ✓' : '아직 미완성 (학기를 바꿔서 만들어 보세요)'}</p>
            <button className="btn btn-mint mt-3 w-full py-3 text-lg" disabled={!chk.valid} onClick={finish}>{chk.valid ? (s.done.m5 ? '⏰ 시간표 저장하기' : '⏰ 시간표 완성하고 배지 받기') : '검사 항목을 모두 통과하면 완료할 수 있어요'}</button>
          </section>
        </div>
      </div>
    </MissionShell>
  )
}
