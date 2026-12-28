import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { CharId } from '../types'
import { dispose, figure, label, mesh, others, person, std, walk } from './City3D'
import { play } from '../lib/sound'

/**
 * 오락실의 3D 게임: 내 캐릭터로 달리고 점프하는 놀이용 게임 30종 (서로 다른 유형).
 * 달리기·점프·발판·벽·카메라는 함께 쓰고, 게임마다 무대와 규칙만 다르다.
 */
export type Type3D =
  | 'coin' | 'obby' | 'spin' | 'soccer' | 'paint'
  | 'tag' | 'tiles' | 'maze' | 'mole' | 'snow'
  | 'balloon' | 'redlight' | 'sumo' | 'lights' | 'runner'
  | 'rain' | 'glass' | 'delivery' | 'breakout' | 'treasure'
  | 'color' | 'race' | 'herd' | 'tron' | 'slide'
  | 'stealth' | 'sokoban' | 'garden' | 'odd' | 'jet'

interface Plat {
  x: number; y: number; z: number; w: number; h: number; d: number
  m: THREE.Mesh
  on: boolean
  round?: boolean
  move?: { ax: 'x' | 'y' | 'z'; amp: number; sp: number; ph: number; base: number }
  blink?: { on: number; off: number; ph: number }
  check?: boolean
  idx?: number
  goal?: boolean
  touched?: number
}
/** 지나갈 수 없는 벽·상자 */
interface Solid { x: number; z: number; w: number; d: number; top: number }

const SPEED = 12, GRAVITY = 32, JUMP = 13.5
/** 화면 버튼 이름. 빈 글자면 버튼이 없는 게임 */
const BTN: Partial<Record<Type3D, string>> = { snow: '던지기', jet: '위로!', breakout: '', tron: '', slide: '' }

export default function Play3D({ type, char, name, onEnd }: { type: Type3D; char: CharId; name: string; onEnd: (score: number) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const [hud, setHud] = useState({ a: '', b: '' })
  const [fail, setFail] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const toggleFull = () => {
    const el = frame.current
    if (!el) return
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return }
    if (el.requestFullscreen) el.requestFullscreen().catch(() => setFull((v) => !v))
    else setFull((v) => !v)
  }
  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])
  const pad = useRef({ x: 0, y: 0 })
  const jump = useRef(false)
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => {
    const el = host.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { setFail(true); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    el.appendChild(renderer.domElement)
    const cv = renderer.domElement
    cv.style.display = 'block'; cv.style.cursor = 'grab'; cv.style.touchAction = 'none'

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#9fd8ff')
    scene.fog = new THREE.Fog('#9fd8ff', 70, 190)
    const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 320)
    scene.add(new THREE.HemisphereLight('#ffffff', '#b8e0c8', 1.3))
    const sun = new THREE.DirectionalLight('#fff4dc', 1.6)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const sc = sun.shadow.camera
    sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.far = 140
    scene.add(sun, sun.target)
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, fog: false })
    for (let i = 0; i < 9; i++) for (const [dx, r] of [[0, 5], [5, 3.6], [-5, 3.4]]) scene.add(mesh(new THREE.SphereGeometry(r, 10, 8), white, -90 + i * 24 + dx, -14 - (i % 3) * 5, -150 + ((i * 47) % 200), false))

    const plats: Plat[] = []
    const solids: Solid[] = []
    const addPlat = (x: number, y: number, z: number, w: number, d: number, color: string, o: Partial<Plat> = {}, h = 1) => {
      const m = o.round ? mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 40), std(color), x, y - h / 2, z) : mesh(new THREE.BoxGeometry(w, h, d), std(color), x, y - h / 2, z)
      scene.add(m)
      const p: Plat = { x, y, z, w, h, d, m, on: true, ...o }
      plats.push(p)
      return p
    }
    const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number, o?: THREE.MeshStandardMaterialParameters) => { const m = mesh(new THREE.BoxGeometry(w, h, d), std(c, o), x, y, z); scene.add(m); return m }
    const ball = (r: number, c: string, x: number, y: number, z: number, o?: THREE.MeshStandardMaterialParameters) => { const m = mesh(new THREE.SphereGeometry(r, 20, 16), std(c, o), x, y, z); scene.add(m); return m }
    // 상대 캐릭터: 내가 고르지 않은 학생들. 색(팀·술래 구분)은 발밑 고리와 머리 위 구슬로 보여 준다
    const botList: THREE.Object3D[] = [], pool = others(char)
    const bot = (c: string, x: number, z: number) => {
      const g = figure(pool[botList.length % pool.length])
      const ring = mesh(new THREE.RingGeometry(1.25, 1.8, 28), std(c, { emissive: c, emissiveIntensity: 0.35, side: THREE.DoubleSide }), 0, 0.06, 0, false)
      ring.rotation.x = -Math.PI / 2
      const dot = mesh(new THREE.SphereGeometry(0.42, 14, 10), std(c, { emissive: c, emissiveIntensity: 0.45 }), 0, 6.1, 0, false)
      g.add(ring, dot)
      g.scale.setScalar(0.8); g.position.set(x, 0, z); scene.add(g)
      Object.assign(g.userData, { lx: x, lz: z, ph: Math.random() * 6, ry: 0 })
      botList.push(g)
      return g
    }
    const plainBot = (c: string, x: number, z: number) => { const g = person(c); g.scale.setScalar(0.8); g.position.set(x, 0, z); scene.add(g); return g }
    const tint = (m: THREE.Object3D, c: string) => ((m as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(c)

    // 내 캐릭터
    const me = figure(char)
    const tag = label(name || '나', { bg: 'rgba(31,42,92,.9)', fg: '#ffffff', h: 1.2 })
    tag.position.set(0, 5.8, 0)
    me.add(tag)
    me.scale.setScalar(0.8)
    scene.add(me)

    const pos = new THREE.Vector3(0, 0, 0)
    const imp = { x: 0, z: 0 } // 밀려나는 힘
    let vy = 0, grounded = false, stand = null as Plat | null, face = Math.PI, stepT = 0, air = 0
    let yaw = 0, time = 0, score = 0, ended = false, stun = 0, held = false
    let inX = 0, inZ = 0 // 지금 누르고 있는 방향
    let spawn = new THREE.Vector3(0, 1, 0)
    let camBack = 15, camHigh = 9.5, canJump = true
    let moveHook = null as null | ((wx: number, wz: number, dt: number) => void)
    let action = null as null | (() => void)
    let landed = null as null | ((p: Plat) => void)
    const finish = (v: number) => { if (ended) return; ended = true; endRef.current(v) }
    const respawn = () => { pos.copy(spawn); vy = 0; imp.x = imp.z = 0; play('no') }

    let update: (dt: number) => void = () => {}
    let onFall: () => void = respawn
    let hudText: () => { a: string; b: string } = () => ({ a: '', b: '' })
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]
    const near = (o: { x: number; z: number }, r: number) => Math.hypot(o.x - pos.x, o.z - pos.z) < r
    const left = (total: number) => Math.max(0, total - Math.floor(time))
    const PAL = ['#ff9f6e', '#7c9cff', '#c79bff', '#ff8fb3']
    let spawnIdx = 0
    const checkpoints = () => { if (stand?.check && grounded && (stand.idx ?? 0) > spawnIdx) { spawnIdx = stand.idx ?? 0; spawn = new THREE.Vector3(stand.x, stand.y + 1, stand.z); play('ok') } }
    const flag = (x: number, y: number, z: number) => { box(0.3, 6, 0.3, '#ffffff', x, y + 3, z); box(2.6, 1.6, 0.1, '#f43f5e', x + 1.4, y + 5.1, z) }
    /** 굴러다니며 부딪히면 잠깐 기절시키는 공 */
    const rollers = (n: number, v: number, lim: number, onHit: () => void) => {
      const bs = Array.from({ length: n }, (_, i) => { const a = rnd(0, Math.PI * 2); return { m: ball(1.5, ['#f43f5e', '#9b8af0', '#3f5bd9', '#ff9f6e', '#22c55e'][i % 5], rnd(-lim, lim) * 0.8, 1.5, -lim * 0.8 + i * 2), vx: Math.cos(a) * v, vz: Math.sin(a) * v } })
      return (dt: number) => { for (const b of bs) {
        b.m.position.x += b.vx * dt; b.m.position.z += b.vz * dt
        if (Math.abs(b.m.position.x) > lim) b.vx = -Math.sign(b.m.position.x) * Math.abs(b.vx)
        if (Math.abs(b.m.position.z) > lim) b.vz = -Math.sign(b.m.position.z) * Math.abs(b.vz)
        b.m.rotation.x += dt * 4
        if (stun <= 0 && pos.y < 2.6 && near(b.m.position, 2.2)) { stun = 1.1; vy = 10; play('no'); onHit() }
      } }
    }

    // ───────── 1차시 ─────────
    if (type === 'coin') {
      addPlat(0, 0, 0, 40, 40, '#8ed6a0')
      const gold = std('#ffc93c', { metalness: 0.5, roughness: 0.25, emissive: '#ffb300', emissiveIntensity: 0.5 })
      const coins = Array.from({ length: 9 }, () => { const m = mesh(new THREE.OctahedronGeometry(0.8), gold, rnd(-18, 18), 1.4, rnd(-18, 18)); scene.add(m); return m })
      const roll = rollers(5, 12, 18.5, () => { score = Math.max(0, score - 3) })
      const hunter = ball(1.3, '#1f2a5c', 0, 1.3, -15)
      spawn = new THREE.Vector3(0, 1, 12)
      onFall = () => { score = Math.max(0, score - 2); respawn() }
      update = (dt) => {
        for (const c of coins) { c.rotation.y += dt * 3; if (near(c.position, 1.7) && pos.y < 2.5) { score++; play('click'); c.position.set(rnd(-18, 18), 1.4, rnd(-18, 18)) } }
        roll(dt)
        // 검은 공은 나를 따라온다
        const d = Math.hypot(pos.x - hunter.position.x, pos.z - hunter.position.z) || 1
        hunter.position.x += ((pos.x - hunter.position.x) / d) * 7 * dt; hunter.position.z += ((pos.z - hunter.position.z) / d) * 7 * dt
        if (stun <= 0 && pos.y < 2.4 && d < 2) { stun = 1.1; vy = 10; score = Math.max(0, score - 3); play('no') }
        if (time >= 40) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(40)}초`, b: `🪙 ${score}개 · 공에 맞으면 -3` })
    }

    if (type === 'obby') {
      addPlat(0, 0, 0, 8, 8, '#8ed6a0', { idx: 0 })
      let x = 0, y = 0, z = 0
      const n = 20
      for (let i = 1; i <= n; i++) {
        const check = i % 5 === 0, goal = i === n, plain = !check && !goal
        z -= plain ? rnd(7, 8.3) : 8.5
        x = Math.max(-9, Math.min(9, x + (i % 2 ? 1 : -1) * rnd(0, 4.5)))
        y += rnd(0, 0.8)
        const size = goal ? 8 : check ? 6 : rnd(3, 3.8)
        const mv = plain && i % 3 === 2 ? { ax: (i % 2 ? 'x' : 'y') as 'x' | 'y', amp: i % 2 ? 4 : 1.8, sp: 1.5, ph: i, base: i % 2 ? x : y } : undefined
        const bl = plain && !mv && i % 4 === 3 ? { on: 1.6, off: 1, ph: i * 0.7 } : undefined
        addPlat(x, y, z, size, size, goal ? '#ffc93c' : check ? '#3ecfae' : bl ? '#ffffff' : PAL[i % 4], { check, goal, move: mv, blink: bl, idx: i })
        if (goal) flag(x, y, z)
      }
      update = () => { checkpoints(); if (stand?.goal && grounded) finish(Math.round(time * 10) / 10) }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: `🏁 ${Math.round(((stand?.idx ?? spawnIdx) / n) * 100)}% · 흰 발판은 깜빡여요` })
    }

    if (type === 'spin') {
      const floor = addPlat(0, 0, 0, 26, 26, '#c79bff', { round: true })
      const bar = box(25, 0.9, 0.9, '#f43f5e', 0, 0.75, 0), bar2 = box(25, 0.9, 0.9, '#ffc93c', 0, 0.75, 0)
      scene.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.6, 16), std('#1f2a5c'), 0, 0.8, 0))
      bar2.visible = false
      spawn = new THREE.Vector3(0, 1, 8)
      onFall = () => finish(Math.floor(time))
      let ang = 0, ang2 = 0
      const hit = (a: number, R: number) => {
        const lx = pos.x * Math.cos(a) - pos.z * Math.sin(a), lz = pos.x * Math.sin(a) + pos.z * Math.cos(a)
        return pos.y < 1.15 && Math.abs(lz) < 0.95 && Math.abs(lx) < R && Math.hypot(pos.x, pos.z) > 1.4
      }
      update = (dt) => {
        // 바닥이 조금씩 줄어든다
        const R = Math.max(7, 13 - time * 0.1)
        floor.w = R * 2; floor.m.scale.set(R / 13, 1, R / 13)
        bar.scale.x = bar2.scale.x = R / 12.5
        ang += dt * Math.min(3.5, 1.6 + time * 0.05)
        bar.rotation.y = ang
        if (time > 10) { bar2.visible = true; ang2 -= dt * 1.8; bar2.rotation.y = ang2 }
        if (time > 1.5 && (hit(ang, R) || (time > 11.5 && hit(ang2, R)))) { play('no'); finish(Math.floor(time)) }
        if (time >= 60) finish(60)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 60초`, b: time > 10 ? '막대 2개! 바닥도 줄어들어요' : '점프로 막대를 넘어요' })
    }

    if (type === 'soccer') {
      addPlat(0, 0, 0, 30, 44, '#7fd08f')
      box(0.5, 4, 0.5, '#ffffff', -5.5, 2, -21.8); box(0.5, 4, 0.5, '#ffffff', 5.5, 2, -21.8); box(11.5, 0.5, 0.5, '#ffffff', 0, 4, -21.8)
      box(30, 0.05, 0.3, '#ffffff', 0, 0.03, 0)
      const b = { m: ball(1.1, '#ffffff', 0, 1.1, 4), vx: 0, vz: 0 }
      const keeper = bot('#f43f5e', 0, -19.5), def = bot('#ff9f6e', 0, -9)
      spawn = new THREE.Vector3(0, 1, 12)
      const block = (g: THREE.Object3D) => { if (Math.abs(b.m.position.x - g.position.x) < 2.3 && Math.abs(b.m.position.z - g.position.z) < 1.5) { b.vz = Math.abs(b.vz) + 4; b.vx += (b.m.position.x - g.position.x) * 3; play('click') } }
      update = (dt) => {
        const p = b.m.position
        if (near(p, 2) && pos.y < 2) { const d = Math.hypot(p.x - pos.x, p.z - pos.z) || 1; b.vx = ((p.x - pos.x) / d) * 21; b.vz = ((p.z - pos.z) / d) * 21 }
        p.x += b.vx * dt; p.z += b.vz * dt
        const f = Math.max(0, 1 - 0.9 * dt); b.vx *= f; b.vz *= f
        b.m.rotation.x += b.vz * dt * 0.6; b.m.rotation.z -= b.vx * dt * 0.6
        if (Math.abs(p.x) > 14) { p.x = Math.sign(p.x) * 14; b.vx *= -0.8 }
        if (p.z > 21) { p.z = 21; b.vz *= -0.8 }
        if (p.z < -21) {
          if (Math.abs(p.x) < 5) { score++; play('ok'); p.set(rnd(-8, 8), 1.1, 6); b.vx = b.vz = 0 } else { p.z = -21; b.vz *= -0.8 }
        }
        keeper.position.x = Math.sin(time * (1.7 + score * 0.3)) * 4.6
        def.position.x = Math.sin(time * 1.3 + 2) * 10
        block(keeper); block(def)
        if (time >= 60) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(60)}초`, b: `⚽ ${score}골 · 공에 달려가 부딪히면 찬다` })
    }

    if (type === 'paint') {
      const N = 9, C = 3.6, half = (N * C) / 2
      addPlat(0, 0, 0, N * C, N * C, '#e6e9f6')
      const cols = ['#3ecfae', '#f43f5e', '#f59e0b', '#7c9cff']
      const owner = new Array<number>(N * N).fill(-1)
      const cells = Array.from({ length: N * N }, (_, k) => box(C - 0.2, 0.1, C - 0.2, '#ffffff', (k % N + 0.5) * C - half, 0.06, (Math.floor(k / N) + 0.5) * C - half))
      const cellOf = (x: number, z: number) => { const i = Math.floor((x + half) / C), j = Math.floor((z + half) / C); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i }
      const paint = (x: number, z: number, who: number) => { const k = cellOf(x, z); if (k >= 0 && owner[k] !== who) { owner[k] = who; tint(cells[k], cols[who]) } }
      const bots = [1, 2, 3].map((w) => ({ g: bot(cols[w], rnd(-12, 12), rnd(-12, 12)), w, tx: 0, tz: 0 }))
      const count = (w: number) => owner.filter((o) => o === w).length
      update = (dt) => {
        if (pos.y < 0.5) paint(pos.x, pos.z, 0)
        for (const b of bots) {
          const d = Math.hypot(b.tx - b.g.position.x, b.tz - b.g.position.z)
          if (d < 0.6) {
            // 내가 칠한 칸을 골라서 덮어 칠하러 온다
            const mine = owner.map((o, k) => (o === 0 ? k : -1)).filter((k) => k >= 0)
            const k = mine.length && Math.random() < 0.6 ? pick(mine) : Math.floor(Math.random() * N * N)
            b.tx = (k % N + 0.5) * C - half; b.tz = (Math.floor(k / N) + 0.5) * C - half
          } else { b.g.position.x += ((b.tx - b.g.position.x) / d) * 9 * dt; b.g.position.z += ((b.tz - b.g.position.z) / d) * 9 * dt; b.g.rotation.y = Math.atan2(b.tx - b.g.position.x, b.tz - b.g.position.z) }
          b.g.position.y = Math.abs(Math.sin(time * 10 + b.w)) * 0.25
          paint(b.g.position.x, b.g.position.z, b.w)
        }
        if (time >= 40) finish(count(0))
      }
      hudText = () => ({ a: `⏱ ${left(40)}초`, b: `🖌 내 칸 ${count(0)} · 상대 최고 ${Math.max(count(1), count(2), count(3))}` })
    }

    // ───────── 2차시 ─────────
    if (type === 'tag') {
      addPlat(0, 0, 0, 40, 40, '#ffe9a8')
      const bots = [0, 1, 2, 3].map((i) => bot('#f43f5e', -16 + i * 10.5, -17))
      spawn = new THREE.Vector3(0, 1, 13)
      onFall = () => finish(Math.floor(time))
      update = (dt) => {
        const sp = Math.min(11.2, 7.4 + time * 0.1)
        bots.forEach((b, i) => {
          if (time < 1.5) return
          const tx = pos.x + Math.cos(i * 2.1 + time * 0.5) * 2.5 * i, tz = pos.z + Math.sin(i * 2.1 + time * 0.5) * 2.5 * i
          const d = Math.hypot(tx - b.position.x, tz - b.position.z) || 1
          b.position.x += ((tx - b.position.x) / d) * sp * dt; b.position.z += ((tz - b.position.z) / d) * sp * dt
          b.position.y = Math.abs(Math.sin(time * 10 + i)) * 0.25
          b.rotation.y = Math.atan2(tx - b.position.x, tz - b.position.z)
          if (pos.y < 2 && near(b.position, 1.5)) { play('no'); finish(Math.floor(time)) }
        })
        if (time >= 45) finish(45)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 45초`, b: '빨간 술래 4명이 점점 빨라져요' })
    }

    if (type === 'tiles') {
      const N = 7, sz = 4.3
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) addPlat((i - 3) * sz, 0, (j - 3) * sz, 4, 4, (i + j) % 2 ? '#7c9cff' : '#a8d8ff')
      onFall = () => finish(Math.floor(time * 10) / 10)
      let rot = 3
      update = (dt) => {
        if (stand && grounded && stand.touched === undefined && time > 1.2) { stand.touched = time; tint(stand.m, '#ff8fb3') }
        // 밟지 않은 바닥도 하나씩 저절로 떨어진다
        rot -= dt
        if (rot <= 0) { rot = 0.8; const free = plats.filter((p) => p.touched === undefined && p !== stand); if (free.length) { const p = pick(free); p.touched = time; tint(p.m, '#ffb37a') } }
        for (const p of plats) {
          if (p.touched === undefined) continue
          if (p.on && time - p.touched > 0.6) { p.on = false; play('click') }
          if (!p.on && p.m.position.y > -40) p.m.position.y -= dt * 22
        }
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초 버팀`, b: `남은 바닥 ${plats.filter((p) => p.on).length}칸` })
    }

    if (type === 'maze') {
      const N = 8, C = 5, cx = (i: number) => (i + 0.5 - N / 2) * C
      addPlat(0, 0, 0, N * C + 4, N * C + 4, '#d8f0c8')
      const E = new Array<boolean>(N * N).fill(true), S = new Array<boolean>(N * N).fill(true), seen = new Array<boolean>(N * N).fill(false)
      const stack = [0]; seen[0] = true
      while (stack.length) {
        const c = stack[stack.length - 1], x = c % N, y = Math.floor(c / N)
        const opts = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen[b * N + a])
        if (!opts.length) { stack.pop(); continue }
        const [a, b] = pick(opts), n = b * N + a
        if (a > x) E[c] = false; else if (a < x) E[n] = false; else if (b > y) S[c] = false; else S[n] = false
        seen[n] = true; stack.push(n)
      }
      const wall = (x: number, z: number, w: number, d: number) => { box(w, 3, d, '#5b6bb5', x, 1.5, z); solids.push({ x, z, w, d, top: 3 }) }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (E[y * N + x] && x < N - 1) wall((x + 1 - N / 2) * C, cx(y), 0.6, C + 0.6)
        if (S[y * N + x] && y < N - 1) wall(cx(x), (y + 1 - N / 2) * C, C + 0.6, 0.6)
      }
      const L = N * C
      wall(0, -L / 2, L + 0.6, 0.6); wall(0, L / 2, L + 0.6, 0.6); wall(-L / 2, 0, 0.6, L + 0.6); wall(L / 2, 0, 0.6, L + 0.6)
      spawn = new THREE.Vector3(cx(0), 1, cx(N - 1))
      const exit = { x: cx(N - 1), z: cx(0) }
      flag(exit.x, 0, exit.z)
      camBack = 9; camHigh = 19
      update = () => { if (near(exit, 1.6)) finish(Math.round(time * 10) / 10) }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: '🚩 깃발이 있는 출구를 찾아요' })
    }

    if (type === 'mole') {
      addPlat(0, 0, 0, 32, 32, '#b6e3a1')
      const holes = Array.from({ length: 9 }, (_, k) => {
        const x = (k % 3 - 1) * 9, z = (Math.floor(k / 3) - 1) * 9
        const dark = mesh(new THREE.CircleGeometry(1.9, 24), new THREE.MeshBasicMaterial({ color: '#3a2a22' }), x, 0.05, z, false); dark.rotation.x = -Math.PI / 2; scene.add(dark)
        const m = mesh(new THREE.CylinderGeometry(1.3, 1.5, 1.8, 16), std('#b07a4a'), x, -2, z); scene.add(m)
        return { x, z, m, until: 0, bomb: false }
      })
      let next = 1.2
      update = (dt) => {
        next -= dt
        if (next <= 0) { next = Math.max(0.38, 0.75 - time * 0.008); const h = pick(holes); if (time > h.until) { h.until = time + 1.5; h.bomb = Math.random() < 0.25; tint(h.m, h.bomb ? '#f43f5e' : '#b07a4a') } }
        for (const h of holes) {
          const up = time < h.until
          h.m.position.y += ((up ? 0.9 : -2) - h.m.position.y) * Math.min(1, dt * 14)
          // 점프해서 위에서 밟아야 잡힌다
          if (up && vy < -1 && pos.y < 2 && near(h, 1.8)) { h.until = 0; vy = 9; if (h.bomb) { score = Math.max(0, score - 2); play('no') } else { score++; play('ok') } }
        }
        if (time >= 40) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(40)}초`, b: `🔨 ${score}마리 · 점프로 밟기 (빨간 두더지는 -2)` })
    }

    if (type === 'snow') {
      addPlat(0, 0, 6, 30, 10, '#ffffff')
      canJump = false
      spawn = new THREE.Vector3(0, 1, 6)
      const disc = new THREE.CylinderGeometry(1.6, 1.6, 0.3, 24)
      const targets = Array.from({ length: 7 }, (_, i) => { const m = mesh(disc, std(i < 2 ? '#f43f5e' : '#3ecfae'), 0, 3, -10); m.rotation.x = Math.PI / 2; scene.add(m); return { m, bad: i < 2, z: 0, y: 0, amp: 0, sp: 0, ph: 0 } })
      const reset = (t: (typeof targets)[number]) => { t.z = rnd(-28, -7); t.y = rnd(2, 6); t.amp = rnd(5, 13); t.sp = rnd(0.7, 2) * (Math.random() < 0.5 ? 1 : -1); t.ph = rnd(0, 6) }
      targets.forEach(reset)
      const shots = Array.from({ length: 8 }, () => ({ m: ball(0.45, '#e8f6ff', 0, -30, 0), on: false, vy: 0 }))
      let cool = 0
      action = () => { if (cool > 0) return; const s = shots.find((q) => !q.on); if (!s) return; cool = 0.3; s.on = true; s.vy = 6.5; s.m.position.set(pos.x, 2.8, pos.z - 1); play('click') }
      update = (dt) => {
        cool -= dt
        face = Math.PI
        for (const t of targets) t.m.position.set(Math.sin(time * t.sp + t.ph) * t.amp, t.y, t.z)
        for (const s of shots) {
          if (!s.on) continue
          s.vy -= 13 * dt; s.m.position.y += s.vy * dt; s.m.position.z -= 30 * dt
          for (const t of targets) if (s.m.position.distanceTo(t.m.position) < 1.9) { s.on = false; s.m.position.y = -30; if (t.bad) { score = Math.max(0, score - 2); play('no') } else { score++; play('ok') } reset(t); break }
          if (s.m.position.y < -4 || s.m.position.z < -40) { s.on = false; s.m.position.y = -30 }
        }
        if (time >= 40) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(40)}초`, b: `🎯 ${score}점 · 초록 과녁만! (빨강은 -2)` })
    }

    // ───────── 3차시 ─────────
    if (type === 'balloon') {
      addPlat(0, 0, 0, 36, 36, '#ffd3e0')
      const bs = Array.from({ length: 10 }, (_, i) => {
        const g = new THREE.Group()
        g.add(mesh(new THREE.SphereGeometry(1.1, 16, 12), std(['#f43f5e', '#facc15', '#22c55e', '#3b82f6', '#c79bff'][i % 5], { roughness: 0.3 }), 0, 0, 0), mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 4), std('#ffffff'), 0, -2.1, 0, false))
        g.position.set(rnd(-16, 16), rnd(5.2, 5.8), rnd(-16, 16))
        scene.add(g)
        const a = rnd(0, Math.PI * 2)
        return { g, vx: Math.cos(a) * 4.5, vz: Math.sin(a) * 4.5 }
      })
      const roll = rollers(4, 10, 17, () => { score = Math.max(0, score - 2) })
      update = (dt) => {
        for (const b of bs) {
          b.g.position.x += b.vx * dt; b.g.position.z += b.vz * dt
          if (Math.abs(b.g.position.x) > 16.5) b.vx = -Math.sign(b.g.position.x) * Math.abs(b.vx)
          if (Math.abs(b.g.position.z) > 16.5) b.vz = -Math.sign(b.g.position.z) * Math.abs(b.vz)
          if (near(b.g.position, 1.5) && pos.y + 2.9 > b.g.position.y - 1) { score++; play('ok'); b.g.position.set(rnd(-16, 16), rnd(5.2, 5.8), rnd(-16, 16)) }
        }
        roll(dt)
        if (time >= 35) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(35)}초`, b: `🎈 ${score}개 · 움직이는 풍선을 점프로!` })
    }

    if (type === 'redlight') {
      addPlat(0, 0, -40, 12, 100, '#f2e6c9')
      box(12, 0.06, 0.6, '#f43f5e', 0, 0.04, -84)
      flag(0, 0, -88)
      const lamp = ball(3, '#22c55e', 0, 9, -94, { emissive: '#22c55e', emissiveIntensity: 0.8 })
      let green = true, t = 2.2, grace = 0
      const lastP = new THREE.Vector3(0, 0, 0)
      spawn = new THREE.Vector3(0, 1, 6)
      update = (dt) => {
        t -= dt
        if (t <= 0) { green = !green; t = green ? rnd(1.1, 2.8) : rnd(1.6, 3.4); grace = 0.28; const c = green ? '#22c55e' : '#f43f5e'; const m = lamp.material as THREE.MeshStandardMaterial; m.color.set(c); m.emissive.set(c); play(green ? 'ok' : 'click') }
        grace -= dt
        // 빨간불에 조금이라도 움직이면 처음으로 돌아간다
        if (!green && grace <= 0 && time > 1 && Math.hypot(pos.x - lastP.x, pos.z - lastP.z, pos.y - lastP.y) > 0.02) respawn()
        lastP.copy(pos)
        if (pos.z < -84 && grounded) finish(Math.round(time * 10) / 10)
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: green ? '🟢 초록불! 달려요' : '🔴 빨간불! 멈춰요 (점프 중이어도 걸려요)' })
    }

    if (type === 'sumo') {
      addPlat(0, 0, 0, 24, 24, '#ffd6a5', { round: true })
      spawn = new THREE.Vector3(0, 1, 6)
      onFall = () => finish(score)
      let bots: { g: THREE.Group; vx: number; vz: number; out: boolean }[] = [], wave = 0
      const next = () => { wave++; for (let i = 0; i < 2 + wave; i++) { const a = (i / (2 + wave)) * Math.PI * 2 + wave; bots.push({ g: bot('#f43f5e', Math.cos(a) * 9.5, Math.sin(a) * 9.5), vx: 0, vz: 0, out: false }) } }
      next()
      update = (dt) => {
        const sp = 4.6 + wave * 0.7
        for (const b of bots) {
          const p = b.g.position
          if (b.out) { p.y -= dt * 20; continue }
          const d = Math.hypot(pos.x - p.x, pos.z - p.z) || 1
          if (time > 1.2) { p.x += ((pos.x - p.x) / d) * sp * dt; p.z += ((pos.z - p.z) / d) * sp * dt }
          p.x += b.vx * dt; p.z += b.vz * dt
          const f = Math.max(0, 1 - 4 * dt); b.vx *= f; b.vz *= f
          b.g.rotation.y = Math.atan2(pos.x - p.x, pos.z - p.z)
          // 부딪히면 서로 밀려난다
          if (d < 1.7 && pos.y < 2.5) { const nx = (p.x - pos.x) / d, nz = (p.z - pos.z) / d; b.vx = nx * 15; b.vz = nz * 15; imp.x = -nx * (8 + wave); imp.z = -nz * (8 + wave); play('click') }
          if (Math.hypot(p.x, p.z) > 12.4) { b.out = true; score++; play('ok') }
        }
        if (bots.every((b) => b.out)) { bots = bots.filter((b) => b.g.position.y > -30); next() }
        if (time >= 60) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(60)}초 · ${wave}판`, b: `💥 ${score}명 밀어냄 · 나도 밀려요!` })
    }

    if (type === 'lights') {
      const N = 4, C = 5.2
      const st = new Array<boolean>(N * N).fill(true)
      const tiles = st.map((_, k) => addPlat((k % N - 1.5) * C, 0, (Math.floor(k / N) - 1.5) * C, 5, 5, '#ffe066', { idx: k }))
      const draw = () => tiles.forEach((t, k) => tint(t.m, st[k] ? '#ffe066' : '#33406b'))
      const press = (k: number) => { const x = k % N, y = Math.floor(k / N); for (const [a, b] of [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < N && b < N) st[b * N + a] = !st[b * N + a] }
      do { for (let i = 0; i < 7; i++) press(Math.floor(Math.random() * 16)) } while (st.every(Boolean))
      draw()
      spawn = new THREE.Vector3(-C / 2, 1, C / 2)
      // 점프해서 내려앉은 칸과 그 옆 칸들의 불이 바뀐다
      landed = (p) => { if (time < 1 || p.idx === undefined) return; press(p.idx); draw(); play('click'); if (st.every(Boolean)) finish(Math.round(time * 10) / 10) }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: `💡 ${st.filter(Boolean).length} / 16칸 · 점프로 누르면 옆 칸도 바뀌어요` })
    }

    if (type === 'runner') {
      addPlat(0, 0, -20, 15, 70, '#d9e2ff')
      spawn = new THREE.Vector3(0, 1, 6)
      const stripes = Array.from({ length: 7 }, (_, i) => box(15, 0.05, 0.5, '#aab6e8', 0, 0.03, -i * 10))
      const obs = Array.from({ length: 12 }, () => ({ m: box(1, 1, 1, '#f43f5e', 0, -30, 0), on: false, low: false, w: 0 }))
      moveHook = (wx, _wz, dt) => { pos.x = Math.max(-6.5, Math.min(6.5, pos.x + wx * SPEED * dt)); pos.z = 6; face = Math.PI }
      let gap = 1.5
      const put = (low: boolean, x: number) => { const o = obs.find((q) => !q.on); if (!o) return; o.on = true; o.low = low; o.w = low ? 15 : 4.6; o.m.scale.set(o.w, low ? 1 : 4, 1); tint(o.m, low ? '#f59e0b' : '#f43f5e'); o.m.position.set(x, low ? 0.5 : 2, -52) }
      update = (dt) => {
        const v = 15 + time * 0.4
        for (const s of stripes) { s.position.z += v * dt; if (s.position.z > 14) s.position.z -= 70 }
        gap -= dt
        if (gap <= 0) {
          gap = 13.5 / v
          if (Math.random() < 0.35) put(true, 0)
          else { const lanes = [-4.9, 0, 4.9].sort(() => Math.random() - 0.5); put(false, lanes[0]); if (Math.random() < 0.6) put(false, lanes[1]) }
        }
        for (const o of obs) {
          if (!o.on) continue
          o.m.position.z += v * dt
          if (Math.abs(o.m.position.z - pos.z) < 1 && (o.low ? pos.y < 1 : Math.abs(pos.x - o.m.position.x) < o.w / 2 + 0.5)) { play('no'); finish(Math.floor(time)) }
          if (o.m.position.z > 14) { o.on = false; o.m.position.y = -30 }
        }
        if (time >= 60) finish(60)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 60초`, b: '주황 막대는 점프, 빨간 벽은 옆으로!' })
    }

    // ───────── 4차시 ─────────
    if (type === 'rain') {
      addPlat(0, 0, 0, 26, 26, '#b8f0d0')
      onFall = () => finish(Math.floor(time))
      const ringMat = new THREE.MeshBasicMaterial({ color: '#1f2a5c', transparent: true, opacity: 0.35 })
      const pool = Array.from({ length: 26 }, (_, i) => {
        const b = ball(1.5, PAL[i % 4], 0, -50, 0)
        const ring = mesh(new THREE.CircleGeometry(1.7, 24), ringMat, 0, 0.06, 0, false); ring.rotation.x = -Math.PI / 2
        b.visible = ring.visible = false
        scene.add(ring)
        return { b, ring, on: false }
      })
      let next = 1.5
      update = (dt) => {
        next -= dt
        if (next <= 0) {
          next = Math.max(0.16, 0.42 - time * 0.006)
          const o = pool.find((q) => !q.on)
          if (o) { const aim = Math.random() < 0.5; o.on = true; o.b.visible = o.ring.visible = true; o.b.position.set(aim ? pos.x : rnd(-12, 12), 32, aim ? pos.z : rnd(-12, 12)); o.ring.position.set(o.b.position.x, 0.06, o.b.position.z) }
        }
        for (const o of pool) {
          if (!o.on) continue
          o.b.position.y -= 20 * dt
          o.ring.scale.setScalar(0.4 + (1 - o.b.position.y / 32) * 0.6)
          if (o.b.position.y < 2.6 && pos.y < 3 && near(o.b.position, 2)) { play('no'); finish(Math.floor(time)) }
          if (o.b.position.y < 0.5) { o.on = false; o.b.visible = o.ring.visible = false }
        }
        if (time >= 45) finish(45)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 45초`, b: '바닥의 그림자를 보고 피해요' })
    }

    if (type === 'glass') {
      addPlat(0, 0, 0, 8, 8, '#8ed6a0')
      const ROWS = 9, panels: { p: Plat; real: boolean }[] = []
      for (let r = 0; r < ROWS; r++) {
        const realLeft = Math.random() < 0.5
        for (const side of [-1, 1]) {
          const real = (side < 0) === realLeft
          const p = addPlat(side * 2.8, 0, -7.4 - r * 5.6, 4.4, 4.4, '#a8e8ff', { on: real }, 0.4)
          p.m.material = std(real ? '#ffd43b' : '#a8e8ff', { transparent: true, opacity: 0.6, roughness: 0.1 })
          panels.push({ p, real })
        }
      }
      const endZ = -7.4 - (ROWS - 1) * 5.6 - 7.4
      addPlat(0, 0, endZ, 8, 8, '#ffc93c', { goal: true })
      flag(0, 0, endZ)
      let shown = true
      update = () => {
        if (shown && time > 4) { shown = false; for (const q of panels) tint(q.p.m, '#a8e8ff'); play('click') }
        // 가짜 유리는 밟으면 깨져서 다음부터는 보이지 않는다
        if (pos.y < -0.5 && pos.y > -4) for (const q of panels) if (!q.real && Math.abs(pos.x - q.p.x) < 2.6 && Math.abs(pos.z - q.p.z) < 2.6) q.p.m.visible = false
        if (stand?.goal && grounded) finish(Math.round(time * 10) / 10)
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: shown ? `👀 노란 유리가 진짜! ${Math.max(0, 4 - time).toFixed(1)}초 뒤 사라져요` : '기억한 유리만 밟고 건너요' })
    }

    if (type === 'delivery') {
      addPlat(0, 0, 0, 36, 36, '#e9dcc3')
      const cols = ['#f43f5e', '#3b82f6', '#22c55e']
      const pads = [[-13, -13], [13, -13], [0, 14]].map(([x, z], i) => { scene.add(mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.2, 28), std(cols[i]), x, 0.1, z)); return { x, z } })
      const parcel = box(1.4, 1.4, 1.4, cols[0], 0, 0.7, 0)
      let color = 0, carry = false
      const fresh = () => { carry = false; color = Math.floor(Math.random() * 3); tint(parcel, cols[color]); parcel.position.set(rnd(-6, 6), 0.7, rnd(-6, 6)) }
      fresh()
      const roll = rollers(4, 11, 17, () => { if (carry) fresh() })
      spawn = new THREE.Vector3(0, 1, 6)
      update = (dt) => {
        if (!carry && near(parcel.position, 1.7) && pos.y < 2) { carry = true; play('click') }
        if (carry) {
          parcel.position.set(pos.x, pos.y + 4.9, pos.z)
          if (near(pads[color], 2.8)) { score++; play('ok'); fresh() }
        }
        parcel.rotation.y += dt * 2
        roll(dt)
        if (time >= 50) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(50)}초`, b: `📦 ${score}개 · ${carry ? `${['빨강', '파랑', '초록'][color]} 발판으로! 공에 맞으면 떨어뜨려요` : '상자를 주워요'}` })
    }

    if (type === 'breakout') {
      addPlat(0, 0, 0, 34, 36, '#22305f')
      canJump = false
      camBack = 14; camHigh = 22
      spawn = new THREE.Vector3(0, 1, 13)
      me.add(mesh(new THREE.BoxGeometry(7.5, 0.8, 1), std('#3ecfae'), 0, 0.6, -1.4))
      moveHook = (wx, _wz, dt) => { pos.x = Math.max(-13.5, Math.min(13.5, pos.x + wx * 17 * dt)); pos.z = 13; face = Math.PI }
      const bricks = Array.from({ length: 40 }, (_, k) => ({ m: box(3.2, 1.2, 1.6, ['#f43f5e', '#f59e0b', '#facc15', '#22c55e', '#3b82f6'][Math.floor(k / 8)], -12.25 + (k % 8) * 3.5, 0.6, -14 + Math.floor(k / 8) * 2.2), on: true }))
      const b = { m: ball(0.7, '#ffffff', 0, 0.7, 8, { emissive: '#ffffff', emissiveIntensity: 0.4 }), vx: 6, vz: -12 }
      let lives = 3, wait = 1.5
      update = (dt) => {
        const p = b.m.position
        if (wait > 0) { wait -= dt; p.set(pos.x, 0.7, 10.5); return }
        const sp = 15 + score * 0.35, n = Math.hypot(b.vx, b.vz) || 1
        b.vx = (b.vx / n) * sp; b.vz = (b.vz / n) * sp
        p.x += b.vx * dt; p.z += b.vz * dt
        if (Math.abs(p.x) > 16) { p.x = Math.sign(p.x) * 16; b.vx *= -1 }
        if (p.z < -17) { p.z = -17; b.vz = Math.abs(b.vz) }
        if (b.vz > 0 && p.z > 11 && p.z < 12.6 && Math.abs(p.x - pos.x) < 3.4) { b.vz = -Math.abs(b.vz); b.vx += (p.x - pos.x) * 4; play('click') }
        if (p.z > 18) { lives--; play('no'); if (lives <= 0) { finish(score); return } wait = 1.2; b.vx = rnd(-6, 6); b.vz = -12 }
        for (const k of bricks) {
          if (!k.on) continue
          const dx = p.x - k.m.position.x, dz = p.z - k.m.position.z
          if (Math.abs(dx) < 2.3 && Math.abs(dz) < 1.5) { k.on = false; k.m.visible = false; score++; play('ok'); if (2.3 - Math.abs(dx) < 1.5 - Math.abs(dz)) b.vx *= -1; else b.vz *= -1; break }
        }
        if (score >= 40) finish(40)
      }
      hudText = () => ({ a: `🧱 ${score} / 40개`, b: `❤️ ${lives} · 좌우로 움직여 공을 받아쳐요` })
    }

    if (type === 'treasure') {
      addPlat(0, 0, 0, 44, 44, '#e8d5a3')
      const aura = mesh(new THREE.SphereGeometry(0.5, 16, 12), std('#3b82f6', { emissive: '#3b82f6', emissiveIntensity: 1 }), 0, 6.6, 0, false)
      me.add(aura)
      const t = { x: 0, z: 0 }
      const hide = () => { do { t.x = rnd(-20, 20); t.z = rnd(-20, 20) } while (near(t, 15)) }
      hide()
      const roll = rollers(4, 10, 21, () => {})
      const heat = () => { const d = Math.hypot(t.x - pos.x, t.z - pos.z); return d < 4 ? 3 : d < 9 ? 2 : d < 16 ? 1 : 0 }
      update = (dt) => {
        const h = heat(), c = ['#3b82f6', '#facc15', '#f97316', '#f43f5e'][h], m = aura.material as THREE.MeshStandardMaterial
        m.color.set(c); m.emissive.set(c); aura.scale.setScalar(1 + h * 0.5 + Math.sin(time * 8) * 0.15)
        if (near(t, 1.5)) { box(1.6, 1.2, 1.2, '#ffc93c', t.x, 0.6, t.z, { metalness: 0.5, roughness: 0.3 }); score++; play('ok'); if (score >= 5) { finish(Math.round(time * 10) / 10); return } hide() }
        roll(dt)
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초 · 💎 ${score} / 5`, b: ['🧊 차가워요', '🙂 조금 따뜻해요', '🔥 뜨거워요!', '🔥🔥 바로 근처예요!'][heat()] })
    }

    // ───────── 5차시 ─────────
    if (type === 'color') {
      const COL = [['빨강', '#f43f5e'], ['노랑', '#facc15'], ['초록', '#22c55e'], ['파랑', '#3b82f6']]
      const N = 6
      const tiles: { p: Plat; c: number }[] = []
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) tiles.push({ p: addPlat((i - 2.5) * 4.4, 0, (j - 2.5) * 4.4, 4.2, 4.2, '#ffffff'), c: 0 })
      onFall = () => finish(score)
      spawn = new THREE.Vector3(2.2, 1, 2.2)
      const paint = () => { const order = Array.from({ length: N * N }, (_, k) => k % 4).sort(() => Math.random() - 0.5); tiles.forEach((t, k) => { t.c = order[k]; t.p.on = true; t.p.m.visible = true; tint(t.p.m, COL[t.c][1]) }) }
      paint()
      let phase: 'show' | 'drop' = 'show', remain = 3.5, target = Math.floor(Math.random() * 4)
      update = (dt) => {
        remain -= dt
        if (remain > 0) return
        if (phase === 'show') { phase = 'drop'; remain = 1.6; for (const t of tiles) if (t.c !== target) { t.p.on = false; t.p.m.visible = false } play('click') }
        else {
          score++; play('ok')
          if (score >= 12) { finish(12); return }
          paint(); phase = 'show'; target = Math.floor(Math.random() * 4); remain = Math.max(1.1, 2.8 - score * 0.15)
        }
      }
      hudText = () => ({ a: `🎨 ${score} / 12단계`, b: phase === 'show' ? `「${COL[target][0]}」 바닥으로! ${Math.max(0, remain).toFixed(1)}초` : '버텨요!' })
    }

    if (type === 'race') {
      const SEG = 22, GAP = 3.4, N = 6
      const hurdles: number[] = []
      for (let i = 0; i < N; i++) {
        const z0 = -i * (SEG + GAP)
        addPlat(0, 0, z0 - SEG / 2 + 4, 10, SEG, i % 2 ? '#ffd6a5' : '#ffe9a8', { check: i > 0, idx: i })
        for (const f of [0.42, 0.78]) { const hz = z0 + 4 - SEG * f; hurdles.push(hz); box(10, 1.1, 0.5, '#f43f5e', 0, 0.55, hz) }
      }
      const endZ = -(N - 1) * (SEG + GAP) - SEG + 4
      addPlat(0, 0, endZ - 4, 12, 8, '#ffc93c', { goal: true, idx: N })
      flag(0, 0, endZ - 4)
      const bots = [0, 1, 2].map((i) => ({ g: bot(['#7c9cff', '#c79bff', '#6fd3a8'][i], [-3.8, 1.4, 3.8][i], 2), sp: 10.2 + i * 0.55 }))
      spawn = new THREE.Vector3(-1.2, 1, 2)
      let lastZ = 2
      update = (dt) => {
        checkpoints()
        // 허들은 뛰어넘지 않으면 지나갈 수 없다
        for (const hz of hurdles) if (lastZ > hz + 0.7 && pos.z <= hz + 0.7 && pos.y < 1.2) pos.z = hz + 0.75
        lastZ = pos.z
        if (time > 1) for (const b of bots) { if (b.g.position.z > endZ - 4) b.g.position.z -= b.sp * dt; b.g.position.y = Math.abs(Math.sin(time * 9 + b.sp)) * 1.2; b.g.rotation.y = Math.PI }
        if (stand?.goal && grounded) finish(Math.round(time * 10) / 10)
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: `🏃 지금 ${1 + bots.filter((b) => b.g.position.z < pos.z).length}등 · 허들과 구덩이는 점프!` })
    }

    if (type === 'herd') {
      addPlat(0, 0, 0, 42, 42, '#a7dd8c')
      box(9, 0.06, 9, '#f6e7b0', 15, 0.04, 0)
      for (let i = 0; i <= 3; i++) { box(0.4, 1.6, 0.4, '#8a5a2b', 10.5 + i * 3, 0.8, -4.5); box(0.4, 1.6, 0.4, '#8a5a2b', 10.5 + i * 3, 0.8, 4.5); box(0.4, 1.6, 0.4, '#8a5a2b', 19.5, 0.8, -4.5 + i * 3) }
      const sheep = Array.from({ length: 7 }, () => {
        const g = new THREE.Group()
        g.add(mesh(new THREE.SphereGeometry(1, 14, 10), std('#ffffff'), 0, 1, 0), mesh(new THREE.SphereGeometry(0.5, 10, 8), std('#3a2a22'), 0, 1.3, 0.9))
        g.position.set(rnd(-18, 4), 0, rnd(-18, 18)); scene.add(g)
        return { g, a: rnd(0, 6), penned: false }
      })
      spawn = new THREE.Vector3(8, 1, 12)
      const inPen = (p: THREE.Vector3) => p.x > 10.8 && p.x < 19.2 && Math.abs(p.z) < 4.2
      update = (dt) => {
        for (const s of sheep) {
          const p = s.g.position
          if (s.penned) continue
          const d = Math.hypot(p.x - pos.x, p.z - pos.z) || 1
          let vx = Math.cos(s.a) * 1.5, vz = Math.sin(s.a) * 1.5
          // 내가 가까이 가면 반대쪽으로 도망간다
          if (d < 7.5) { vx = ((p.x - pos.x) / d) * 9.5; vz = ((p.z - pos.z) / d) * 9.5 } else if (Math.random() < 0.01) s.a = rnd(0, 6)
          p.x = Math.max(-20, Math.min(20, p.x + vx * dt)); p.z = Math.max(-20, Math.min(20, p.z + vz * dt))
          p.y = d < 7.5 ? Math.abs(Math.sin(time * 14)) * 0.4 : 0
          s.g.rotation.y = Math.atan2(vx, vz)
          if (inPen(p)) { s.penned = true; p.y = 0; score++; play('ok') }
        }
        if (score >= 7 || time >= 60) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(60)}초`, b: `🐑 ${score} / 7마리 · 뒤에서 몰아 노란 우리에 넣어요` })
    }

    if (type === 'tron') {
      addPlat(0, 0, 0, 40, 40, '#1b2550')
      scene.background = new THREE.Color('#0d1330'); scene.fog = new THREE.Fog('#0d1330', 60, 170)
      onFall = () => finish(Math.floor(time))
      spawn = new THREE.Vector3(0, 1, 14)
      canJump = false
      const geo = new THREE.BoxGeometry(1, 1.1, 1)
      const mats = ['#3ecfae', '#f43f5e', '#f59e0b', '#c79bff'].map((c) => std(c, { emissive: c, emissiveIntensity: 0.6 }))
      const grid = new Map<string, { who: number; t: number }>()
      const key = (x: number, z: number) => `${Math.round(x)},${Math.round(z)}`
      const drop = (x: number, z: number, who: number) => { const k = key(x, z); if (grid.has(k)) return; grid.set(k, { who, t: time }); scene.add(mesh(geo, mats[who], Math.round(x), 0.55, Math.round(z), false)) }
      const crash = (x: number, z: number, who: number) => { const c = grid.get(key(x, z)); return !!c && (c.who !== who || time - c.t > 0.5) }
      const dir = { x: 0, z: -1 }
      // 멈출 수 없다: 항상 앞으로 달리고 방향만 바꾼다
      moveHook = (wx, wz, dt) => {
        if (time < 1) return
        if (wx || wz) { if (Math.abs(wx) > Math.abs(wz)) { dir.x = Math.sign(wx); dir.z = 0 } else { dir.x = 0; dir.z = Math.sign(wz) } }
        pos.x += dir.x * 9.5 * dt; pos.z += dir.z * 9.5 * dt; face = Math.atan2(dir.x, dir.z)
      }
      const bots = [1, 2, 3].map((w) => ({ g: bot(['', '#f43f5e', '#f59e0b', '#c79bff'][w], [-14, 0, 14][w - 1], -14), w, dx: w === 2 ? 1 : 0, dz: w === 2 ? 0 : 1, alive: true }))
      const free = (x: number, z: number, w: number) => Math.abs(x) < 19 && Math.abs(z) < 19 && !crash(x, z, w)
      update = (dt) => {
        if (time < 1) return
        drop(pos.x - dir.x * 1.2, pos.z - dir.z * 1.2, 0)
        if (crash(pos.x, pos.z, 0)) { play('no'); finish(Math.floor(time)); return }
        for (const b of bots) {
          if (!b.alive) continue
          const p = b.g.position
          if (!free(p.x + b.dx * 2.2, p.z + b.dz * 2.2, b.w) || Math.random() < 0.012) {
            const turns = [[b.dz, -b.dx], [-b.dz, b.dx]].filter(([x, z]) => free(p.x + x * 2.2, p.z + z * 2.2, b.w))
            if (turns.length) { const [x, z] = pick(turns); b.dx = x; b.dz = z; p.x = Math.round(p.x); p.z = Math.round(p.z) }
          }
          p.x += b.dx * 8.5 * dt; p.z += b.dz * 8.5 * dt
          b.g.rotation.y = Math.atan2(b.dx, b.dz)
          drop(p.x - b.dx * 1.2, p.z - b.dz * 1.2, b.w)
          if (crash(p.x, p.z, b.w) || Math.abs(p.x) > 19.6 || Math.abs(p.z) > 19.6) { b.alive = false; b.g.visible = false; play('ok') }
        }
        if (time >= 45) finish(45)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 45초`, b: `빛 꼬리에 닿으면 끝! 남은 상대 ${bots.filter((b) => b.alive).length}` })
    }

    if (type === 'slide') {
      addPlat(0, 0, 8, 16, 16, '#ffd6a5')
      addPlat(0, 0, -30, 16, 60, '#d8f3ff')
      const rings = [[6, '#3b82f6'], [4, '#facc15'], [2, '#f43f5e']].map(([r, c], i) => { const m = mesh(new THREE.CylinderGeometry(r as number, r as number, 0.06, 32), std(c as string), 0, 0.04 + i * 0.02, -20, false); scene.add(m); return m })
      spawn = new THREE.Vector3(0, 1, 14)
      canJump = false
      const v = { x: 0, z: 0 }, t = { x: 0, z: -25 }
      let tries = 0, slid = false, last = -1
      const aim = () => { t.x = rnd(-3.5, 3.5); t.z = rnd(-45, -14); rings.forEach((m) => { m.position.x = t.x; m.position.z = t.z }) }
      const nextTry = (pts: number) => { last = pts; score += pts; tries++; play(pts >= 7 ? 'ok' : 'click'); if (tries >= 5) { finish(score); return } v.x = v.z = 0; slid = false; pos.copy(spawn); vy = 0; aim() }
      aim()
      onFall = () => nextTry(0)
      // 주황 바닥에서는 달릴 수 있고, 얼음 위에서는 미끄러지기만 한다
      moveHook = (wx, wz, dt) => {
        if (pos.z > 0) { v.x += wx * 24 * dt; v.z += wz * 24 * dt; const f = Math.max(0, 1 - 1.5 * dt); v.x *= f; v.z *= f; const n = Math.hypot(v.x, v.z); if (n > 15) { v.x *= 15 / n; v.z *= 15 / n } }
        else { slid = true; const n = Math.hypot(v.x, v.z); if (n > 0) { const m = Math.max(0, n - 3.2 * dt); v.x *= m / n; v.z *= m / n } }
        pos.x += v.x * dt; pos.z += v.z * dt
        if (pos.z > 15.5) { pos.z = 15.5; v.z = 0 }
        if (Math.hypot(v.x, v.z) > 0.5) face = Math.atan2(v.x, v.z)
      }
      update = () => { if (slid && grounded && Math.hypot(v.x, v.z) < 0.1) nextTry(Math.max(0, 10 - Math.floor(Math.hypot(pos.x - t.x, pos.z - t.z) / 1.1))) }
      hudText = () => ({ a: `🥌 ${Math.min(tries + 1, 5)} / 5번째 · 합계 ${score}점`, b: last < 0 ? '달리다가 얼음에서 미끄러져 과녁 가운데에 멈춰요' : `방금 ${last}점!` })
    }

    // ───────── 6차시 ─────────
    if (type === 'stealth') {
      addPlat(0, 0, -27, 28, 74, '#2b3566')
      scene.background = new THREE.Color('#141a3a'); scene.fog = new THREE.Fog('#141a3a', 60, 170)
      box(2.2, 1.6, 1.6, '#ffc93c', 0, 0.8, -60, { emissive: '#ffb300', emissiveIntensity: 0.6 })
      spawn = new THREE.Vector3(0, 1, 6)
      const R = 9.5, HALF = 0.5
      const coneGeo = new THREE.CircleGeometry(R, 20, -HALF, HALF * 2)
      const coneMat = new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      const guards = [0, 1, 2, 3, 4, 5].map((i) => {
        const g = bot('#f43f5e', 0, -6 - i * 9.5)
        const pivot = new THREE.Group(); const cone = new THREE.Mesh(coneGeo, coneMat); cone.rotation.x = -Math.PI / 2; pivot.add(cone); pivot.position.y = 0.08; scene.add(pivot)
        return { g, pivot, z: -6 - i * 9.5, sp: 0.9 + (i % 3) * 0.35, ph: i * 1.7, h: 0 }
      })
      update = () => {
        for (const q of guards) {
          q.g.position.x = Math.sin(time * q.sp * 0.6 + q.ph) * 9
          q.h = time * q.sp * (q.ph % 2 > 1 ? 1 : -1) + q.ph
          q.pivot.position.x = q.g.position.x; q.pivot.position.z = q.z; q.pivot.rotation.y = q.h
          q.g.rotation.y = q.h + Math.PI / 2
          // 손전등 불빛 안에 들어가면 들킨다
          const dx = pos.x - q.g.position.x, dz = pos.z - q.z, d = Math.hypot(dx, dz)
          let diff = Math.atan2(-dz, dx) - q.h
          diff = Math.atan2(Math.sin(diff), Math.cos(diff))
          if (time > 1 && d < R && d > 0.3 && Math.abs(diff) < HALF && pos.z < 2) respawn()
        }
        if (near({ x: 0, z: -60 }, 2)) finish(Math.round(time * 10) / 10)
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: '🔦 불빛을 피해 끝에 있는 보물까지!' })
    }

    if (type === 'sokoban') {
      const N = 7, C = 4, cx = (i: number) => (i - 3) * C
      addPlat(0, 0, 0, N * C + 6, N * C + 6, '#cfd8f5')
      const flip = Math.random() < 0.5, fx = (i: number) => (flip ? 6 - i : i)
      const START = [[2, 4], [4, 3], [4, 1]].map(([x, y]) => [fx(x), y]), GOAL = [[2, 1], [1, 3], [4, 5]].map(([x, y]) => [fx(x), y])
      for (const [x, y] of GOAL) box(3.4, 0.08, 3.4, '#3ecfae', cx(x), 0.05, cx(y))
      for (let i = 0; i <= N; i++) { box(N * C, 0.04, 0.1, '#9aa7d8', 0, 0.03, (i - 3.5) * C); box(0.1, 0.04, N * C, '#9aa7d8', (i - 3.5) * C, 0.03, 0) }
      const boxes = START.map(([x, y]) => { const s: Solid = { x: cx(x), z: cx(y), w: 3.4, d: 3.4, top: 3.2 }; solids.push(s); return { cx: x, cy: y, s, m: box(3.4, 3.2, 3.4, '#f59e0b', cx(x), 1.6, cx(y)), push: 0 } })
      const resetPad = { x: cx(fx(0)), z: cx(6) }
      scene.add(mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.12, 24), std('#f43f5e'), resetPad.x, 0.07, resetPad.z))
      spawn = new THREE.Vector3(cx(3), 1, cx(6))
      let cool = 0
      const isGoal = (b: { cx: number; cy: number }) => GOAL.some(([x, y]) => x === b.cx && y === b.cy)
      const onGoal = () => boxes.filter(isGoal).length
      update = (dt) => {
        cool -= dt
        for (const b of boxes) {
          const tx = cx(b.cx), tz = cx(b.cy)
          b.s.x += (tx - b.s.x) * Math.min(1, dt * 12); b.s.z += (tz - b.s.z) * Math.min(1, dt * 12)
          b.m.position.x = b.s.x; b.m.position.z = b.s.z
          tint(b.m, isGoal(b) ? '#22c55e' : '#f59e0b')
          const dx = pos.x - tx, dz = pos.z - tz
          // 상자 옆에 붙어서 0.2초쯤 밀면 한 칸 움직인다
          if (Math.abs(dx) < 2.45 && Math.abs(dz) < 2.45 && pos.y < 3) {
            const px = Math.abs(dx) > Math.abs(dz) ? -Math.sign(dx) : 0, pz = px ? 0 : -Math.sign(dz)
            const nx = b.cx + px, ny = b.cy + pz
            const ok = nx >= 0 && ny >= 0 && nx < N && ny < N && !boxes.some((o) => o !== b && o.cx === nx && o.cy === ny)
            b.push = ok && (px ? Math.abs(dz) < 1.3 : Math.abs(dx) < 1.3) && inX * px + inZ * pz > 0.5 ? b.push + dt : 0
            if (b.push > 0.2) { b.push = 0; b.cx = nx; b.cy = ny; play('click'); if (onGoal() === 3) finish(Math.round(time * 10) / 10) }
          } else b.push = 0
        }
        if (cool <= 0 && near(resetPad, 1.5)) { cool = 2; boxes.forEach((b, i) => { b.cx = START[i][0]; b.cy = START[i][1] }); play('no') }
      }
      hudText = () => ({ a: `⏱ ${time.toFixed(1)}초`, b: `📦 ${onGoal()} / 3 · 상자를 초록 칸으로 밀어요 (빨간 원 = 처음부터)` })
    }

    if (type === 'garden') {
      addPlat(0, 0, 0, 36, 36, '#c9b28a')
      const dryC = new THREE.Color('#8a5a2b'), wetC = new THREE.Color('#22c55e')
      const pots = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 12.5, z = Math.sin(a) * 12.5
        scene.add(mesh(new THREE.CylinderGeometry(1.4, 1, 1.4, 16), std('#b5651d'), x, 0.7, z))
        const leaf = mesh(new THREE.ConeGeometry(1.5, 3.4, 12), std('#22c55e'), x, 3.1, z); scene.add(leaf)
        return { x, z, leaf, w: rnd(0.6, 1), rate: rnd(0.8, 1.2) }
      })
      update = (dt) => {
        const dry = 0.062 + time * 0.0014
        for (const p of pots) {
          p.w -= dry * p.rate * dt
          if (near(p, 2.8)) p.w = Math.min(1, p.w + 0.55 * dt)
          p.leaf.scale.set(0.5 + p.w * 0.5, 0.25 + p.w * 0.75, 0.5 + p.w * 0.5)
          p.leaf.position.y = 1.4 + (0.25 + p.w * 0.75) * 1.7
          ;(p.leaf.material as THREE.MeshStandardMaterial).color.copy(dryC).lerp(wetC, Math.max(0, Math.min(1, p.w * 1.6)))
          if (p.w <= 0) { play('no'); finish(Math.floor(time)); return }
        }
        if (time >= 60) finish(60)
      }
      hudText = () => ({ a: `⏱ ${Math.floor(time)} / 60초`, b: `🪴 가장 목마른 화분 ${Math.round(Math.max(0, Math.min(...pots.map((p) => p.w))) * 100)}% · 옆에 서면 물을 줘요` })
    }

    if (type === 'odd') {
      addPlat(0, 0, 0, 36, 36, '#dfe7ff')
      const crowd = Array.from({ length: 20 }, () => ({ g: plainBot('#888888', 0, 0), tx: 0, tz: 0 }))
      let odd = 0, round = 0, n = 0
      const setup = () => {
        round++; n = Math.min(20, 9 + round * 2)
        const hue = Math.random(), delta = Math.max(0.045, 0.17 - round * 0.02) * (Math.random() < 0.5 ? 1 : -1)
        odd = Math.floor(Math.random() * n)
        crowd.forEach((c, i) => {
          c.g.visible = i < n
          do { c.g.position.set(rnd(-16, 16), 0, rnd(-16, 16)) } while (near(c.g.position, 6))
          c.tx = rnd(-16, 16); c.tz = rnd(-16, 16)
          ;((c.g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHSL(hue, 0.7, 0.55 + (i === odd ? delta : 0))
        })
      }
      setup()
      update = (dt) => {
        crowd.forEach((c, i) => {
          if (i >= n) return
          const p = c.g.position, d = Math.hypot(c.tx - p.x, c.tz - p.z)
          if (d < 0.6) { c.tx = rnd(-16, 16); c.tz = rnd(-16, 16) } else { p.x += ((c.tx - p.x) / d) * 4.5 * dt; p.z += ((c.tz - p.z) / d) * 4.5 * dt; c.g.rotation.y = Math.atan2(c.tx - p.x, c.tz - p.z) }
          p.y = Math.abs(Math.sin(time * 9 + i)) * 0.2
        })
        if (stun <= 0 && pos.y < 2.5) {
          const hit = crowd.findIndex((c, i) => i < n && near(c.g.position, 1.4))
          if (hit === odd) { score++; play('ok'); setup() } else if (hit >= 0) { stun = 1.5; vy = 9; play('no') }
        }
        if (time >= 50) finish(score)
      }
      hudText = () => ({ a: `⏱ ${left(50)}초`, b: `🔍 ${score}명 찾음 · 옷 색이 살짝 다른 한 명을 잡아요 (틀리면 기절)` })
    }

    if (type === 'jet') {
      addPlat(0, 0, -10, 10, 28, '#8ed6a0')
      canJump = false
      const TOTAL = 22
      let prevY = 8
      const rings = Array.from({ length: TOTAL }, (_, i) => {
        prevY = Math.max(4, Math.min(16, prevY + rnd(-6, 6)))
        const m = mesh(new THREE.TorusGeometry(3, 0.35, 10, 28), std('#ffc93c', { emissive: '#ffb300', emissiveIntensity: 0.5 }), rnd(-5.5, 5.5), prevY, -40 - i * 13, false); scene.add(m)
        return { m, done: false }
      })
      let miss = 0, lastZ = 0
      moveHook = (wx, _wz, dt) => { pos.z -= 11.5 * dt; pos.x = Math.max(-8, Math.min(8, pos.x + wx * 10 * dt)); if (held) vy = Math.min(13, vy + 64 * dt); if (pos.y > 19) { pos.y = 19; vy = Math.min(0, vy) } face = Math.PI }
      onFall = () => finish(score)
      update = () => {
        for (const r of rings) {
          if (r.done || !(lastZ > r.m.position.z && pos.z <= r.m.position.z)) continue
          r.done = true
          if (Math.hypot(pos.x - r.m.position.x, pos.y + 1.6 - r.m.position.y) < 2.9) { score++; play('ok'); tint(r.m, '#22c55e') } else { miss++; play('no'); tint(r.m, '#f43f5e') }
        }
        lastZ = pos.z
        if (pos.y < -7 || miss >= 4 || rings[TOTAL - 1].done) finish(score)
      }
      hudText = () => ({ a: `💍 ${score} / ${TOTAL}개`, b: `놓침 ${miss} / 4 · 버튼(스페이스)을 누르고 있으면 올라가요` })
    }
    pos.copy(spawn)

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      cv.style.width = '100%'; cv.style.height = '100%'
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const keys = new Set<string>()
    const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' ', 'q', 'e']
    const kd = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (MOVE.includes(k)) { keys.add(k); e.preventDefault(); e.stopPropagation() } }
    const ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true)
    let drag: number | null = null
    const pd = (e: PointerEvent) => { drag = e.clientX }
    const pm = (e: PointerEvent) => { if (drag === null) return; yaw -= (e.clientX - drag) * 0.008; drag = e.clientX }
    const pu = () => { drag = null }
    cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu)

    let raf = 0, t0 = performance.now(), lastHud = 0
    const cam = new THREE.Vector3(), want = new THREE.Vector3(), look = new THREE.Vector3()
    let first = true
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t
      if (!ended) {
        time += dt
        stun = Math.max(0, stun - dt)
        yaw += ((keys.has('q') ? 1 : 0) - (keys.has('e') ? 1 : 0)) * dt * 2.2
        for (const p of plats) {
          if (p.blink) { const cyc = (time + p.blink.ph) % (p.blink.on + p.blink.off); p.on = cyc < p.blink.on; p.m.visible = p.on && !(cyc > p.blink.on - 0.45 && Math.floor(time * 12) % 2 === 0) }
          if (!p.move) continue
          const v = p.move.base + Math.sin(time * p.move.sp + p.move.ph) * p.move.amp, old = p[p.move.ax]
          p[p.move.ax] = v
          p.m.position.set(p.x, p.y - p.h / 2, p.z)
          if (stand === p && grounded) { if (p.move.ax === 'y') pos.y = p.y; else pos[p.move.ax] += v - old }
        }
        const ix = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0) + pad.current.x
        const iz = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0) + pad.current.y
        const moving = !!(ix || iz) && stun <= 0.6
        inX = inZ = 0
        if (moving) { const c = Math.cos(yaw), s = Math.sin(yaw), len = Math.hypot(ix, iz); inX = (ix * c + iz * s) / len; inZ = (-ix * s + iz * c) / len }
        if (moveHook) moveHook(inX, inZ, dt)
        else if (moving) { pos.x += inX * SPEED * dt; pos.z += inZ * SPEED * dt }
        if (moving) {
          if (!moveHook) { let diff = Math.atan2(inX, inZ) - face; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); face += diff * Math.min(1, dt * 14) }
          stepT += dt * 11
        }
        pos.x += imp.x * dt; pos.z += imp.z * dt
        const fr = Math.max(0, 1 - 4 * dt); imp.x *= fr; imp.z *= fr
        // 벽·상자에 막히기
        for (const s of solids) {
          if (pos.y > s.top - 0.1) continue
          const dx = pos.x - s.x, dz = pos.z - s.z, ox = s.w / 2 + 0.6 - Math.abs(dx), oz = s.d / 2 + 0.6 - Math.abs(dz)
          if (ox > 0 && oz > 0) { if (ox < oz) pos.x += Math.sign(dx || 1) * ox; else pos.z += Math.sign(dz || 1) * oz }
        }
        const pressed = keys.has(' ') || jump.current
        if (action && pressed && !held) action()
        held = pressed
        if (canJump && pressed && grounded) { vy = JUMP; grounded = false; stand = null; play('click') }
        const prevY = pos.y, wasGround = grounded
        vy -= GRAVITY * dt
        pos.y += vy * dt
        grounded = false
        if (vy <= 0) for (const p of plats) {
          if (!p.on || prevY < p.y - 0.05 || pos.y > p.y) continue
          const inside = p.round ? Math.hypot(pos.x - p.x, pos.z - p.z) < p.w / 2 + 0.3 : Math.abs(pos.x - p.x) < p.w / 2 + 0.45 && Math.abs(pos.z - p.z) < p.d / 2 + 0.45
          if (inside) { pos.y = p.y; vy = 0; grounded = true; stand = p; break }
        }
        if (!grounded) { stand = null; air += dt } else { if (!wasGround && air > 0.3 && landed && stand) landed(stand); air = 0 }
        if (pos.y < -20) onFall()
        for (const b of botList) b.userData.ry = b.rotation.y
        update(dt)
        // 상대 캐릭터도 움직일 때 걷는 동작을 하고, 게임이 방향을 정하지 않으면 가는 쪽을 본다
        for (const b of botList) {
          const U = b.userData, dx = b.position.x - U.lx, dz = b.position.z - U.lz, mv = Math.hypot(dx, dz) > 0.004
          if (mv) { U.ph += dt * 11; if (b.rotation.y === U.ry) b.rotation.y = Math.atan2(dx, dz) }
          U.lx = b.position.x; U.lz = b.position.z
          walk(b, U.ph, mv)
        }
        me.position.set(pos.x, pos.y + (moving && grounded ? Math.abs(Math.sin(stepT)) * 0.05 : 0), pos.z)
        walk(me, stepT, moving)
        me.rotation.y = face
        me.visible = stun <= 0 || Math.floor(t / 90) % 2 === 0
        if (t - lastHud > 120) { lastHud = t; setHud(hudText()) }
      }
      want.set(pos.x + Math.sin(yaw) * camBack, Math.max(pos.y, -6) + camHigh, pos.z + Math.cos(yaw) * camBack)
      if (first) { cam.copy(want); first = false } else cam.lerp(want, Math.min(1, dt * 8))
      camera.position.copy(cam)
      look.set(pos.x, Math.max(pos.y, -6) + 2, pos.z)
      camera.lookAt(look)
      sun.position.set(pos.x + 18, pos.y + 40, pos.z + 14); sun.target.position.copy(pos)
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true)
      cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu)
      dispose(scene)
      renderer.dispose()
      cv.remove()
    }
  }, [])

  if (fail) return <p className="mt-4 rounded-2xl bg-ivory p-4 text-center">이 기기에서는 3D 게임을 열 수 없어요. 「보너스 게임」을 해 보세요.</p>
  const hold = (set: (on: boolean) => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); set(true) }, onPointerUp: () => set(false), onPointerLeave: () => set(false), onPointerCancel: () => set(false) })
  const padBtn = (x: number, y: number, t: string, aria: string) => <button aria-label={aria} className="flex h-11 w-11 items-center justify-center rounded-2xl border-0 bg-navy-900/70 text-lg text-white active:bg-mint-600" style={{ touchAction: 'none', userSelect: 'none' }} {...hold((on) => { pad.current = on ? { x, y } : { x: 0, y: 0 } })}>{t}</button>
  const btn = BTN[type] ?? '점프'
  return (
    <div className="mt-2">
      <div ref={frame} className={full && !document.fullscreenElement ? 'fixed inset-0 z-[60] overflow-hidden' : 'relative w-full overflow-hidden rounded-2xl'} style={{ height: full ? '100dvh' : 'min(62vh, 520px)', background: '#9fd8ff' }}>
        <div ref={host} className="absolute inset-0" />
        <button onClick={toggleFull} aria-pressed={full} className="absolute right-2 top-11 z-10 rounded-full border-0 bg-navy-900/80 px-3 py-1.5 text-xs font-bold text-white">{full ? '✕ 전체 화면 끝내기' : '⛶ 전체 화면'}</button>
        <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap justify-between gap-1 text-sm font-black">
          <span className="rounded-full bg-white/90 px-3 py-1">{hud.a}</span><span className="rounded-full bg-white/90 px-3 py-1">{hud.b}</span>
        </div>
        <div className="absolute bottom-2 left-2 hidden grid-cols-3 gap-1 [@media(pointer:coarse)]:grid">
          <span />{padBtn(0, -1, '▲', '앞으로')}<span />
          {padBtn(-1, 0, '◀', '왼쪽으로')}<span />{padBtn(1, 0, '▶', '오른쪽으로')}
          <span />{padBtn(0, 1, '▼', '뒤로')}<span />
        </div>
        {btn && <button aria-label={btn} className="absolute bottom-3 right-3 h-16 w-16 rounded-full border-0 bg-mint-500 text-sm font-black text-navy-950 shadow-lg active:bg-mint-600" style={{ touchAction: 'none', userSelect: 'none' }} {...hold((on) => { jump.current = on })}>{btn}</button>}
      </div>
      <p className="mt-1 text-center text-xs text-navy-500">이동: 방향키·W A S D{btn ? ` · ${btn}: 스페이스바(또는 화면 버튼)` : ''} · 시점: 화면 끌기 또는 Q·E</p>
    </div>
  )
}
