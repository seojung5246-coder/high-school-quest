import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { StoreProvider } from './store'

/** 저장된 데이터가 손상되는 등 예기치 못한 오류가 나도 빈 화면 대신 복구 방법을 보여 준다 */
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto max-w-md px-3 pt-16 text-center">
        <div className="clay p-7">
          <div className="text-5xl">🛠️</div>
          <h1 className="mt-2 text-2xl font-black">화면을 불러오지 못했어요</h1>
          <p className="mt-2 text-navy-500">먼저 새로고침을 해 보세요. 계속 같은 화면이 나오면 이 기기의 학생 활동 기록을 지우고 다시 시작할 수 있어요.</p>
          <button className="btn btn-mint mt-4 w-full" onClick={() => location.reload()}>새로고침</button>
          <button className="btn btn-ghost mt-2 w-full" onClick={() => { if (confirm('이 기기의 학생 활동 기록을 지울까요?')) { localStorage.removeItem('hsq.student.v1'); location.hash = 'home'; location.reload() } }}>학생 활동 기록 지우고 다시 시작</button>
        </div>
      </main>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreProvider>
        <App />
      </StoreProvider>
    </ErrorBoundary>
  </StrictMode>,
)

// 앱으로 설치했을 때 인터넷 없이도 열리도록 저장 기능을 켠다 (개발 중에는 켜지 않는다)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}
