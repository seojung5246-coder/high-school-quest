/** 효과음: 외부 파일 없이 Web Audio로 만든 짧은 소리 */
const KEY = 'hsq.sound'
let enabled = localStorage.getItem(KEY) !== 'off'
let ctx: AudioContext | null = null

export const soundEnabled = () => enabled
export function setSoundEnabled(v: boolean) {
  enabled = v
  localStorage.setItem(KEY, v ? 'on' : 'off')
}

type Kind = 'ok' | 'no' | 'click' | 'badge' | 'level' | 'flip'
const NOTES: Record<Kind, [freq: number, start: number, dur: number][]> = {
  ok: [[660, 0, 0.09], [880, 0.09, 0.14]],
  no: [[220, 0, 0.18]],
  click: [[520, 0, 0.05]],
  flip: [[400, 0, 0.05], [600, 0.04, 0.05]],
  badge: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.25]],
  level: [[392, 0, 0.1], [523, 0.1, 0.1], [659, 0.2, 0.2]],
}

export function play(kind: Kind) {
  if (!enabled) return
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext
    if (!AC) return
    ctx = ctx ?? new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime
    for (const [f, st, d] of NOTES[kind]) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = kind === 'no' ? 'sawtooth' : 'triangle'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t0 + st)
      g.gain.exponentialRampToValueAtTime(0.14, t0 + st + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + st + d)
      o.connect(g).connect(ctx.destination)
      o.start(t0 + st)
      o.stop(t0 + st + d + 0.02)
    }
  } catch { /* 소리를 낼 수 없는 환경은 조용히 넘어감 */ }
}
