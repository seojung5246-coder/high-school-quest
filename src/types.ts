export type CharId = 'boy' | 'boy2' | 'boy3' | 'boy4' | 'girl' | 'girl2' | 'girl3' | 'girl4' | 'girl5' | 'girl6' | 'girl7' | 'robot'
export type MissionId = 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6'
export type CareerType = 'human' | 'social' | 'biz' | 'science' | 'eng' | 'med' | 'art' | 'edu'
export type CourseType = '공통' | '일반선택' | '진로선택' | '융합선택' | '전문공통' | '전공일반' | '전공실무'

/** 학교 편제표의 과목 1줄 */
export interface Course {
  id: string
  name: string
  area: string
  type: CourseType
  credits: number
  grade: 1 | 2 | 3
  sem: 1 | 2
  required: boolean
  /** 선택 그룹 id (필수 과목은 빈 문자열) */
  group: string
  /** 전공 관련 과목(특목고) 또는 전문 교과(특성화고) 여부 */
  major?: boolean
}

/** 선택 그룹: 해당 학기에서 pick개를 골라야 한다 */
export interface Group {
  id: string
  name: string
  grade: 1 | 2 | 3
  sem: 1 | 2
  pick: number
}

export interface Curriculum {
  schoolName: string
  isExample: boolean
  courses: Course[]
  groups: Group[]
  /** 학기당 창의적 체험활동 학점(=주당 시간) */
  changchePerSem: number
  /** 졸업 최소 학점 */
  gradTotal: number
  /** 학기당 최대 학점(검증용) */
  semMax: number
  /** 선택 이유를 써야 하는 최소 과목 수 */
  minReasons: number
  /** 학교 유형 (general, jasa, science, foreign, voc) */
  schoolType?: string
  /** 예시 편제표의 판 번호 */
  version?: number
  /** major 표시 과목을 몇 학점 이상 들어야 하는지 (예: 전공 관련 과목 68학점, 전문 교과 80학점) */
  tagRule?: { label: string; min: number }
}

export interface OXQ { id: string; q: string; a: boolean; ex: string }
export interface MCQ { id: string; q: string; options: string[]; a: number; ex: string }

export type LockMode = 'auto' | 'open' | 'locked'

export interface AdminConfig {
  pin: string
  locks: Record<MissionId, LockMode>
  timer: { enabled: boolean; ox: number; mc: number }
  ox: OXQ[]
  mc: MCQ[]
  curriculum: Curriculum
  /** 학생이 다른 학교 유형의 예시 교육과정을 골라 볼 수 있는지 */
  allowTypeChoice: boolean
  timetable: { periods: number; maxFree: number; maxSamePerDay: number }
}

export interface Profile { school: string; grade: string; name: string; char: CharId }

export interface StudentState {
  profile: Profile | null
  awarded: Record<string, number>
  badges: string[]
  done: Record<MissionId, boolean>
  m1: { seen: number[]; oxDone: boolean; mcDone: boolean; oxScore: number; mcScore: number; comboMax: number }
  m2: {
    answers: number[]
    activities: string[]
    subjects: string[]
    values: string[]
    jobs: string[]
    jobText: string
    result: Record<CareerType, number> | null
  }
  m3: {
    flipped: string[]
    favs: Record<string, string>
    games: { match: boolean; name: boolean; combo: boolean }
    comboMajor: string
    comboPick: string[]
  }
  m4: { job: string; major: string; picks: string[]; reasons: Record<string, string>; confirmed: boolean; schoolType: string }
  m5: { tables: Record<string, Record<string, string>> }
  m6: { strengths: string[]; goals: string[]; plan: string; cheer: string; grade: number }
  /** 캠퍼스 탐험 기록: 대화한 사람, 살펴본 장소, 모은 별 조각, 분수에 적은 다짐, 연못에서 고른 공강 계획 */
  campus: { talked: string[]; seen: string[]; coins: string[]; wish: string; free: string }
}

export type View = 'home' | MissionId | 'admin'
