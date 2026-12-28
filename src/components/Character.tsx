import type { CharId } from '../types'

/** 캐릭터 그림 파일 주소 (public/chars) */
export const charSrc = (id: CharId | 'group') => `${import.meta.env.BASE_URL}chars/${id}.webp`

export const CHAR_IDS: CharId[] = ['boy', 'boy2', 'boy3', 'boy4', 'girl', 'girl2', 'girl3', 'girl4', 'girl5', 'girl6', 'girl7', 'robot']
export const CHAR_NAMES: Record<CharId, string> = { boy: '든든한 하루', boy2: '꼼꼼한 도윤', girl: '씩씩한 나래', girl2: '다정한 소미', girl3: '똑똑한 채아', boy3: '느긋한 이든', boy4: '용감한 태오', girl4: '당찬 서우', girl5: '명랑한 보리', girl6: '활발한 다온', girl7: '차분한 리아', robot: '가이드 큐비' }
export const CHAR_KIND: Record<CharId, string> = { boy: '남학생', boy2: '남학생', girl: '여학생', girl2: '여학생', girl3: '여학생', boy3: '남학생', boy4: '남학생', girl4: '여학생', girl5: '여학생', girl6: '여학생', girl7: '여학생', robot: '로봇 가이드' }

/** 클레이 캐릭터 그림. level이 오르면 장식이 하나씩 늘어난다(캐릭터 성장). */
export function Character({ id, size = 120, level = 1, className = '' }: { id: CharId; size?: number; level?: number; className?: string }) {
  const h = size * 1.3
  const deco = Math.max(12, size * 0.26)
  return (
    <span className={`relative inline-block ${className}`} style={{ width: size, height: h }} role="img" aria-label={`${CHAR_KIND[id]} 캐릭터 ${CHAR_NAMES[id]}`}>
      <img src={charSrc(id)} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom' }} />
      {level >= 2 && <span aria-hidden className="absolute" style={{ left: 0, bottom: '6%', fontSize: deco, lineHeight: 1 }}>🎒</span>}
      {level >= 3 && <span aria-hidden className="absolute" style={{ right: 0, bottom: '30%', fontSize: deco, lineHeight: 1 }}>🏅</span>}
      {level >= 4 && <span aria-hidden className="absolute left-1/2 -translate-x-1/2" style={{ top: -deco * 0.7, fontSize: deco * 1.1, lineHeight: 1 }}>🎓</span>}
      {level >= 5 && <span aria-hidden className="absolute" style={{ right: 0, top: '4%', fontSize: deco * 0.9, lineHeight: 1 }}>✨</span>}
    </span>
  )
}
