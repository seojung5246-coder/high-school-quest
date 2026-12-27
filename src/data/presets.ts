import type { Course, CourseType, Curriculum, Group } from '../types'

/**
 * 학교 유형별 예시 교육과정 (모두 가상의 학교)
 * - 과목명과 과목 유형은 2022 개정 교육과정(보통 교과 표5·표6, 전문 교과)을 따랐습니다.
 * - 어느 학기에 어떤 과목을 몇 학점으로 여는지, 무엇이 학교 지정인지는 학교마다 다릅니다.
 *   실제 학교 편제표를 받으면 강사용 화면에서 수정하세요.
 * - 과목명 끝의 ★는 "전공 관련 과목(특목고)" 또는 "전문 교과(특성화고)"라는 표시이고, 화면에는 나오지 않습니다.
 */
export type SchoolTypeKey = 'general' | 'jasa' | 'science' | 'foreign' | 'voc'
/** 예시 편제표를 고치면 이 숫자를 올린다. 저장된 예전 예시는 새 예시로 바뀐다 */
export const EXAMPLE_VERSION = 2

const G: CourseType = '공통', I: CourseType = '일반선택', J: CourseType = '진로선택', U: CourseType = '융합선택'
const PC: CourseType = '전문공통', PG: CourseType = '전공일반', PS: CourseType = '전공실무'
type Row = [name: string, area: string, type: CourseType, credits: number, group?: string]
type Plan = Record<string, Row[]>
type GroupDefs = Record<string, [id: string, pick: number, label: string][]>

const KO = '국어', MA = '수학', EN = '영어', SO = '사회', SC = '과학', PE = '체육', AR = '예술', TI = '기술·가정/정보', FL = '제2외국어/한문', LA = '교양', VO = '전문 교과'
const many = (names: string[], area: string, type: CourseType, credits: number, group: string): Row[] => names.map((n) => [n, area, type, credits, group])

/** 1학년 공통 과목 (학점만 학교 유형에 따라 다르게) */
const first = (sem: 1 | 2, c: { ko: number; ma: number; en: number; so: number; sc: number; lab?: boolean }, extra: Row[]): Row[] => [
  [`공통국어${sem}`, KO, G, c.ko], [`공통수학${sem}`, MA, G, c.ma], [`공통영어${sem}`, EN, G, c.en],
  [`한국사${sem}`, SO, G, 3], [`통합사회${sem}`, SO, G, c.so], [`통합과학${sem}`, SC, G, c.sc],
  ...(c.lab === false ? [] : [[`과학탐구실험${sem}`, SC, G, 1] as Row]),
  [`체육${sem}`, PE, I, 2], ...extra,
]
const FULL = { ko: 4, ma: 4, en: 4, so: 4, sc: 4 }

const A21: Row[] = [...many(['세계시민과 지리', '세계사', '사회와 문화', '현대사회와 윤리'], SO, I, 4, 'A'), ...many(['물리학', '화학', '생명과학', '지구과학'], SC, I, 4, 'A')]
const B21: Row[] = [...many(['일본어', '중국어', '한문'], FL, I, 3, 'B'), ['정보', TI, I, 3, 'B'], ['기술·가정', TI, I, 3, 'B']]
const A22: Row[] = [...many(['한국지리 탐구', '동아시아 역사 기행', '정치', '법과 사회', '경제'], SO, J, 4, 'A'), ...many(['역학과 에너지', '물질과 에너지', '세포와 물질대사', '지구시스템과학'], SC, J, 4, 'A')]
const B22: Row[] = [['인공지능 기초', TI, J, 3, 'B'], ...many(['인간과 심리', '교육의 이해', '보건'], LA, J, 3, 'B'), ['로봇과 공학세계', TI, J, 3, 'B']]
const B31: Row[] = [...many(['논리와 사고', '인간과 철학'], LA, J, 3, 'B'), ['데이터 과학', TI, J, 3, 'B'], ['한문 고전 읽기', FL, J, 3, 'B']]
const B32: Row[] = [...many(['인간과 경제활동', '논술'], LA, U, 3, 'B'), ...many(['생태와 환경', '진로와 직업'], LA, I, 3, 'B')]
const SECOND_1: Row[] = [['화법과 언어', KO, I, 4], ['대수', MA, I, 4], ['영어Ⅰ', EN, I, 4], ['운동과 건강', PE, J, 2], ...A21, ...B21]
const SECOND_2: Row[] = [['독서와 작문', KO, I, 4], ['미적분Ⅰ', MA, I, 4], ['영어Ⅱ', EN, I, 4], ['스포츠 문화', PE, J, 2], ...A22, ...B22]

const general: Plan = {
  '1-1': first(1, FULL, [['음악', AR, I, 3]]),
  '1-2': first(2, FULL, [['미술', AR, I, 3]]),
  '2-1': SECOND_1,
  '2-2': SECOND_2,
  '3-1': [
    ['문학', KO, I, 4], ['영어 독해와 작문', EN, I, 4], ['스포츠 생활1', PE, U, 2],
    ['확률과 통계', MA, I, 4, 'C'], ...many(['미적분Ⅱ', '기하', '경제 수학', '인공지능 수학'], MA, J, 4, 'C'),
    ...many(['윤리와 사상', '국제 관계의 이해'], SO, J, 4, 'A'), ...many(['금융과 경제생활', '사회문제 탐구'], SO, U, 4, 'A'),
    ...many(['전자기와 양자', '화학 반응의 세계', '생물의 유전', '행성우주과학'], SC, J, 4, 'A'),
    ...many(['미술 창작', '음악 연주와 창작', '음악 감상과 비평', '미술 감상과 비평'], AR, J, 4, 'D'), ...B31,
  ],
  '3-2': [
    ['주제 탐구 독서', KO, J, 4], ['세계 문화와 영어', EN, U, 4], ['스포츠 생활2', PE, U, 2],
    ...many(['실용 통계', '수학과제 탐구'], MA, U, 4, 'C'), ...many(['심화 영어', '영미 문학 읽기'], EN, J, 4, 'C'), ['매체 의사소통', KO, U, 4, 'C'],
    ...many(['여행지리', '역사로 탐구하는 현대 세계', '기후변화와 지속가능한 세계', '윤리문제 탐구'], SO, U, 4, 'A'),
    ...many(['과학의 역사와 문화', '기후변화와 환경생태', '융합과학 탐구'], SC, U, 4, 'A'),
    ...many(['소프트웨어와 생활', '창의 공학 설계'], TI, U, 4, 'F'), ...many(['일본 문화', '언어생활과 한자'], FL, U, 4, 'F'), ...B32,
  ],
}
const generalGroups: GroupDefs = {
  '2-1': [['A', 3, '탐구 선택'], ['B', 1, '생활·교양 선택']],
  '2-2': [['A', 3, '탐구 선택'], ['B', 1, '생활·교양 선택']],
  '3-1': [['C', 1, '수학 선택'], ['A', 2, '탐구 선택'], ['D', 1, '예술 선택'], ['B', 1, '생활·교양 선택']],
  '3-2': [['C', 1, '심화 선택'], ['A', 2, '탐구 선택'], ['F', 1, '정보·외국어 선택'], ['B', 1, '교양 선택']],
}

const jasa: Plan = {
  '1-1': general['1-1'], '1-2': general['1-2'], '2-1': SECOND_1, '2-2': SECOND_2,
  '3-1': [
    ['문학', KO, I, 4], ['확률과 통계', MA, I, 4], ['영어 독해와 작문', EN, I, 4], ['스포츠 생활1', PE, U, 2],
    ...many(['미적분Ⅱ', '기하'], MA, J, 4, 'S'), ...many(['전자기와 양자', '화학 반응의 세계', '생물의 유전'], SC, J, 4, 'S'),
    ...many(['윤리와 사상', '국제 관계의 이해'], SO, J, 4, 'S'), ['금융과 경제생활', SO, U, 4, 'S'],
    ['과학과제 연구', SC, J, 4, 'S'], ['사회과제 연구', SO, U, 4, 'S'], ...B31,
  ],
  '3-2': [
    ['주제 탐구 독서', KO, J, 4], ['영어 발표와 토론', EN, J, 4], ['스포츠 생활2', PE, U, 2],
    ['인공지능 수학', MA, J, 4, 'S'], ...many(['고급 물리학', '고급 화학', '고급 생명과학'], SC, J, 4, 'S'),
    ...many(['융합과학 탐구', '기후변화와 환경생태'], SC, U, 4, 'S'), ...many(['사회문제 탐구', '여행지리', '역사로 탐구하는 현대 세계'], SO, U, 4, 'S'),
    ...many(['국제 관계와 국제기구', '세계 문제와 미래 사회'], SO, J, 4, 'S'), ...B32,
  ],
}
const jasaGroups: GroupDefs = {
  '2-1': generalGroups['2-1'], '2-2': generalGroups['2-2'],
  '3-1': [['S', 3, '심화·과제 연구 선택'], ['B', 1, '생활·교양 선택']],
  '3-2': [['S', 4, '심화·융합 선택'], ['B', 1, '교양 선택']],
}

const ADV = ['고급 물리학★', '고급 화학★', '고급 생명과학★', '고급 지구과학★']
const LABS = ['물리학 실험★', '화학 실험★', '생명과학 실험★', '지구과학 실험★']
const science: Plan = {
  '1-1': first(1, { ko: 3, ma: 4, en: 3, so: 4, sc: 4 }, [['음악', AR, I, 3], ['정보', TI, I, 2]]),
  '1-2': first(2, { ko: 3, ma: 4, en: 3, so: 4, sc: 4 }, [['미술', AR, I, 2], ['정보과학★', TI, J, 3]]),
  '2-1': [['대수', MA, I, 4], ['전문 수학★', MA, J, 5], ...many(['물리학', '화학', '생명과학', '지구과학'], SC, I, 3, ''), ['영어Ⅰ', EN, I, 2], ['화법과 언어', KO, I, 2], ['운동과 건강', PE, J, 2], ['진로와 직업', LA, I, 2]],
  '2-2': [['미적분Ⅰ', MA, I, 4], ['이산 수학★', MA, J, 5], ['영어Ⅱ', EN, I, 3], ['스포츠 문화', PE, J, 1], ...many(ADV, SC, J, 6, 'Q'), ...many(LABS, SC, U, 4, 'R')],
  '3-1': [['고급 미적분★', MA, J, 5], ['과학과제 연구★', SC, J, 6], ['확률과 통계', MA, I, 2], ['스포츠 생활1', PE, U, 2], ['논술', LA, U, 2], ...many(ADV, SC, J, 6, 'Q')],
  '3-2': [
    ['영어 독해와 작문', EN, I, 3], ['스포츠 생활2', PE, U, 2], ['인간과 철학', LA, J, 3],
    ...many(['고급 대수★', '고급 기하★'], MA, J, 5, 'M'), ...many(LABS, SC, U, 4, 'R'),
    ...many(['독서와 작문', '문학'], KO, I, 4, 'L'), ['영미 문학 읽기', EN, J, 4, 'L'], ['세계 문화와 영어', EN, U, 4, 'L'],
  ],
}
const scienceGroups: GroupDefs = {
  '2-2': [['Q', 2, '고급 과학 선택'], ['R', 1, '과학 실험 선택']],
  '3-1': [['Q', 2, '고급 과학 선택']],
  '3-2': [['M', 1, '고급 수학 선택'], ['R', 3, '과학 실험 선택'], ['L', 1, '국어·영어 선택']],
}

const foreign: Plan = {
  '1-1': first(1, { ko: 3, ma: 3, en: 4, so: 4, sc: 4 }, [['전공 기초 중국어★', FL, J, 5]]),
  '1-2': first(2, { ko: 3, ma: 3, en: 4, so: 4, sc: 4 }, [['중국어 회화Ⅰ★', FL, J, 5]]),
  '2-1': [['중국어 독해와 작문Ⅰ★', FL, J, 6], ['심화 영어 회화Ⅰ★', EN, J, 4], ['영어Ⅰ', EN, I, 4], ['대수', MA, I, 4], ['독서와 작문', KO, I, 4], ['운동과 건강', PE, J, 2], ['음악', AR, I, 3], ['미술', AR, I, 2]],
  '2-2': [
    ['중국어 회화Ⅱ★', FL, J, 6], ['심화 영어 독해Ⅰ★', EN, J, 5], ['영어Ⅱ', EN, I, 4], ['확률과 통계', MA, I, 4], ['스포츠 문화', PE, J, 2],
    ...many(['비교 문화★', '한국 사회의 이해★'], SO, J, 4, 'A'), ...many(['세계사', '세계시민과 지리', '사회와 문화'], SO, I, 4, 'A'),
  ],
  '3-1': [
    ['중국어 독해와 작문Ⅱ★', FL, J, 6], ['심화 영어 작문Ⅰ★', EN, J, 4], ['문학', KO, I, 3], ['스포츠 생활1', PE, U, 2], ['논술', LA, U, 3],
    ...many(['국제 정치★', '국제 경제★', '지역 이해★'], SO, J, 4, 'N'), ...many(['국제 관계의 이해', '경제', '정치'], SO, J, 4, 'N'),
    ...many(['인간과 심리', '논리와 사고', '인간과 철학', '교육의 이해'], LA, J, 3, 'B'),
  ],
  '3-2': [
    ['심화 중국어★', FL, J, 5], ['중국 문화★', FL, U, 4], ['심화 영어 회화Ⅱ★', EN, J, 4], ['스포츠 생활2', PE, U, 2],
    ...many(['세계 문제와 미래 사회★', '국제 관계와 국제기구★', '현대 세계의 변화★', '국제법★'], SO, J, 4, 'N'), ...many(['여행지리', '사회문제 탐구'], SO, U, 4, 'N'),
    ...many(['생태와 환경', '진로와 직업'], LA, I, 3, 'B'), ['인간과 경제활동', LA, U, 3, 'B'], ['보건', LA, J, 3, 'B'],
  ],
}
const foreignGroups: GroupDefs = {
  '2-2': [['A', 2, '사회 선택']],
  '3-1': [['N', 2, '국제·사회 선택'], ['B', 1, '교양 선택']],
  '3-2': [['N', 2, '국제·사회 선택'], ['B', 2, '교양 선택']],
}

const jobRows = (g: string, more: Row[] = []): Row[] => [['직무 수학', MA, J, 3, g], ['직무 영어', EN, J, 3, g], ['직무 의사소통', KO, J, 3, g], ['영어Ⅰ', EN, I, 3, g], ...more]
const VOC = { ko: 3, ma: 3, en: 3, so: 3, sc: 3, lab: false }
const voc: Plan = {
  '1-1': first(1, VOC, [['음악', AR, I, 3], ['성공적인 직업 생활★', VO, PC, 2], ['프로그래밍★', VO, PG, 4]]),
  '1-2': first(2, VOC, [['미술', AR, I, 3], ['디지털과 직업 생활★', VO, PC, 2], ['컴퓨터 시스템 일반★', VO, PG, 4]]),
  '2-1': [
    ['화법과 언어', KO, I, 3], ['운동과 건강', PE, J, 2], ['노동 인권과 산업 안전 보건★', VO, PC, 2],
    ['자료 구조★', VO, PG, 5], ['정보 처리와 관리★', VO, PG, 4], ['컴퓨터 네트워크★', VO, PG, 4],
    ...many(['응용 프로그래밍 개발★', '응용 프로그래밍 화면 구현★', '네트워크 구축★'], VO, PS, 6, 'P'), ...jobRows('B'),
  ],
  '2-2': [
    ['스포츠 문화', PE, J, 2], ['알고리즘 설계★', VO, PG, 5], ['인공지능 일반★', VO, PG, 4],
    ...many(['응용 프로그래밍 개발★', '응용 프로그래밍 화면 구현★', '데이터베이스 프로그래밍★', '네트워크 프로그래밍★', '시스템 프로그래밍★'], VO, PS, 6, 'P'),
    ...jobRows('B', [['독서와 작문', KO, I, 3, 'B']]),
  ],
  '3-1': [
    ['스포츠 생활1', PE, U, 2], ['사물 인터넷과 센서 제어★', VO, PG, 4], ['진로와 직업', LA, I, 2],
    ...many(['데이터베이스 프로그래밍★', '시스템 프로그래밍★', '빅 데이터 분석★', '인공지능 모델링★', '정보 보호 관리★', '시스템 관리 및 지원★'], VO, PS, 6, 'P'),
    ...many(['인간과 심리', '논리와 사고', '인간과 철학'], LA, J, 3, 'K'),
  ],
  '3-2': [
    ['스포츠 생활2', PE, U, 2], ['컴퓨터 구조★', VO, PG, 6],
    ...many(['빅 데이터 분석★', '인공지능 모델링★', '정보 보호 관리★', '컴퓨터 보안★', '사물 인터넷 서비스 기획★', '네트워크 프로그래밍★', '시스템 관리 및 지원★'], VO, PS, 6, 'P'),
    ...many(['인간과 경제활동', '논술'], LA, U, 3, 'K'), ['생태와 환경', LA, I, 3, 'K'], ['보건', LA, J, 3, 'K'],
  ],
}
const vocGroups: GroupDefs = {
  '2-1': [['P', 1, '전공 실무 선택'], ['B', 1, '국어·수학·영어 선택']],
  '2-2': [['P', 2, '전공 실무 선택'], ['B', 2, '국어·수학·영어 선택']],
  '3-1': [['P', 3, '전공 실무 선택'], ['K', 1, '교양 선택']],
  '3-2': [['P', 3, '전공 실무 선택'], ['K', 1, '교양 선택']],
}

export interface SchoolTypeInfo {
  key: SchoolTypeKey
  icon: string
  label: string
  /** 예시 학교 이름 */
  school: string
  summary: string
  /** 공식 편성 기준에서 확인한 사실 */
  facts: string[]
  note: string
}

export const SCHOOL_TYPES: SchoolTypeInfo[] = [
  { key: 'general', icon: '🏫', label: '일반고', school: '예시고등학교',
    summary: '여러 교과를 고르게 배우면서, 2학년부터 진로에 맞는 과목을 골라 듣는 학교예요.',
    facts: ['교과 174학점 가운데 교과(군)별 필수 이수 학점은 84학점, 나머지 90학점은 자율 이수 학점', '국어·수학·영어 학점의 합은 81학점을 넘지 않게 편성'],
    note: '선택 과목의 종류와 선택 방법은 학교마다 달라요.' },
  { key: 'jasa', icon: '🏛️', label: '자율고 (자사고·자공고)', school: '예시자율고등학교',
    summary: '교육과정을 학교가 더 자율적으로 짤 수 있는 학교예요. 자율형 사립고(자사고)와 자율형 공립고(자공고)가 있어요.',
    facts: ['교과(군)별 필수 이수 학점의 합이 75학점으로, 일반고(84학점)보다 적어 학교가 정할 수 있는 범위가 넓음', '졸업에 필요한 학점(192학점)과 과목 종류(보통 교과)는 일반고와 같음'],
    note: '이 예시는 3학년에 심화·과제 연구 과목을 많이 연 가상의 학교예요. 실제 학교의 편성은 학교마다 달라요.' },
  { key: 'science', icon: '🔬', label: '특목고 · 과학 계열 (과학고)', school: '예시과학고등학교',
    summary: '수학·과학 분야를 깊이 배우는 특수 목적 고등학교예요. 전공 과목이 많아서 고를 수 있는 폭은 좁은 편이에요.',
    facts: ['교과(군)별 필수 이수 학점의 합은 75학점', '전공 관련 과목(과학 계열 선택 과목)을 68학점 이상 이수하도록 편성', '과학 계열 과목: 전문 수학, 고급 미적분, 고급 물리학, 과학과제 연구, 물리학 실험, 정보과학 등'],
    note: '특목고에는 과학 계열 말고도 외국어·국제 계열, 예술 계열, 체육 계열, 마이스터고가 있어요.' },
  { key: 'foreign', icon: '🌏', label: '특목고 · 외국어 계열 (외국어고)', school: '예시외국어고등학교 (중국어과)',
    summary: '전공 외국어와 영어를 깊이 배우는 특수 목적 고등학교예요. 이 예시는 중국어과로 만들었어요.',
    facts: ['교과(군)별 필수 이수 학점의 합은 75학점', '전공 관련 과목을 68학점 이상 이수하도록 편성', '외국어 계열은 전공 관련 과목의 60% 이상을 전공 외국어 과목으로 편성'],
    note: '전공 언어(독일어·프랑스어·스페인어·중국어·일본어·러시아어·아랍어·베트남어)는 학교와 학과마다 달라요.' },
  { key: 'voc', icon: '🛠️', label: '특성화고 (마이스터고도 같은 기준)', school: '예시특성화고등학교 (소프트웨어과)',
    summary: '직업과 관련된 전문 교과를 실습 중심으로 배우는 학교예요. 이 예시는 정보·통신 교과(군)의 소프트웨어과로 만들었어요.',
    facts: ['보통 교과 필수 이수 학점은 64학점, 전문 교과는 80학점 이상, 자율 이수 학점은 30학점', '전문 교과는 전문 공통 · 전공 일반 · 전공 실무 과목으로 나뉨', '전문 공통 과목: 성공적인 직업 생활, 노동 인권과 산업 안전 보건, 디지털과 직업 생활'],
    note: '학과에 따라 배우는 전문 교과가 완전히 달라요. 경영·금융, 보건·복지, 디자인, 미용, 조리, 기계, 전기·전자 등 여러 교과(군)이 있어요.' },
]
export const schoolTypeInfo = (key?: string) => SCHOOL_TYPES.find((t) => t.key === key) ?? SCHOOL_TYPES[0]

const DATA: Record<SchoolTypeKey, { plan: Plan; groups: GroupDefs; tagRule?: { label: string; min: number } }> = {
  general: { plan: general, groups: generalGroups },
  jasa: { plan: jasa, groups: jasaGroups },
  science: { plan: science, groups: scienceGroups, tagRule: { label: '전공 관련 과목', min: 68 } },
  foreign: { plan: foreign, groups: foreignGroups, tagRule: { label: '전공 관련 과목', min: 68 } },
  voc: { plan: voc, groups: vocGroups, tagRule: { label: '전문 교과', min: 80 } },
}

export function buildPreset(key: SchoolTypeKey = 'general'): Curriculum {
  const d = DATA[key] ?? DATA.general
  const info = schoolTypeInfo(key)
  const prefix = key === 'general' ? 'c' : `${key}_`
  const courses: Course[] = []
  const groups: Group[] = []
  for (const sk of Object.keys(d.plan)) {
    const [g, s] = sk.split('-').map(Number) as [1 | 2 | 3, 1 | 2]
    d.plan[sk].forEach((r, i) => {
      const tagged = r[0].endsWith('★')
      courses.push({
        id: `${prefix}${g}${s}_${i + 1}`, name: r[0].replace('★', ''), area: r[1], type: r[2], credits: r[3],
        grade: g, sem: s, required: !r[4], group: r[4] ? `${sk}-${r[4]}` : '', ...(tagged ? { major: true } : {}),
      })
    })
    for (const [gid, pick, label] of d.groups[sk] ?? []) groups.push({ id: `${sk}-${gid}`, name: `${label} (${gid})`, grade: g, sem: s, pick })
  }
  return {
    schoolName: info.school, isExample: true, schoolType: key, version: EXAMPLE_VERSION, courses, groups,
    changchePerSem: 3, gradTotal: 192, semMax: 34, minReasons: 3, ...(d.tagRule ? { tagRule: d.tagRule } : {}),
  }
}
