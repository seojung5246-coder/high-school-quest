import { subjectByName } from '../data/subjects'
import { DETAILS, TYPE_DESC, creditInfo, gradingInfo, isSpecial, suneungArea } from '../data/subjectInfo'
import { areaColor } from '../data/curriculum'
import type { CourseType } from '../types'

/** 과목 상세 정보 (과목 카드 도감과 학점 설계 센터에서 함께 쓴다) */
export function SubjectDetail({ name, area, type, credits }: { name: string; area: string; type: CourseType; credits?: number }) {
  const card = subjectByName(name)
  const d = DETAILS[name]
  const col = areaColor(area)
  const sn = suneungArea(name)
  const where = card?.track ?? (isSpecial(name) ? '특수 목적 고등학교의 전공 관련 과목' : type.startsWith('전') ? '특성화고·마이스터고' : '')
  const rows: [string, string][] = [
    ['과목 유형', `${type} — ${TYPE_DESC[type] ?? ''}`],
    ['학점', credits ? `이 학교에서는 ${credits}학점 · ${creditInfo(name, area, type)}` : creditInfo(name, area, type)],
    ['성적 기록', gradingInfo(name, area, type)],
    ['수능', sn ? `2028학년도 수능부터 ${sn}의 출제 범위에 들어가요` : '2028학년도 수능 출제 범위에는 들어가지 않아요'],
    ...(where ? [['주로 여는 학교', where] as [string, string]] : []),
  ]
  return (
    <div className="space-y-3 text-[0.95rem] leading-relaxed">
      <dl className="overflow-hidden rounded-2xl text-sm" style={{ border: `2px solid ${col.dot}` }}>
        {rows.map(([k, v], i) => (
          <div key={k} className="grid grid-cols-[5.5rem_1fr]" style={{ background: i % 2 ? '#fff' : col.bg }}>
            <dt className="px-3 py-2 font-black" style={{ color: col.fg }}>{k}</dt>
            <dd className="px-3 py-2">{v}</dd>
          </div>
        ))}
      </dl>
      {(d || card) && (
        <div>
          <b>📘 배우는 내용</b>
          {d ? <ul className="mt-1 grid gap-1 sm:grid-cols-2">{d.units.map((u) => <li key={u} className="rounded-xl bg-ivory px-3 py-1.5 text-sm">• {u}</li>)}</ul> : <p>{card!.learn}</p>}
        </div>
      )}
      {d && <p><b>🙋 이런 학생에게 잘 맞아요</b><br />{d.fit}</p>}
      {card && <p><b>🎯 관련 진로·학과 (예시)</b><br />{card.careers}</p>}
      {d && d.next.length > 0 && (
        <div><b>➡️ 이어서 살펴볼 과목</b>
          <div className="mt-1 flex flex-wrap gap-1.5">{d.next.map((n) => <span key={n} className="rounded-full bg-navy-100 px-3 py-1 text-sm font-bold">{n}</span>)}</div>
        </div>
      )}
      {card && <p><b>💡 선택할 때 고려할 점</b><br />{card.tip}</p>}
      {!d && !card && <p className="text-navy-500">이 과목에서 배우는 자세한 내용은 학교의 과목 안내 자료나 선생님께 확인해 보세요.</p>}
      <p className="text-xs text-navy-500">※ 학점·성적 기록·수능 범위는 2022 개정 교육과정과 2028 대입제도 개편 확정안 기준이에요. 실제 개설 여부와 학점은 학교마다 다르고, 제도는 바뀔 수 있어요.</p>
    </div>
  )
}
