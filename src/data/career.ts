import type { CareerType } from '../types'

export const TYPES: Record<CareerType, { name: string; icon: string; color: string; desc: string; majors: string[]; subjects: string[] }> = {
  human: { name: '인문', icon: '📚', color: '#f2788a', desc: '언어·문학·역사·철학처럼 사람과 생각을 깊이 탐구하는 분야',
    majors: ['국어국문학과', '사학과', '철학과', '영어영문학과', '문헌정보학과'], subjects: ['문학', '독서와 작문', '세계사', '윤리와 사상', '주제 탐구 독서'] },
  social: { name: '사회', icon: '⚖️', color: '#f0b541', desc: '사회 현상과 제도, 사람들의 관계를 분석하는 분야',
    majors: ['정치외교학과', '사회학과', '행정학과', '법학과', '심리학과', '미디어커뮤니케이션학과'], subjects: ['사회와 문화', '정치', '법과 사회', '국제 관계의 이해', '사회문제 탐구'] },
  biz: { name: '경영·경제', icon: '📈', color: '#f59249', desc: '기업 운영, 돈의 흐름, 시장을 이해하고 기획하는 분야',
    majors: ['경영학과', '경제학과', '회계학과', '무역학과', '관광경영학과'], subjects: ['경제', '금융과 경제생활', '확률과 통계', '경제 수학', '인간과 경제활동'] },
  science: { name: '자연과학', icon: '🔬', color: '#3fbf7f', desc: '자연 현상의 원리를 수학과 실험으로 밝히는 분야',
    majors: ['수학과', '물리학과', '화학과', '생명과학과', '지구환경과학과', '통계학과'], subjects: ['물리학', '화학', '생명과학', '지구과학', '미적분Ⅰ', '융합과학 탐구'] },
  eng: { name: '공학·IT', icon: '🤖', color: '#5b8def', desc: '기술로 문제를 해결하고 새로운 것을 만드는 분야',
    majors: ['컴퓨터공학과', '기계공학과', '전자공학과', '건축학과', '인공지능학과', '신소재공학과'], subjects: ['정보', '인공지능 기초', '물리학', '미적분Ⅱ', '기하', '데이터 과학'] },
  med: { name: '의약·보건', icon: '🩺', color: '#2fb8a6', desc: '사람과 동물의 생명과 건강을 지키는 분야',
    majors: ['간호학과', '의예과', '약학과', '물리치료학과', '수의예과', '임상병리학과'], subjects: ['생명과학', '화학', '세포와 물질대사', '생물의 유전', '보건'] },
  art: { name: '예술·체육', icon: '🎨', color: '#ec6fb0', desc: '몸과 감각, 창의적 표현으로 가치를 만드는 분야',
    majors: ['시각디자인학과', '실용음악과', '체육학과', '영상학과', '연극영화학과', '패션디자인학과'], subjects: ['미술 창작', '음악 연주와 창작', '스포츠 과학', '미술과 매체', '운동과 건강'] },
  edu: { name: '교육', icon: '🍎', color: '#9b8af0', desc: '사람의 성장과 배움을 돕는 분야',
    majors: ['교육학과', '초등교육과', '유아교육과', '특수교육과', '국어교육과', '수학교육과'], subjects: ['교육의 이해', '인간과 심리', '화법과 언어', '현대사회와 윤리', '사회와 문화'] },
}
export const TYPE_KEYS = Object.keys(TYPES) as CareerType[]

/** 흥미 탐색 20문항 (1: 전혀 아니다 ~ 5: 매우 그렇다) */
export const QUESTIONS: { q: string; t: CareerType }[] = [
  { q: '책을 읽고 글에 담긴 의미를 깊이 생각해 보는 것이 좋다.', t: 'human' },
  { q: '뉴스에 나오는 사회 문제가 왜 생겼는지 궁금하다.', t: 'social' },
  { q: '물건이 잘 팔리는 이유나 유행을 분석해 보는 것이 재미있다.', t: 'biz' },
  { q: '자연 현상의 원리를 실험으로 직접 확인해 보고 싶다.', t: 'science' },
  { q: '기계나 프로그램이 어떻게 작동하는지 알아보고 싶다.', t: 'eng' },
  { q: '사람의 몸과 건강에 관한 정보에 관심이 많다.', t: 'med' },
  { q: '그림·음악·영상·춤 등으로 나를 표현하는 것이 좋다.', t: 'art' },
  { q: '친구에게 모르는 것을 설명해 줄 때 뿌듯하다.', t: 'edu' },
  { q: '언어, 역사, 철학 이야기에 흥미를 느낀다.', t: 'human' },
  { q: '사람들 사이의 갈등을 공정하게 해결하는 방법에 관심이 있다.', t: 'social' },
  { q: '용돈 계획을 세우거나 돈의 흐름을 살펴보는 것이 재미있다.', t: 'biz' },
  { q: '수학 문제를 끝까지 파고들어 풀어내는 것이 즐겁다.', t: 'science' },
  { q: '코딩, 로봇, 만들기 활동에 흥미가 있다.', t: 'eng' },
  { q: '아픈 사람이나 동물을 돌보는 일에 보람을 느낀다.', t: 'med' },
  { q: '운동을 하거나 몸을 움직일 때 에너지가 생긴다.', t: 'art' },
  { q: '후배나 동생을 돕고 이끌어 주는 것이 좋다.', t: 'edu' },
  { q: '다른 나라의 문화와 국제 문제에 관심이 있다.', t: 'social' },
  { q: '모둠 활동에서 일을 기획하고 이끄는 역할이 잘 맞는다.', t: 'biz' },
  { q: '생활 속 불편한 점을 기술로 해결할 아이디어를 떠올리곤 한다.', t: 'eng' },
  { q: '색, 모양, 디자인이 예쁜 것에 자꾸 눈이 간다.', t: 'art' },
]

type Opt = { id: string; label: string; t: CareerType[] }
export const ACTIVITIES: Opt[] = [
  { id: 'a1', label: '📖 책 읽기·글쓰기', t: ['human'] }, { id: 'a2', label: '🗣️ 토론·발표하기', t: ['social', 'edu'] },
  { id: 'a3', label: '🧪 실험·관찰하기', t: ['science'] }, { id: 'a4', label: '💻 코딩·게임 만들기', t: ['eng'] },
  { id: 'a5', label: '🛠️ 조립·만들기', t: ['eng'] }, { id: 'a6', label: '🎨 그림·디자인', t: ['art'] },
  { id: 'a7', label: '🎵 음악·춤·영상', t: ['art'] }, { id: 'a8', label: '⚽ 운동·스포츠', t: ['art'] },
  { id: 'a9', label: '💰 장터·판매 기획', t: ['biz'] }, { id: 'a10', label: '🤲 봉사·돌봄 활동', t: ['med', 'edu'] },
  { id: 'a11', label: '🧑‍🏫 친구 가르쳐 주기', t: ['edu'] }, { id: 'a12', label: '🌍 여행·문화 탐방', t: ['human', 'social'] },
]
export const SCHOOL_SUBJECTS: Opt[] = [
  { id: 's1', label: '국어', t: ['human', 'edu'] }, { id: 's2', label: '영어', t: ['human', 'biz'] },
  { id: 's3', label: '수학', t: ['science', 'eng'] }, { id: 's4', label: '사회', t: ['social', 'biz'] },
  { id: 's5', label: '역사', t: ['human', 'social'] }, { id: 's6', label: '도덕', t: ['human', 'edu'] },
  { id: 's7', label: '과학', t: ['science', 'med'] }, { id: 's8', label: '기술·가정', t: ['eng', 'med'] },
  { id: 's9', label: '정보', t: ['eng'] }, { id: 's10', label: '음악', t: ['art'] },
  { id: 's11', label: '미술', t: ['art'] }, { id: 's12', label: '체육', t: ['art'] },
]
export const VALUES: Opt[] = [
  { id: 'v1', label: '🤝 다른 사람 돕기', t: ['med', 'edu'] }, { id: 'v2', label: '💡 새로운 것 만들기', t: ['eng', 'art'] },
  { id: 'v3', label: '🔎 지식 탐구', t: ['science', 'human'] }, { id: 'v4', label: '🌱 사회에 기여하기', t: ['social', 'edu'] },
  { id: 'v5', label: '💼 경제적 보상', t: ['biz'] }, { id: 'v6', label: '🏆 도전과 성취', t: ['biz', 'eng'] },
  { id: 'v7', label: '🎭 자유로운 표현', t: ['art', 'human'] }, { id: 'v8', label: '🛡️ 안정적인 생활', t: ['med', 'social'] },
]
export const JOBS: Opt[] = [
  { id: 'j1', label: '작가', t: ['human'] }, { id: 'j2', label: '번역가', t: ['human'] }, { id: 'j3', label: '기자·PD', t: ['social', 'human'] },
  { id: 'j4', label: '변호사', t: ['social'] }, { id: 'j5', label: '공무원', t: ['social'] }, { id: 'j6', label: '심리상담사', t: ['social', 'edu'] },
  { id: 'j7', label: '마케터', t: ['biz'] }, { id: 'j8', label: '창업가', t: ['biz'] }, { id: 'j9', label: '회계사', t: ['biz'] },
  { id: 'j10', label: '과학 연구원', t: ['science'] }, { id: 'j11', label: '데이터 분석가', t: ['science', 'eng'] }, { id: 'j12', label: '환경 전문가', t: ['science'] },
  { id: 'j13', label: '소프트웨어 개발자', t: ['eng'] }, { id: 'j14', label: '로봇 공학자', t: ['eng'] }, { id: 'j15', label: '건축가', t: ['eng', 'art'] },
  { id: 'j16', label: '의사', t: ['med'] }, { id: 'j17', label: '간호사', t: ['med'] }, { id: 'j18', label: '수의사', t: ['med'] },
  { id: 'j19', label: '디자이너', t: ['art'] }, { id: 'j20', label: '음악가', t: ['art'] }, { id: 'j21', label: '운동선수·트레이너', t: ['art'] },
  { id: 'j22', label: '초등 교사', t: ['edu'] }, { id: 'j23', label: '중등 교사', t: ['edu'] }, { id: 'j24', label: '유치원 교사', t: ['edu'] },
]

/** 결과 계산: 문항 평균 60% + 선택 활동 40%. 우열이 아닌 '경향'을 0~100으로 표시 */
export function calcResult(answers: number[], picks: Opt[]): Record<CareerType, number> {
  const out = {} as Record<CareerType, number>
  for (const k of TYPE_KEYS) {
    const idx = QUESTIONS.map((q, i) => (q.t === k ? i : -1)).filter((i) => i >= 0)
    const avg = idx.reduce((s, i) => s + ((answers[i] || 1) - 1) / 4, 0) / idx.length
    const extra = Math.min(4, picks.filter((p) => p.t.includes(k)).length) / 4
    out[k] = Math.round(avg * 60 + extra * 40)
  }
  return out
}
export const topTypes = (r: Record<CareerType, number> | null, n = 2): CareerType[] =>
  r ? [...TYPE_KEYS].sort((a, b) => r[b] - r[a]).slice(0, n) : []
