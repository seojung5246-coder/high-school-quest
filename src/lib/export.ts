import { toPng } from 'html-to-image'

/** 화면의 한 요소를 PNG 데이터로 변환 (미리보기용 축소 transform은 무시) */
export async function nodeToPng(node: HTMLElement, width?: number, height?: number): Promise<string> {
  const w = width ?? node.offsetWidth
  const h = height ?? node.offsetHeight
  return toPng(node, {
    pixelRatio: 2, width: w, height: h, backgroundColor: '#ffffff', cacheBust: true,
    style: { transform: 'none', margin: '0' },
  })
}

function saveUrl(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function downloadPng(node: HTMLElement, name: string, w?: number, h?: number) {
  saveUrl(await nodeToPng(node, w, h), `${name}.png`)
}

export async function downloadPdf(node: HTMLElement, name: string, w?: number, h?: number) {
  const png = await nodeToPng(node, w, h)
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  pdf.addImage(png, 'PNG', 0, 0, 297, 210)
  pdf.save(`${name}.pdf`)
}

export function downloadText(text: string, name: string, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  saveUrl(url, name)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function pickFile(accept: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const f = input.files?.[0]
      if (!f) return reject(new Error('파일을 선택하지 않았습니다.'))
      const r = new FileReader()
      r.onload = () => resolve(String(r.result))
      r.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'))
      r.readAsText(f, 'utf-8')
    }
    input.click()
  })
}

/** 지정한 요소만 인쇄: 복제본을 body 바로 아래에 두고 나머지 화면은 숨긴다 */
export function printNode(node: HTMLElement) {
  const box = document.createElement('div')
  box.id = 'print-root'
  const clone = node.cloneNode(true) as HTMLElement
  clone.style.transform = 'none'
  clone.style.margin = '0'
  box.appendChild(clone)
  document.body.appendChild(box)
  document.body.classList.add('printing')
  const done = () => {
    box.remove()
    document.body.classList.remove('printing')
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  window.setTimeout(() => window.print(), 50)
}
