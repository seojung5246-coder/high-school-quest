import { useStore } from './store'
import { CelebrationLayer, Toast, TopBar } from './components/ui'
import Start from './pages/Start'
import Home from './pages/Home'
import M1 from './pages/M1'
import M2 from './pages/M2'
import M3 from './pages/M3'
import M4 from './pages/M4'
import M5 from './pages/M5'
import M6 from './pages/M6'
import Admin from './pages/Admin'

export default function App() {
  const { s, view, isOpen, go } = useStore()
  let page
  if (view === 'admin') page = <Admin />
  else if (!s.profile) page = <Start />
  else if (view === 'home') page = <Home />
  else if (!isOpen(view)) {
    page = (
      <main className="mx-auto max-w-xl px-3 pt-16 text-center">
        <div className="clay p-8">
          <div className="text-6xl">🔒</div>
          <h1 className="mt-3 text-2xl font-black">아직 잠겨 있는 미션이에요</h1>
          <p className="mt-2 text-navy-500">앞 미션을 완료하거나 선생님이 열어 주시면 시작할 수 있어요.</p>
          <button className="btn btn-mint mt-5" onClick={() => go('home')}>홈으로 돌아가기</button>
        </div>
      </main>
    )
  } else page = { m1: <M1 />, m2: <M2 />, m3: <M3 />, m4: <M4 />, m5: <M5 />, m6: <M6 /> }[view]

  return (
    <>
      <TopBar />
      {page}
      <footer className="pb-6 text-center text-xs text-navy-500">기획: 소통하는 강사 오서정 · 모든 활동 기록은 이 기기에만 저장됩니다</footer>
      <CelebrationLayer />
      <Toast />
    </>
  )
}
