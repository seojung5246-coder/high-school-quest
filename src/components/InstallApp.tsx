import { useEffect, useState } from 'react'
import { Modal } from './ui'
import { play } from '../lib/sound'

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let saved: Prompt | null = null
const subs = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); saved = e as Prompt; subs.forEach((f) => f()) })
  window.addEventListener('appinstalled', () => { saved = null; subs.forEach((f) => f()) })
}
const standalone = () => typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)

/** 홈 화면(바탕 화면)에 앱으로 설치하는 버튼. 이미 앱으로 열었으면 보이지 않는다 */
export function InstallApp({ dark }: { dark?: boolean }) {
  const [, tick] = useState(0)
  const [help, setHelp] = useState(false)
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  if (standalone()) return null
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const click = async () => {
    play('click')
    if (saved) { const p = saved; await p.prompt(); await p.userChoice.catch(() => null); saved = null; tick((n) => n + 1) }
    else setHelp(true)
  }
  return (
    <>
      <button onClick={click} className={`rounded-full border-0 px-4 py-2 text-sm font-bold ${dark ? 'bg-white/15 text-white' : 'bg-navy-800 text-white'}`}>📲 앱으로 설치하기</button>
      {help && (
        <Modal onClose={() => setHelp(false)}>
          <h3 className="text-center text-xl font-black">📲 앱으로 설치하기</h3>
          <p className="mt-2 text-sm text-navy-500">설치하면 홈 화면에 아이콘이 생기고, 주소창 없이 넓은 화면으로 열려요. 설치는 무료이고 기록은 이 기기 안에만 저장돼요.</p>
          {ios ? (
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-left font-bold">
              <li>Safari로 이 주소를 열어요.</li>
              <li>화면의 <b>공유</b> 버튼(네모에서 화살표가 위로 나가는 모양)을 눌러요.</li>
              <li><b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 눌러요.</li>
            </ol>
          ) : (
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-left font-bold">
              <li>Chrome이나 Edge로 이 주소를 열어요.</li>
              <li>오른쪽 위 <b>⋮ 메뉴</b>를 눌러요.</li>
              <li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요. (컴퓨터에서는 주소창 오른쪽의 설치 아이콘)</li>
            </ol>
          )}
          <button className="btn btn-navy mt-4 w-full" onClick={() => setHelp(false)}>닫기</button>
        </Modal>
      )}
    </>
  )
}
