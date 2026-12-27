import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { CharId } from '../types'
import type { RoomItem } from '../data/campus'
import { dispose, label, mesh, person, std } from './City3D'
import { play } from '../lib/sound'

/**
 * 3D 건물 안: 활동 코너까지 걸어가서 하고 싶은 활동을 고른다.
 * 방 크기는 가로 60 × 세로 36. 뒤쪽 벽을 따라 활동 코너가 있고 앞쪽 가운데에 나가는 문이 있다.
 */
const HW = 28, Z_MIN = -5.5, Z_MAX = 15, SPEED = 24, DESK_Z = -10

export interface Room3DProps {
  title: string
  no: string
  color: string
  icon: string
  items: RoomItem[]
  char: CharId
  name: string
  pad: MutableRefObject<{ x: number; y: number }>
  onChoose: (i: number) => void
  onExit: () => void
}

type Near = { kind: 'item'; i: number } | { kind: 'exit' } | null

export default function Room3D(props: Room3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef(props)
  live.current = props
  const [near, setNear] = useState<Near>(null)
  const nearRef = useRef<Near>(null)
  const doRef = useRef<(n: Near) => void>(() => {})
  doRef.current = (n) => {
    if (!n) return
    play('ok')
    if (n.kind === 'exit') props.onExit(); else props.onChoose(n.i)
  }

  useEffect(() => {
    const el = host.current!
    const p0 = live.current
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { p0.onExit(); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)
    const cv = renderer.domElement
    cv.style.display = 'block'; cv.style.cursor = 'pointer'

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1f2a5c')
    const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 200)
    scene.add(new THREE.HemisphereLight('#ffffff', '#f3e9cf', 1.3))
    const lamp = new THREE.DirectionalLight('#fff4dc', 1.4)
    lamp.position.set(10, 34, 22)
    lamp.castShadow = true
    lamp.shadow.mapSize.set(1024, 1024)
    const sc = lamp.shadow.camera
    sc.left = -36; sc.right = 36; sc.top = 30; sc.bottom = -30; sc.far = 90
    scene.add(lamp)

    // 방
    const floor = mesh(new THREE.PlaneGeometry(60, 36), std('#f1dfbd'), 0, 0, 0, false)
    floor.rotation.x = -Math.PI / 2
    floor.userData = { kind: 'floor' }
    scene.add(floor)
    const rug = mesh(new THREE.CircleGeometry(9, 40), std(p0.color, { roughness: 1 }), 0, 0.03, 5, false)
    rug.rotation.x = -Math.PI / 2
    rug.userData = { kind: 'floor' }
    scene.add(rug)
    scene.add(mesh(new THREE.BoxGeometry(60, 15, 1), std('#fffaf0'), 0, 7.5, -18.5))
    scene.add(mesh(new THREE.BoxGeometry(60, 2.2, 1.1), std(p0.color), 0, 13.9, -18.45, false))
    scene.add(mesh(new THREE.BoxGeometry(60, 1, 1.1), std('#e6d8b4'), 0, 0.5, -18.45, false))
    for (const sx of [-1, 1]) {
      scene.add(mesh(new THREE.BoxGeometry(1, 15, 36), std('#fbf1dc'), sx * 30.5, 7.5, 0))
      const win = std('#bfe9ff', { emissive: '#9bd8f5', emissiveIntensity: 0.5, roughness: 0.3 })
      for (const z of [-8, 6]) scene.add(mesh(new THREE.BoxGeometry(0.3, 5, 7), win, sx * 29.9, 8, z, false))
      // 화분
      scene.add(mesh(new THREE.CylinderGeometry(1, 0.8, 1.6, 12), std('#c98b5e'), sx * 26.5, 0.8, 15))
      scene.add(mesh(new THREE.SphereGeometry(1.7, 12, 10), std('#4fb986'), sx * 26.5, 3, 15))
    }
    const sign = label(`${p0.icon} ${p0.title}`, { sub: `MISSION ${p0.no} · 하고 싶은 활동 앞으로 가 보세요`, bg: 'rgba(255,255,255,.96)', h: 3.4 })
    sign.position.set(0, 11.4, -17.6)
    scene.add(sign)

    // 활동 코너
    const n = p0.items.length, gap = Math.min(15, 52 / n)
    const desks: { x: number; glow: THREE.Mesh }[] = []
    p0.items.forEach((it, i) => {
      const x = (i - (n - 1) / 2) * gap
      const g = new THREE.Group()
      g.position.set(x, 0, DESK_Z)
      g.add(mesh(new THREE.BoxGeometry(gap * 0.62, 2.2, 3), std('#ffffff'), 0, 1.1, 0))
      g.add(mesh(new THREE.BoxGeometry(gap * 0.66, 0.35, 3.3), std(p0.color), 0, 2.35, 0, false))
      g.add(mesh(new THREE.BoxGeometry(gap * 0.5, 3, 0.3), std('#1f2a5c', { emissive: p0.color, emissiveIntensity: 0.3 }), 0, 4.4, -0.9))
      const tag = label(`${it.icon} ${it.label}`, { sub: `${i + 1}번 활동`, h: 2.5 })
      tag.position.set(0, 7.6, 0)
      g.add(tag)
      const glow = mesh(new THREE.RingGeometry(2.2, 2.9, 32), new THREE.MeshBasicMaterial({ color: p0.color, transparent: true, opacity: 0.55 }), 0, 0.05, 4.5, false)
      glow.rotation.x = -Math.PI / 2
      g.add(glow)
      g.userData = { kind: 'item', i }
      scene.add(g)
      desks.push({ x, glow })
    })

    // 나가는 문
    const exit = new THREE.Group()
    exit.position.set(0, 0, 17.4)
    exit.add(mesh(new THREE.BoxGeometry(7, 0.3, 2.4), std('#e6d8b4'), 0, 0.15, 0, false))
    for (const sx of [-1, 1]) exit.add(mesh(new THREE.BoxGeometry(0.6, 4.5, 0.6), std(p0.color), sx * 3.2, 2.25, 0.4))
    const out = label('🚪 밖으로 나가기', { bg: 'rgba(255,255,255,.9)', h: 1.5 })
    out.position.set(0, 5.6, 0.4)
    exit.add(out)
    exit.userData = { kind: 'exit' }
    scene.add(exit)

    // 내 캐릭터
    const BODY: Record<CharId, string> = { boy: '#3f5bd9', girl: '#3ecfae', robot: '#9b8af0' }
    const me = person(BODY[p0.char], p0.char === 'robot')
    me.add(mesh(new THREE.BoxGeometry(1.1, 1.3, 0.5), std('#ff7e6b'), 0, 1.6, -0.95))
    const tag = label(p0.name || '나', { bg: 'rgba(31,42,92,.9)', fg: '#ffffff', h: 1.4 })
    tag.position.set(0, 5.4, 0)
    me.add(tag)
    scene.add(me)

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      cv.style.width = '100%'; cv.style.height = '100%'
      camera.aspect = w / h
      // 세로로 긴 화면에서는 방 전체가 보이도록 뒤로 물러난다
      camera.userData.back = w / h < 1.25 ? 40 + (1.25 - w / h) * 46 : 40
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    let px = 0, pz = 7, face = Math.PI, stepT = 0
    let target: { x: number; z: number; then?: Near } | null = null
    const keys = new Set<string>()
    const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']
    const kd = (e: KeyboardEvent) => {
      if (document.querySelector('.fixed.inset-0')) return
      const k = e.key.toLowerCase()
      if (MOVE.includes(k)) { keys.add(k); e.preventDefault() }
      if (k === 'enter' && nearRef.current && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); doRef.current(nearRef.current) }
      if (k === 'escape') live.current.onExit()
    }
    const ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)

    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
    const click = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect()
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ptr, camera)
      for (const hit of ray.intersectObjects(scene.children, true)) {
        let o: THREE.Object3D | null = hit.object
        while (o && !o.userData.kind) o = o.parent
        if (!o) continue
        const u = o.userData
        if (u.kind === 'item') target = { x: desks[u.i].x, z: Z_MIN, then: { kind: 'item', i: u.i } }
        else if (u.kind === 'exit') target = { x: 0, z: Z_MAX, then: { kind: 'exit' } }
        else target = { x: Math.max(-HW, Math.min(HW, hit.point.x)), z: Math.max(Z_MIN, Math.min(Z_MAX, hit.point.z)) }
        return
      }
    }
    cv.addEventListener('click', click)

    let raf = 0, t0 = performance.now()
    const look = new THREE.Vector3()
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - t0) / 1000); t0 = t
      const pad = live.current.pad.current
      let dx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0) + pad.x
      let dz = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0) + pad.y
      if (dx || dz) target = null
      else if (target) {
        const d = Math.hypot(target.x - px, target.z - pz)
        if (d < SPEED * dt + 0.05) { px = target.x; pz = target.z; const th = target.then; target = null; if (th) doRef.current(th) }
        else { dx = (target.x - px) / d; dz = (target.z - pz) / d }
      }
      const moving = !!(dx || dz)
      if (moving) {
        const len = Math.hypot(dx, dz)
        px = Math.max(-HW, Math.min(HW, px + (dx / len) * SPEED * dt))
        pz = Math.max(Z_MIN, Math.min(Z_MAX, pz + (dz / len) * SPEED * dt))
        let diff = Math.atan2(dx, dz) - face
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        face += diff * Math.min(1, dt * 12)
        stepT += dt * 14
      }
      me.position.set(px, moving ? Math.abs(Math.sin(stepT)) * 0.35 : 0, pz)
      me.rotation.y = face

      // 가까이 있는 활동 코너나 문
      let nn: Near = null
      const i = desks.findIndex((d) => Math.hypot(px - d.x, pz - Z_MIN) < 4.2)
      if (i >= 0) nn = { kind: 'item', i }
      else if (Math.hypot(px, pz - Z_MAX) < 4) nn = { kind: 'exit' }
      const same = nn?.kind === nearRef.current?.kind && (nn as { i?: number } | null)?.i === (nearRef.current as { i?: number } | null)?.i
      if (!same) { nearRef.current = nn; setNear(nn) }
      desks.forEach((d, k) => { const on = nn?.kind === 'item' && nn.i === k; d.glow.scale.setScalar(on ? 1.15 + Math.sin(t / 160) * 0.1 : 1); (d.glow.material as THREE.MeshBasicMaterial).opacity = on ? 0.95 : 0.45 })

      const back = camera.userData.back ?? 40
      camera.position.set(px * 0.35, back * 0.62, 4 + back * 0.85)
      look.set(px * 0.35, 3, -3)
      camera.lookAt(look)
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      cv.removeEventListener('click', click)
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku)
      dispose(scene)
      renderer.dispose()
      cv.remove()
    }
  }, [])

  const it = near?.kind === 'item' ? props.items[near.i] : null
  return (
    <>
      <div ref={host} className="absolute inset-0" aria-label={`${props.title} 안. 활동 코너를 누르면 걸어갑니다`} />
      <div className="pointer-events-none absolute inset-x-0 top-3 text-center"><span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-navy-700">{props.icon} {props.title} 안 · 활동을 골라요</span></div>
      <button onClick={props.onExit} className="absolute left-3 top-3 rounded-full border-0 bg-white/90 px-3 py-1 text-xs font-bold text-navy-700">← 밖으로</button>
      {/* 걷지 않고도 고를 수 있는 목록 */}
      <div className="absolute inset-x-3 top-11 flex flex-wrap justify-center gap-1.5">
        {props.items.map((x, i) => <button key={x.label} onClick={() => doRef.current({ kind: 'item', i })} className="rounded-full border-0 bg-navy-900/75 px-3 py-1 text-xs font-bold text-white">{i + 1}. {x.icon} {x.label}</button>)}
      </div>
      {near && (
        <button onClick={() => doRef.current(near)} className="btn btn-mint anim-pop absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-5 py-3 text-lg [@media(pointer:coarse)]:px-4 [@media(pointer:coarse)]:py-2 [@media(pointer:coarse)]:text-base">
          {it ? `▶ ${it.icon} ${it.label} 시작` : '🚪 밖으로 나가기'}
        </button>
      )}
      {it && <div className="pointer-events-none absolute inset-x-3 bottom-[4.6rem] text-center"><span className="rounded-2xl bg-white/90 px-3 py-1 text-sm font-bold text-navy-800">{it.desc}</span></div>}
    </>
  )
}
