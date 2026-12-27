import type { Course, Curriculum } from '../types'

export const SEMS: [1 | 2 | 3, 1 | 2][] = [[1, 1], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2]]
export const semKey = (g: number, s: number) => `${g}-${s}`

/** 해당 학기에 학생이 듣는 과목 = 필수 과목 + 고른 선택 과목 */
export function semCourses(cur: Curriculum, g: number, s: number, picks: string[]): Course[] {
  return cur.courses.filter((c) => c.grade === g && c.sem === s && (c.required || picks.includes(c.id)))
}
export const sumCredits = (cs: Course[]) => cs.reduce((x, c) => x + c.credits, 0)

export interface PlanCheck {
  perSem: { g: number; s: number; subject: number; total: number; over: boolean }[]
  groups: { id: string; name: string; g: number; s: number; pick: number; chosen: number; ok: boolean }[]
  subjectTotal: number
  total: number
  groupsOk: boolean
  totalOk: boolean
  semOk: boolean
  /** major 표시 과목(전공 관련 과목·전문 교과)의 학점 합과 기준 충족 여부 */
  tagCredits: number
  tagOk: boolean
}

/** 학교별 선택 조건 검증 */
export function checkPlan(cur: Curriculum, picks: string[]): PlanCheck {
  const perSem = SEMS.map(([g, s]) => {
    const subject = sumCredits(semCourses(cur, g, s, picks))
    const total = subject + cur.changchePerSem
    return { g, s, subject, total, over: total > cur.semMax }
  })
  const groups = cur.groups.map((gr) => {
    const chosen = cur.courses.filter((c) => c.group === gr.id && !c.required && picks.includes(c.id)).length
    return { id: gr.id, name: gr.name, g: gr.grade, s: gr.sem, pick: gr.pick, chosen, ok: chosen === gr.pick }
  })
  const subjectTotal = perSem.reduce((x, p) => x + p.subject, 0)
  const total = perSem.reduce((x, p) => x + p.total, 0)
  const tagCredits = sumCredits(cur.courses.filter((c) => c.major && (c.required || picks.includes(c.id))))
  return {
    perSem, groups, subjectTotal, total, groupsOk: groups.every((g) => g.ok), totalOk: total >= cur.gradTotal, semOk: perSem.every((p) => !p.over),
    tagCredits, tagOk: !cur.tagRule || tagCredits >= cur.tagRule.min,
  }
}

/** 체험용: 각 선택 그룹에서 앞에서부터 필요한 수만큼 자동으로 고른 예시 선택 */
export function examplePicks(cur: Curriculum, keep: string[] = []): string[] {
  const out = keep.filter((id) => cur.courses.some((c) => c.id === id && !c.required))
  // 같은 이름의 과목은 한 번만 고른다 (여러 학기에 열리는 과목)
  const names = new Set(cur.courses.filter((c) => c.required || out.includes(c.id)).map((c) => c.name))
  for (const gr of cur.groups) {
    const inGroup = cur.courses.filter((c) => c.group === gr.id && !c.required)
    let n = inGroup.filter((c) => out.includes(c.id)).length
    // 기준이 있는 학교는 전공 관련 과목(전문 교과)을 먼저 고른다
    const order = cur.tagRule ? [...inGroup].sort((x, y) => Number(!!y.major) - Number(!!x.major)) : inGroup
    for (const c of order) { if (n >= gr.pick) break; if (!out.includes(c.id) && !names.has(c.name)) { out.push(c.id); names.add(c.name); n++ } }
  }
  return out
}
