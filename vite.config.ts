import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

/** 빌드가 끝나면 dist 안의 파일 목록을 sw.js에 적어 넣어, 앱으로 설치했을 때 인터넷 없이도 열리게 한다 */
function offlineList(): Plugin {
  return {
    name: 'hsq-offline-list',
    apply: 'build',
    closeBundle() {
      const root = 'dist', files: string[] = []
      const walk = (dir: string) => { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) walk(p); else files.push('/' + p.slice(root.length + 1).replace(/\\/g, '/')) } }
      walk(root)
      const list = files.filter((f) => f !== '/sw.js' && !f.endsWith('.map')).map((f) => (f === '/index.html' ? '/index.html' : f)).sort()
      const sw = join(root, 'sw.js')
      const h = createHash('sha1').update(readFileSync(sw))
      for (const f of list) h.update(f).update(readFileSync(join(root, f)))
      writeFileSync(sw, `self.__FILES__=${JSON.stringify(list)};self.__VERSION__=${JSON.stringify(h.digest('hex').slice(0, 10))};\n` + readFileSync(sw, 'utf8'))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineList()],
  server: { port: 5173, host: true },
})
