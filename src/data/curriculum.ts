import type { Course, Curriculum, CourseType } from '../types'
import { buildPreset } from './presets'

/** 기본 예시 교육과정 (가상의 일반고). 다른 학교 유형의 예시는 presets.ts에 있습니다. */
export const buildExampleCurriculum = (): Curriculum => buildPreset('general')

export const AREAS = ['국어', '수학', '영어', '사회', '과학', '체육', '예술', '기술·가정/정보', '제2외국어/한문', '교양', '전문 교과']
export const COURSE_TYPES: CourseType[] = ['공통', '일반선택', '진로선택', '융합선택', '전문공통', '전공일반', '전공실무']

/** 교과 영역별 색상 (시간표·카드 공통) */
export const AREA_COLOR: Record<string, { bg: string; fg: string; dot: string }> = {
  국어: { bg: '#ffe3e6', fg: '#8a2433', dot: '#f2788a' },
  수학: { bg: '#dbeafe', fg: '#1e3a8a', dot: '#5b8def' },
  영어: { bg: '#ede9fe', fg: '#4c1d95', dot: '#9b8af0' },
  사회: { bg: '#fef3c7', fg: '#78350f', dot: '#f0b541' },
  과학: { bg: '#d6f5e6', fg: '#14532d', dot: '#3fbf7f' },
  체육: { bg: '#ffe8d1', fg: '#7c2d12', dot: '#f59249' },
  예술: { bg: '#fce7f3', fg: '#831843', dot: '#ec6fb0' },
  '기술·가정/정보': { bg: '#d5f4fb', fg: '#164e63', dot: '#34b7d6' },
  '제2외국어/한문': { bg: '#d9f5f0', fg: '#134e4a', dot: '#2fb8a6' },
  교양: { bg: '#ecf7c9', fg: '#3f5210', dot: '#9bc53d' },
  '전문 교과': { bg: '#e2e8f0', fg: '#1e293b', dot: '#64748b' },
  창체: { bg: '#e4dcfb', fg: '#3b2a8a', dot: '#7c6ae0' },
  공강: { bg: '#eef0f4', fg: '#5b6274', dot: '#a3a9b8' },
}
export const areaColor = (area: string) => AREA_COLOR[area] ?? { bg: '#e8ebf5', fg: '#2c3a7a', dot: '#6b7ac0' }

/** 과목들의 CSV 내보내기/불러오기 */
const HEAD = ['id', 'name', 'area', 'type', 'credits', 'grade', 'sem', 'required', 'group', 'major']
const esc = (v: unknown) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function coursesToCSV(courses: Course[]): string {
  const lines = [HEAD.join(',')]
  for (const c of courses) lines.push(HEAD.map((h) => esc(h === 'required' ? (c.required ? 'Y' : 'N') : h === 'major' ? (c.major ? 'Y' : '') : (c as any)[h])).join(','))
  return '\ufeff' + lines.join('\r\n')
}
function parseCSVLine(line: string): string[] {
  const out: string[] = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  return out.map((s) => s.trim())
}
export function csvToCourses(text: string): Course[] {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) throw new Error('데이터가 없습니다.')
  const head = parseCSVLine(lines[0]).map((h) => h.toLowerCase())
  const idx = (k: string) => head.indexOf(k)
  if (idx('name') < 0 || idx('credits') < 0 || idx('grade') < 0 || idx('sem') < 0) {
    throw new Error('첫 줄에 name, credits, grade, sem 열이 필요합니다.')
  }
  return lines.slice(1).map((l, i) => {
    const v = parseCSVLine(l)
    const get = (k: string) => (idx(k) >= 0 ? v[idx(k)] ?? '' : '')
    const grade = Number(get('grade')), sem = Number(get('sem')), credits = Number(get('credits'))
    if (![1, 2, 3].includes(grade) || ![1, 2].includes(sem) || !(credits > 0)) {
      throw new Error(`${i + 2}번째 줄: 학년(1~3)·학기(1~2)·학점을 확인하세요.`)
    }
    const type = (COURSE_TYPES as string[]).includes(get('type')) ? (get('type') as CourseType) : '일반선택'
    const req = get('required').toUpperCase()
    const group = get('group')
    return {
      id: get('id') || `x${Date.now().toString(36)}_${i}`, name: get('name'), area: get('area') || '교양', type, credits,
      grade: grade as 1 | 2 | 3, sem: sem as 1 | 2,
      required: req ? ['Y', 'TRUE', '1', '필수'].includes(req) : !group, group,
      ...(['Y', 'TRUE', '1'].includes(get('major').toUpperCase()) ? { major: true } : {}),
    }
  })
}
