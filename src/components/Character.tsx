import { useId } from 'react'
import type { CharId } from '../types'

/** 3D 클레이 느낌의 SVG 캐릭터. level이 오르면 장식이 하나씩 늘어난다(캐릭터 성장). */
export function Character({ id, size = 120, level = 1, className = '' }: { id: CharId; size?: number; level?: number; className?: string }) {
  const u = useId().replace(/:/g, '')
  const g = (n: string) => `url(#${u}${n})`
  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} className={className} role="img"
      aria-label={id === 'boy' ? '남학생 캐릭터' : id === 'girl' ? '여학생 캐릭터' : '로봇 가이드 캐릭터'}>
      <defs>
        <radialGradient id={`${u}skin`} cx="38%" cy="30%" r="80%"><stop offset="0" stopColor="#ffe9d6" /><stop offset=".7" stopColor="#f9cfae" /><stop offset="1" stopColor="#e9b08a" /></radialGradient>
        <radialGradient id={`${u}navy`} cx="35%" cy="25%" r="90%"><stop offset="0" stopColor="#4a5cb0" /><stop offset=".7" stopColor="#27357a" /><stop offset="1" stopColor="#18214f" /></radialGradient>
        <radialGradient id={`${u}mint`} cx="35%" cy="25%" r="90%"><stop offset="0" stopColor="#a5f0dd" /><stop offset=".7" stopColor="#3ecfae" /><stop offset="1" stopColor="#22a487" /></radialGradient>
        <radialGradient id={`${u}lav`} cx="35%" cy="25%" r="90%"><stop offset="0" stopColor="#e6defe" /><stop offset=".7" stopColor="#b3a4f5" /><stop offset="1" stopColor="#8571e0" /></radialGradient>
        <radialGradient id={`${u}hair`} cx="35%" cy="20%" r="90%"><stop offset="0" stopColor="#6b5560" /><stop offset=".7" stopColor="#3b2e3a" /><stop offset="1" stopColor="#261d27" /></radialGradient>
        <radialGradient id={`${u}white`} cx="35%" cy="25%" r="90%"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#dfe3f2" /></radialGradient>
        <radialGradient id={`${u}gold`} cx="35%" cy="25%" r="90%"><stop offset="0" stopColor="#fff2b8" /><stop offset=".7" stopColor="#f6c445" /><stop offset="1" stopColor="#d99a1c" /></radialGradient>
      </defs>
      <ellipse cx="100" cy="208" rx="52" ry="8" fill="#161e45" opacity=".15" />

      {id !== 'robot' ? (
        <>
          {/* 가방 (레벨 2+) */}
          {level >= 2 && <rect x="52" y="128" width="96" height="62" rx="24" fill={g('lav')} />}
          {/* 몸 */}
          <rect x="62" y="124" width="76" height="74" rx="30" fill={id === 'boy' ? g('navy') : g('mint')} />
          <path d="M86 126h28l-14 22z" fill={g('white')} />
          <path d="M96 140h8l3 22-7 8-7-8z" fill={id === 'boy' ? g('mint') : g('navy')} />
          {/* 팔 */}
          <rect x="44" y="132" width="24" height="50" rx="12" fill={id === 'boy' ? g('navy') : g('mint')} />
          <rect x="132" y="132" width="24" height="50" rx="12" fill={id === 'boy' ? g('navy') : g('mint')} />
          <circle cx="56" cy="184" r="11" fill={g('skin')} />
          <circle cx="144" cy="184" r="11" fill={g('skin')} />
          {/* 머리 */}
          {id === 'girl' && <><ellipse cx="46" cy="96" rx="20" ry="34" fill={g('hair')} /><ellipse cx="154" cy="96" rx="20" ry="34" fill={g('hair')} /></>}
          <circle cx="100" cy="78" r="56" fill={g('skin')} />
          {id === 'boy'
            ? <path d="M44 74c-2-36 24-56 56-56s60 20 56 56c-10-16-24-26-40-28-10 10-30 18-52 16-8 2-14 6-20 12z" fill={g('hair')} />
            : <path d="M42 84c-6-42 22-68 58-68s64 26 58 68c-8-20-20-32-36-36-16 12-40 16-60 14-10 4-16 12-20 22z" fill={g('hair')} />}
          {id === 'girl' && <circle cx="140" cy="38" r="9" fill={g('mint')} />}
          {/* 얼굴 */}
          <ellipse cx="80" cy="86" rx="7" ry="9" fill="#261d27" /><ellipse cx="120" cy="86" rx="7" ry="9" fill="#261d27" />
          <circle cx="82.5" cy="82.5" r="2.6" fill="#fff" /><circle cx="122.5" cy="82.5" r="2.6" fill="#fff" />
          <ellipse cx="66" cy="102" rx="9" ry="6" fill="#ff9aa8" opacity=".55" /><ellipse cx="134" cy="102" rx="9" ry="6" fill="#ff9aa8" opacity=".55" />
          <path d="M88 104q12 12 24 0" stroke="#7a3b3b" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          {level >= 2 && <rect x="50" y="130" width="100" height="58" rx="22" fill={g('navy')} />}
          <rect x="60" y="126" width="80" height="72" rx="26" fill={g('lav')} />
          <rect x="78" y="144" width="44" height="30" rx="10" fill={g('navy')} />
          <circle cx="90" cy="159" r="5" fill="#8fe6d0" /><circle cx="110" cy="159" r="5" fill="#ffd166" />
          <rect x="40" y="134" width="22" height="46" rx="11" fill={g('lav')} /><rect x="138" y="134" width="22" height="46" rx="11" fill={g('lav')} />
          <circle cx="51" cy="184" r="11" fill={g('mint')} /><circle cx="149" cy="184" r="11" fill={g('mint')} />
          <rect x="96" y="10" width="8" height="22" rx="4" fill={g('navy')} /><circle cx="100" cy="10" r="9" fill={g('mint')} />
          <rect x="30" y="72" width="16" height="30" rx="8" fill={g('mint')} /><rect x="154" y="72" width="16" height="30" rx="8" fill={g('mint')} />
          <rect x="40" y="28" width="120" height="104" rx="40" fill={g('white')} />
          <rect x="54" y="52" width="92" height="56" rx="24" fill={g('navy')} />
          <ellipse cx="80" cy="78" rx="9" ry="11" fill="#8fe6d0" /><ellipse cx="120" cy="78" rx="9" ry="11" fill="#8fe6d0" />
          <circle cx="83" cy="74" r="3" fill="#fff" /><circle cx="123" cy="74" r="3" fill="#fff" />
          <path d="M90 94q10 8 20 0" stroke="#8fe6d0" strokeWidth="4" fill="none" strokeLinecap="round" />
        </>
      )}

      {/* 메달 (레벨 3+) */}
      {level >= 3 && <g><path d="M92 150l8 14 8-14" stroke="#ec6fb0" strokeWidth="5" fill="none" /><circle cx="100" cy="172" r="10" fill={g('gold')} /><path d="M100 166l2 4 4 .5-3 3 .8 4.3-3.8-2-3.8 2 .8-4.3-3-3 4-.5z" fill="#fff" /></g>}
      {/* 학사모 (레벨 4+) */}
      {level >= 4 && <g><path d="M100 2 46 22l54 20 54-20z" fill={g('navy')} /><path d="M70 32v12c0 6 14 10 30 10s30-4 30-10V32l-30 11z" fill={g('navy')} /><path d="M150 23v22" stroke="#f6c445" strokeWidth="3" /><circle cx="150" cy="48" r="5" fill={g('gold')} /></g>}
      {/* 반짝임 (레벨 5+) */}
      {level >= 5 && <g fill="#f6c445"><path d="M22 60l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /><path d="M178 120l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" /><path d="M172 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /></g>}
    </svg>
  )
}

export const CHAR_NAMES: Record<CharId, string> = { boy: '든든한 하루', girl: '씩씩한 나래', robot: '가이드 큐비' }
