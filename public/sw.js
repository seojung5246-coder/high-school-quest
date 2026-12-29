// HIGH SCHOOL QUEST 앱용 저장 기능: 한 번 받은 화면·그림·3D 모델을 기기에 넣어 두어 인터넷이 끊겨도 열리게 한다.
// 학생이 입력한 내용은 여기서 다루지 않는다(그 내용은 기기의 localStorage에만 있다).
const FILES = self.__FILES__ || []
const VERSION = self.__VERSION__ || 'dev'
const CACHE = 'hsq-' + VERSION

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(FILES.map((u) => c.add(u)))))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hsq-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
const put = (req, res) => { if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) } return res }
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin || req.headers.has('range')) return
  // 화면(페이지)은 새 버전을 먼저 받아 보고, 인터넷이 없을 때만 저장해 둔 것을 쓴다
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => put('/index.html', res)).catch(() => caches.match('/index.html', { ignoreVary: true }).then((r) => r || caches.match('/'))))
    return
  }
  // 이름에 버전이 들어 있는 파일은 저장해 둔 것을 바로 쓴다
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => put(req, res))))
    return
  }
  // 그 밖의 파일(3D 모델·그림)은 저장해 둔 것을 바로 쓰고, 뒤에서 새것으로 바꿔 둔다
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => {
    const net = fetch(req).then((res) => put(req, res)).catch(() => hit)
    return hit || net
  }))
})
