/**
 * 캠퍼스 맵에서 만나는 사람, 살펴보는 장소, 모으는 학점 구슬
 * - 대화 속 설명과 문제는 sources.ts에 적은 근거 자료에서 확인한 내용만 썼습니다.
 * - 좌표는 캠퍼스 지도(1200 × 760) 위의 위치입니다.
 */
export interface Npc {
  id: string
  name: string
  face: string
  /** 3D 도시에서 쓸 어른 캐릭터 모델 (public/models/<이름>.glb). 없으면 학생 캐릭터 */
  model?: string
  x: number
  y: number
  /** 어느 건물 근처에 있는지 (탐험 수첩의 힌트) */
  where: string
  lines: string[]
  q: string
  options: string[]
  a: number
  ex: string
}

export const NPCS: Npc[] = [
  { id: 'senior3', name: '3학년 선배 하늘', face: '🧑‍🎓', x: 290, y: 262, where: '학점제 본관 앞',
    lines: ['고등학교는 3년 동안 192학점을 채워야 졸업할 수 있어.', '교과 174학점에 창의적 체험활동 학점을 더한 거야.'],
    q: '그럼 창의적 체험활동은 3년 동안 몇 학점일까?', options: ['18학점', '30학점', '174학점'], a: 0,
    ex: '교과 174학점 + 창의적 체험활동 18학점 = 192학점이에요.' },
  { id: 'counselor', model: 'npc_cardigan', name: '진로 상담 선생님', face: '👩‍🏫', x: 690, y: 262, where: '진로 상담실 앞',
    lines: ['진로 검사 결과는 나를 이해하는 참고 자료예요. 정답이 아니에요.', '고등학교에 가서도 관심과 진로는 얼마든지 바뀔 수 있어요.'],
    q: '진로 탐색 결과는 어떻게 쓰면 좋을까요?', options: ['참고 자료로 삼아 여러 과목을 살펴본다', '결과에 나온 직업만 준비한다', '마음에 안 들면 그냥 무시한다'], a: 0,
    ex: '결과는 출발점이에요. 관심 가는 과목을 직접 살펴보며 나에게 맞는 길을 찾아가요.' },
  { id: 'librarian', model: 'npc_sweater', name: '사서 선생님', face: '👨‍🏫', x: 910, y: 262, where: '과목 도서관 앞',
    lines: ['고등학교 과목은 모두가 배우는 공통 과목과 골라서 듣는 선택 과목으로 나뉘어요.', '선택 과목은 일반 선택, 진로 선택, 융합 선택 세 가지예요.'],
    q: '여러 교과를 융합하거나 실생활에 응용하는 과목은 무엇일까요?', options: ['일반 선택', '융합 선택', '공통 과목'], a: 1,
    ex: '융합 선택은 교과 융합·실생활 응용 과목, 진로 선택은 심화·진로 관련 과목이에요.' },
  { id: 'curri', model: 'npc_biz', name: '교육과정 선생님', face: '🧑‍🏫', x: 110, y: 548, where: '학점 설계 센터 앞',
    lines: ['과목을 이수해야 학점을 받을 수 있어요.', '공통 과목은 수업의 3분의 2 이상 출석하고 학업성취율 40% 이상을 채워야 해요.', '선택 과목은 2026학년도부터 출석 기준만 채우면 돼요.'],
    q: '선택 과목의 학점을 받으려면 무엇이 필요할까요?', options: ['시험에서 1등급 받기', '모든 수업에서 발표하기', '수업의 3분의 2 이상 출석하기'], a: 2,
    ex: '선택 과목은 출석률, 공통 과목은 출석률과 학업성취율을 함께 봐요. (2026학년도 기준)' },
  { id: 'senior2', name: '2학년 선배 바다', face: '👩‍🎓', x: 465, y: 545, where: '시간표 제작소 앞',
    lines: ['2학년부터는 친구마다 듣는 과목이 달라서 시간표도 다 달라.', '1학점은 한 학기 동안 수업 16회를 듣는 양이야.'],
    q: '4학점짜리 과목은 한 학기에 수업을 몇 회 들을까?', options: ['16회', '40회', '64회'], a: 2,
    ex: '1학점에 16회이니까 4학점은 16 × 4 = 64회예요.' },
  { id: 'grad', model: 'npc_suit', name: '졸업생 선배', face: '🧑‍💼', x: 1090, y: 548, where: '미래 설계관 앞',
    lines: ['고등학교는 일반고, 자율고, 특목고, 특성화고처럼 유형이 여러 가지야.', '특성화고는 전문 교과를 80학점 이상, 특목고는 전공 관련 과목을 68학점 이상 배우게 되어 있어.'],
    q: '직업과 관련된 전문 교과를 실습 중심으로 많이 배우는 학교는?', options: ['특성화고', '일반고', '자율고'], a: 0,
    ex: '특성화고와 마이스터고는 전문 교과를 80학점 이상 배워요. 어느 유형이든 졸업 학점은 192학점으로 같아요.' },
  { id: 'pe', model: 'npc_tracksuit', name: '체육 선생님', face: '🤾', x: 195, y: 672, where: '운동장',
    lines: ['체육은 고등학교에서 매 학기 배우게 되어 있어요.', '체육과 예술 과목은 석차등급 없이 성취도만 기록해요.'],
    q: '체육 과목의 성적은 어떻게 기록할까요?', options: ['1등급부터 9등급', 'A·B·C 3단계 성취도', '시험 점수만'], a: 1,
    ex: '체육·예술 과목과 과학탐구실험은 A·B·C 3단계 성취도로 기록하고 석차등급은 적지 않아요.' },
]

export interface Spot { id: 'fountain' | 'pond' | 'board' | 'trophy' | 'calc' | 'sort' | 'ox' | 'arcade'; name: string; icon: string; x: number; y: number; standX: number; standY: number; where: string }

export const SPOTS_TO_SEE: Spot[] = [
  { id: 'fountain', name: '중앙 광장 분수', icon: '⛲', x: 600, y: 640, standX: 600, standY: 598, where: '캠퍼스 한가운데' },
  { id: 'board', name: '나의 설계 게시판', icon: '📋', x: 460, y: 612, standX: 460, standY: 640, where: '분수 왼쪽' },
  { id: 'trophy', name: '배지 전시대', icon: '🏆', x: 800, y: 622, standX: 800, standY: 650, where: '분수 오른쪽' },
  { id: 'pond', name: '연못 쉼터', icon: '🪷', x: 1035, y: 660, standX: 908, standY: 664, where: '캠퍼스 오른쪽 아래' },
  { id: 'ox', name: 'OX 달리기', icon: '🏃', x: 600, y: 915, standX: 600, standY: 945, where: '게임 거리 한가운데' },
  { id: 'calc', name: '학점 계산 게임방', icon: '🧮', x: 140, y: 1040, standX: 140, standY: 1080, where: '게임 거리 왼쪽' },
  { id: 'sort', name: '과목 분류 게임방', icon: '🗂️', x: 1060, y: 1040, standX: 1060, standY: 1080, where: '게임 거리 오른쪽' },
  { id: 'arcade', name: '오락실', icon: '🕹️', x: 600, y: 1330, standX: 600, standY: 1365, where: '게임 거리 맨 아래' },
]

/** 거리 게임 (살펴볼 장소 중 게임인 것) */
export const GAME_IDS = ['ox', 'calc', 'sort'] as const
/** 지도 전체 크기 */
export const WORLD = { w: 1200, h: 1400 }
/** OX 달리기 운동장: 왼쪽 O 칸, 오른쪽 X 칸 */
export const OX_FIELD = { x: 400, y: 935, w: 400, h: 215 }
export const OX_O = { x: 418, y: 965, w: 172, h: 170 }
export const OX_X = { x: 610, y: 965, w: 172, h: 170 }
/** 게임 거리의 길 (x, y, 너비, 높이) */
export const GAME_ROADS: [number, number, number, number][] = [[552, 700, 96, 120], [30, 800, 1140, 90], [252, 800, 96, 490], [852, 800, 96, 490], [30, 1200, 1140, 90]]
export const GAME_TREES: [number, number][] = [[60, 930], [220, 1150], [70, 1160], [370, 920], [370, 1160], [830, 920], [830, 1160], [980, 930], [1140, 1150], [1150, 940], [120, 1340], [320, 1350], [520, 1335], [700, 1350], [900, 1340], [1090, 1350]]

/** 연못 쉼터의 생각해 보기 (정답이 없는 질문) */
export const FREE_TIME = ['읽고 싶던 책 읽기', '과제나 복습 하기', '친구와 프로젝트 준비하기', '잠깐 쉬면서 다음 수업 준비하기']

export const COINS: { id: string; x: number; y: number }[] = [
  [120, 256], [400, 256], [500, 256], [800, 256], [1100, 256], [400, 400],
  [800, 400], [60, 540], [300, 540], [900, 540], [480, 700], [720, 700],
  [140, 845], [600, 845], [1060, 845], [300, 1040], [900, 1040], [140, 1245], [600, 1245], [1060, 1245],
].map(([x, y], i) => ({ id: `c${i + 1}`, x, y }))

export const CAMPUS_XP = { npc: 10, spot: 5, coin: 2, allCoins: 16, game: 15 }

export interface Round { q: string; options: string[]; a: number; ex: string }

/** 3D 건물 안의 활동 코너. step = 미션 화면의 단계 번호, find = 한 화면짜리 미션에서 찾아갈 제목 */
export interface RoomItem { label: string; icon: string; desc: string; step?: number; find?: string }
export const ROOMS: Record<string, RoomItem[]> = {
  m1: [
    { label: '핵심 개념 카드', icon: '📇', desc: '고교학점제의 핵심 개념을 카드로 익혀요', step: 0 },
    { label: 'OX 퀴즈', icon: '⭕', desc: '맞으면 O, 틀리면 X! 빠르게 풀어요', step: 1 },
    { label: '객관식 퀴즈', icon: '📝', desc: '보기 중에서 정답을 골라요', step: 2 },
    { label: '결과', icon: '🏁', desc: '퀴즈 결과를 보고 미션을 마쳐요', step: 3 },
  ],
  m2: [
    { label: '흥미 탐색 20문항', icon: '🔍', desc: '좋아하는 활동에 답하며 흥미를 알아봐요', step: 0 },
    { label: '나에 대해 고르기', icon: '🧩', desc: '좋아하는 활동·과목·가치를 골라요', step: 1 },
    { label: '결과 보기', icon: '📊', desc: '나의 진로 탐색 결과를 확인해요', step: 2 },
  ],
  m3: [
    { label: '과목 카드 도감', icon: '🃏', desc: '과목 카드를 뒤집어 어떤 과목인지 알아봐요', step: 0 },
    { label: '즐겨찾기와 선택 이유', icon: '⭐', desc: '관심 과목을 담고 이유를 적어요', step: 1 },
    { label: '미니 게임', icon: '🎮', desc: '과목 짝 맞추기 같은 게임을 해요', step: 2 },
    { label: '완료 확인', icon: '✅', desc: '미션 완료 조건을 확인해요', step: 3 },
  ],
  m4: [
    { label: '학교 유형 고르기', icon: '🏫', desc: '일반고·자율고·특목고·특성화고 중에서 골라요', find: '어떤 고등학교' },
    { label: '희망 진로 설정', icon: '🎯', desc: '희망 직업과 학과를 적어요', find: '희망 진로 설정' },
    { label: '과목 선택', icon: '📐', desc: '학년·학기별로 들을 과목을 골라요', find: '과목 선택' },
    { label: '선택 이유 쓰기', icon: '✍️', desc: '고른 과목의 이유를 적고 설계를 마쳐요', find: '선택 이유 쓰기' },
  ],
  m5: [
    { label: '시간표 만들기', icon: '⏰', desc: '과목 카드를 시간표 칸에 놓아요', find: '과목 카드' },
    { label: '시간표 검사', icon: '🔎', desc: '겹치거나 빠진 수업이 없는지 확인해요', find: '시간표 검사' },
  ],
  m6: [
    { label: '설계서 작성', icon: '✍️', desc: '나의 강점과 목표를 적어요', step: 0 },
    { label: '미리보기·저장', icon: '🖨️', desc: '설계서를 보고 그림이나 PDF로 저장해요', step: 1 },
    { label: '수료증', icon: '🎓', desc: '수료증을 받아요', step: 2 },
  ],
}
