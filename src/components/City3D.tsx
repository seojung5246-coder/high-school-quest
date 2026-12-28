import { useEffect, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { CharId } from '../types'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { GAME_ROADS, GAME_TREES, OX_FIELD, OX_O, OX_X, WORLD } from '../data/campus'

/**
 * 3D 도시 화면 (three.js)
 * - 위치 계산·대화·미션 입장은 Campus.tsx가 맡고, 여기서는 같은 좌표(1200 × 760)를 입체로 그리기만 한다.
 * - 지도 좌표 10 = 3D 거리 1. 지도의 아래쪽(y가 큰 쪽)이 카메라 쪽(+Z)이다.
 */
const S = 0.1
const _tmpV = new THREE.Vector3()

export type Pick3D = { kind: 'ground'; x: number; y: number } | { kind: 'door' | 'npc' | 'spot'; id: string }

export interface City3DProps {
  posRef: MutableRefObject<{ x: number; y: number }>
  char: CharId
  name: string
  buildings: { id: string; x: number; y: number; w: number; h: number; name: string; no: string; color: string; icon: string; open: boolean; done: boolean }[]
  npcs: { id: string; name: string; face: string; x: number; y: number; done: boolean; model?: string }[]
  spots: { id: string; name: string; icon: string; x: number; y: number; done: boolean; game?: boolean }[]
  coins: { id: string; x: number; y: number }[]
  far: boolean
  /** 지금 할 일의 목적지 (지도 좌표). 길 안내 화살표와 빛기둥을 보여 준다 */
  goal?: { x: number; y: number } | null
  /** 카메라가 내 캐릭터 둘레를 도는 각도(라디안). 이동 방향 계산에도 쓰이므로 Campus와 함께 쓴다 */
  yawRef: MutableRefObject<number>
  /** 화면의 회전 버튼을 누르고 있는 동안 -1 / 1 */
  spinRef: MutableRefObject<number>
  /** 달리기 중인지 (Shift 키 또는 달리기 버튼) */
  runRef?: MutableRefObject<boolean>
  /** 내 캐릭터에게 시킬 동작. 재생하면 null로 되돌린다 */
  emoteRef?: MutableRefObject<Emote | null>
  /** 화면의 확대(1)·축소(-1) 버튼을 누르고 있는 동안의 값 */
  zoomRef?: MutableRefObject<number>
  /** 화면의 위아래 시선 버튼을 누르고 있는 동안 -1(내려다보기) / 1(올려 보기) */
  tiltRef: MutableRefObject<number>
  onPick: (t: Pick3D) => void
  onFail: () => void
}

export const std = (color: string | number, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o })

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}

/** 글자 간판 (항상 카메라를 바라보는 스프라이트) */
export function label(text: string, o: { bg?: string; fg?: string; size?: number; sub?: string; h?: number } = {}) {
  const size = o.size ?? 44, pad = 18, sub = o.sub
  const c = document.createElement('canvas')
  const g = c.getContext('2d')!
  const font = `900 ${size}px "Pretendard", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`
  const subFont = `700 ${Math.round(size * 0.6)}px "Pretendard", "Malgun Gothic", sans-serif`
  g.font = font
  let w = g.measureText(text).width
  if (sub) { g.font = subFont; w = Math.max(w, g.measureText(sub).width) }
  c.width = Math.ceil(w + pad * 2)
  c.height = Math.ceil(size * 1.35 + (sub ? size * 0.8 : 0) + pad)
  g.fillStyle = o.bg ?? 'rgba(255,255,255,.92)'
  g.beginPath(); g.roundRect(0, 0, c.width, c.height, Math.min(c.height / 2, 30)); g.fill()
  g.fillStyle = o.fg ?? '#1f2a5c'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  let y = pad / 2 + size * 0.68
  if (sub) { g.font = subFont; g.fillText(sub, c.width / 2, pad / 2 + size * 0.4); y = pad / 2 + size * 0.8 + size * 0.62 }
  g.font = font
  g.fillText(text, c.width / 2, y)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
  const h = o.h ?? (sub ? 3 : 1.9)
  sp.scale.set((h * c.width) / c.height, h, 1)
  return sp
}

export function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
    for (const mt of mats) { (mt as THREE.SpriteMaterial).map?.dispose(); mt.dispose() }
  })
}

/** 미션 건물 */
function building(b: City3DProps['buildings'][number]) {
  const g = new THREE.Group()
  const w = b.w * S, d = b.h * S, H = 7
  const col = b.open ? b.color : '#9aa1b8'
  g.position.set((b.x + b.w / 2) * S, 0, (b.y + b.h / 2) * S)
  g.add(mesh(new THREE.BoxGeometry(w, H, d), std(b.open ? '#fffaf0' : '#d5d8e3'), 0, H / 2, 0))
  g.add(mesh(new THREE.BoxGeometry(w + 1.2, 1.3, d + 1.2), std(col), 0, H + 0.65, 0))
  g.add(mesh(new THREE.BoxGeometry(w * 0.55, 1.4, d * 0.55), std(col), 0, H + 2, 0))
  g.add(mesh(new THREE.BoxGeometry(3.2, 4.4, 0.5), std(col), 0, 2.2, d / 2 + 0.1, false))
  g.add(mesh(new THREE.BoxGeometry(5.6, 0.4, 2.2), std('#f3e9cf'), 0, 0.2, d / 2 + 1.2, false))
  const win = std(b.open ? '#bfe9ff' : '#b9bfd0', { roughness: 0.3, emissive: b.open ? '#7cc8ee' : '#000000', emissiveIntensity: 0.25 })
  for (const x of [-0.36, -0.2, 0.2, 0.36]) g.add(mesh(new THREE.BoxGeometry(w * 0.11, 1.6, 0.3), win, w * x, 4.9, d / 2 + 0.05, false))
  for (const z of [-0.25, 0.25]) for (const sx of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.3, 1.6, d * 0.22), win, (sx * w) / 2, 4.6, d * z, false))
  const sign = label(`${b.open ? b.icon : '🔒'} ${b.name}`, { sub: `MISSION ${b.no} · ${b.done ? '완료 ✓' : b.open ? '도전!' : '잠김'}`, bg: b.done ? 'rgba(62,207,174,.95)' : b.open ? 'rgba(255,255,255,.95)' : 'rgba(213,216,227,.95)', h: 3.6 })
  sign.position.set(0, H + 5, d / 2)
  g.add(sign)
  g.userData = { kind: 'door', id: b.id, cx: g.position.x, cz: g.position.z, w, d, faded: false }
  return g
}

export function person(body: string, robot = false) {
  const g = new THREE.Group()
  g.add(mesh(new THREE.CylinderGeometry(0.75, 1.0, 2.2, 16), std(body), 0, 1.3, 0))
  g.add(mesh(new THREE.SphereGeometry(0.28, 8, 8), std('#3a4266'), -0.42, 0.22, 0))
  g.add(mesh(new THREE.SphereGeometry(0.28, 8, 8), std('#3a4266'), 0.42, 0.22, 0))
  if (robot) {
    g.add(mesh(new THREE.BoxGeometry(1.7, 1.4, 1.5), std('#e9edf8', { roughness: 0.4 }), 0, 3.15, 0))
    g.add(mesh(new THREE.BoxGeometry(1.2, 0.6, 0.1), std('#1f2a5c'), 0, 3.2, 0.76, false))
    g.add(mesh(new THREE.SphereGeometry(0.16, 8, 8), std('#3ecfae', { emissive: '#3ecfae' }), 0, 4.25, 0, false))
  } else {
    g.add(mesh(new THREE.SphereGeometry(0.95, 20, 16), std('#ffd9b3'), 0, 3.2, 0))
    g.add(mesh(new THREE.SphereGeometry(0.99, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), std('#3a2a22'), 0, 3.28, -0.06, false))
    for (const x of [-0.33, 0.33]) g.add(mesh(new THREE.SphereGeometry(0.1, 8, 8), std('#1f2a5c'), x, 3.2, 0.9, false))
  }
  return g
}

const FIG_IDS: CharId[] = ['boy', 'boy2', 'girl', 'girl2', 'girl3', 'boy3', 'girl4', 'girl5', 'boy4', 'girl6', 'girl7', 'robot']

/** 클레이 그림을 본뜬 입체 캐릭터. 앞쪽은 +z. */
/** 내가 고른 캐릭터와 로봇을 뺀 학생들: 도시의 NPC와 행인으로 쓴다 */
export const others = (mine: CharId) => { const l = FIG_IDS.filter((c) => c !== mine && c !== 'robot'); return l.length >= 10 ? l : l.concat(l) }

// 입체 모델 파일(GLB)이 준비된 캐릭터. 없는 캐릭터는 도형 모형을 그대로 쓴다.
const MODELS: Partial<Record<CharId, string>> = Object.fromEntries(FIG_IDS.map((c) => [c, `models/${c}.glb`]))
const FIG_H = 5 // 캐릭터 키(장면 단위)
type Tpl = { root: THREE.Object3D; rigged: boolean; clips: Record<string, THREE.AnimationClip> }
const tplCache = new Map<string, Promise<Tpl>>()
const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** 그림처럼 밝은 점토 느낌: 금속성 제거, 그늘진 면도 원래 색이 보이게 */
function clay(mt: THREE.MeshStandardMaterial) {
  if (mt.userData.clay) return
  mt.userData.clay = true
  mt.metalness = 0; mt.metalnessMap = null
  mt.roughness = 0.9; mt.roughnessMap = null
  mt.emissive = new THREE.Color('#ffffff'); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0.38
  if (mt.map) { mt.map.generateMipmaps = false; mt.map.minFilter = THREE.LinearFilter; mt.map.needsUpdate = true }
  mt.normalMap = null
  mt.needsUpdate = true
}

// 팔다리 위치(키에 대한 비율). 양팔을 살짝 벌리고 선 자세의 캐릭터 그림 기준
const RIG = { hip: 0.345, legX: 0.045, shX: 0.085, shY: 0.6, handX: 0.215, handY: 0.385, armR: 0.052 }

/**
 * 뼈대가 없는 모델에 팔다리 뼈대를 만들어 붙인다.
 * 키를 FIG_H로 맞추고 발을 바닥에, 몸 중심을 원점에 놓은 뒤, 꼭짓점 위치를 보고 다리·팔에 속하는 정도를 정한다.
 */
function rigModel(scene: THREE.Object3D): THREE.Object3D {
  scene.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(scene)
  const k = FIG_H / (box.max.y - box.min.y)
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2))
  const H = FIG_H
  const root = new THREE.Group()
  const mk = (n: string, x: number, y: number) => { const b = new THREE.Bone(); b.name = n; b.position.set(x * H, y * H, 0); return b }
  const bones = [mk('body', 0, 0), mk('legA', RIG.legX, RIG.hip), mk('legB', -RIG.legX, RIG.hip), mk('armA', RIG.shX, RIG.shY), mk('armB', -RIG.shX, RIG.shY)]
  for (let i = 1; i < 5; i++) bones[0].add(bones[i])
  root.add(bones[0])
  root.updateMatrixWorld(true)
  const skel = new THREE.Skeleton(bones)
  const meshes: THREE.Mesh[] = []
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
  const v = new THREE.Vector3()
  for (const m of meshes) {
    const geo = m.geometry, pos = geo.getAttribute('position'), n = pos.count
    const P = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(fit); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    const nor = geo.getAttribute('normal')
    if (nor) { const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(nor, i).transformDirection(m.matrixWorld); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z } geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)) }
    // 몸의 앞뒤 중심은 다리 위치로 잡는다 (가방·긴 머리 때문에 전체 중심은 뒤로 밀릴 수 있다)
    let zs = 0, zc = 0
    for (let i = 0; i < n; i++) if (P[i * 3 + 1] < 0.28 * H) { zs += P[i * 3 + 2]; zc++ }
    const z0 = zc ? zs / zc : 0
    const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4)
    const ax = RIG.handX - RIG.shX, ay = RIG.handY - RIG.shY, al = ax * ax + ay * ay
    for (let i = 0; i < n; i++) {
      const x = P[i * 3] / H, y = P[i * 3 + 1] / H, z = (P[i * 3 + 2] - z0) / H
      // 팔: 어깨에서 손으로 이은 선 가까이에 있는 꼭짓점
      let wa = 0
      const px = Math.abs(x) - RIG.shX, py = y - RIG.shY
      const t = (px * ax + py * ay) / al
      if (t > 0 && t < 1.35 && Math.abs(z) < 0.085) {
        const tc = Math.min(t, 1.25), d = Math.hypot(px - ax * tc, py - ay * tc)
        wa = sstep(0.02, 0.3, t) * (1 - sstep(RIG.armR * 0.8, RIG.armR, d))
      }
      // 다리: 엉덩이 아래. 가운데(치마·가랑이)는 양쪽 다리를 섞어 부드럽게
      const wl = (1 - sstep(RIG.hip - 0.035, RIG.hip + 0.045, y)) * (1 - wa)
      const sa = sstep(-0.022, 0.022, x)
      SI.set([0, 1, 2, x >= 0 ? 3 : 4], i * 4)
      SW.set([1 - wl - wa, wl * sa, wl * (1 - sa), wa], i * 4)
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4))
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4))
    geo.computeBoundingBox(); geo.computeBoundingSphere()
    const sm = new THREE.SkinnedMesh(geo, m.material)
    sm.castShadow = true
    sm.frustumCulled = false
    sm.bind(skel, new THREE.Matrix4())
    root.add(sm)
  }
  return root
}

const IDLE_DONOR = 'models/boy4.glb'
function loadModel(url: string, rig: boolean): Promise<Tpl> {
  let pr = tplCache.get(url)
  if (!pr) {
    const ld = new GLTFLoader()
    ld.setMeshoptDecoder(MeshoptDecoder)
    pr = ld.loadAsync(import.meta.env.BASE_URL + url).then((gltf: GLTF) => {
      gltf.scene.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh) { me.castShadow = true; clay(me.material as THREE.MeshStandardMaterial) } })
      let hasSkin = false
      gltf.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) hasSkin = true })
      if (rig && !hasSkin) return { root: rigModel(gltf.scene), rigged: true, clips: {} }
      // 동작이 든 모델: 걷기 동작을 고르고, 제자리에서 걷도록 몸통의 앞뒤·좌우 이동은 뺀다
      const clips: Record<string, THREE.AnimationClip> = {}
      for (const [key, re] of [['run', /run/i], ['walk', /walk/i], ['wave', /wave/i], ['dance', /dance/i], ['jump', /jump/i], ['idle', /idle|stand|breath/i]] as [string, RegExp][]) {
        const c = gltf.animations.find((x) => re.test(x.name))
        if (c) clips[key] = c
      }
      if (!clips.walk && gltf.animations[0]) clips.walk = gltf.animations[0]
      for (const key of ['walk', 'run']) for (const tr of clips[key]?.tracks ?? []) if (/Hips\.position$/.test(tr.name)) { const v = tr.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2] } }
      // 서 있기 동작이 없는 모델(선생님 등)은 뼈 이름이 같은 학생 모델의 서 있기 동작을 빌려 쓴다 (회전만). 원피스 선생님은 뼈대 기본 자세가 달라 팔이 올라가므로 뺀다
      if (!clips.idle && clips.walk && url !== IDLE_DONOR && !/npc_dress/.test(url)) return loadModel(IDLE_DONOR, false).then((d) => {
        if (d.clips.idle) clips.idle = new THREE.AnimationClip('Idle_borrowed', d.clips.idle.duration, d.clips.idle.tracks.filter((t) => /\.quaternion$/.test(t.name)).map((t) => t.clone()))
        return { root: gltf.scene, rigged: false, clips }
      }, () => ({ root: gltf.scene, rigged: false, clips }))
      return { root: gltf.scene, rigged: false, clips }
    })
    tplCache.set(url, pr)
  }
  return pr
}

/** model: 학생 캐릭터가 아닌 사람(선생님 등)의 모델 이름. 주면 그 모델을 쓴다 */
export function figure(char: CharId, model?: string) {
  const g = figurePrim(char)
  const prim = [...g.children]   // 모델이 오면 도형 모형만 치운다 (이름표 등 나중에 붙인 것은 남긴다)
  const url = model ? `models/${model}.glb` : MODELS[char]
  if (url) {
    loadModel(url, char !== 'robot').then((tpl) => {
      const m = cloneSkinned(tpl.root)
      if (!tpl.rigged) {
        const box = new THREE.Box3().setFromObject(m)
        const k = FIG_H / (box.max.y - box.min.y)
        m.scale.setScalar(k)
        m.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k)
      }
      const holder = new THREE.Group()
      holder.add(m)
      g.remove(...prim)
      g.add(holder)
      g.userData.limbs = undefined
      g.userData.model = holder
      if (tpl.rigged) {
        const b = (n: string) => m.getObjectByName(n) as THREE.Bone
        g.userData.bones = { legs: [b('legA'), b('legB')], arms: [b('armA'), b('armB')] }
      } else if (tpl.clips.walk) {
        const mixer = new THREE.AnimationMixer(m)
        const acts: Record<string, THREE.AnimationAction> = {}
        for (const key in tpl.clips) { const a = mixer.clipAction(tpl.clips[key]); a.setEffectiveWeight(0); a.play(); acts[key] = a }
        g.userData.mixer = mixer
        g.userData.acts = acts
      }
    }).catch(() => { /* 파일을 못 읽으면 도형 모형 유지 */ })
  }
  return g
}

function figurePrim(char: CharId) {
  const g = new THREE.Group()
  const C = { skin: '#ffdfc8', navy: '#2c3768', cream: '#efe6d4', mint: '#8fcaa6', shoe: '#4b4747', white: '#fbfaf6', hair: ['girl2', 'girl4', 'girl5', 'girl6', 'boy3', 'boy4'].includes(char) ? '#5b4236' : '#3a3332', dark: '#262a38' }
  const M: Record<string, THREE.MeshStandardMaterial> = {}
  const mat = (k: keyof typeof C) => (M[k] ??= std(C[k], k === 'skin' ? { roughness: 0.9, emissive: '#ffb89a', emissiveIntensity: 0.22 } : { roughness: 0.95 }))
  const sph = (r: number, k: keyof typeof C, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, shadow = false) => { const m = mesh(new THREE.SphereGeometry(r, 22, 16), mat(k), x, y, z, shadow); m.scale.set(sx, sy, sz); P.add(m); return m }
  const cyl = (rt: number, rb: number, h: number, k: keyof typeof C, x: number, y: number, z: number, shadow = false) => { const m = mesh(new THREE.CylinderGeometry(rt, rb, h, 16), mat(k), x, y, z, shadow); P.add(m); return m }
  const box = (w: number, h: number, d: number, k: keyof typeof C, x: number, y: number, z: number) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat(k), x, y, z, false); P.add(m); return m }
  // 팔다리는 관절(엉덩이·어깨)을 중심으로 도는 묶음으로 만들어 걸을 때 흔든다
  let P: THREE.Object3D = g
  const limbs: { legs: THREE.Group[]; arms: THREE.Group[] } = { legs: [], arms: [] }
  const joint = (x: number, y: number, kind: 'legs' | 'arms' | null, build: () => void) => { const j = new THREE.Group(); j.position.set(x, y, 0); g.add(j); P = j; build(); P = g; if (kind) limbs[kind].push(j); return j }
  g.userData.limbs = limbs

  if (char === 'robot') {
    for (const x of [-0.45, 0.45]) joint(x, 0.9, 'legs', () => { sph(0.42, 'cream', 0, -0.6, 0.05, 1, 0.75, 1.15) })
    sph(0.95, 'cream', 0, 1.45, 0, 1, 1.05, 0.9, true)
    box(0.7, 0.45, 0.1, 'mint', 0, 1.4, 0.84)
    for (const sx of [-1, 1]) joint(sx * 0.95, 2.0, sx < 0 ? 'arms' : null, () => { const a = sph(0.3, 'cream', sx * 0.15, -0.35, 0, 0.8, 1.6, 0.8); a.rotation.z = sx * 0.35 }).rotation.z = sx > 0 ? 2.2 : 0
    sph(1, 'cream', 0, 3.25, 0, 1.4, 1.08, 1.15, true)
    sph(0.82, 'dark', 0, 3.22, 0.78, 1.25, 0.78, 0.62)
    for (const x of [-0.38, 0.38]) { const e = mesh(new THREE.TorusGeometry(0.17, 0.05, 8, 16, Math.PI), mat('mint'), x, 3.2, 1.3, false); g.add(e) }
    for (const sx of [-1, 1]) { const ear = cyl(0.42, 0.42, 0.3, 'mint', sx * 1.42, 3.25, 0); ear.rotation.z = Math.PI / 2 }
    cyl(0.07, 0.07, 0.6, 'mint', 0, 4.55, 0)
    sph(0.28, 'mint', 0, 4.95, 0)
    return g
  }

  const girl = ['girl', 'girl2', 'girl3', 'girl5', 'girl6'].includes(char)   // 치마
  const vest = ['boy', 'boy3', 'girl3', 'girl5', 'girl7'].includes(char)   // 조끼(흰 소매) / 재킷(남색 소매)
  const extra = (k: string, color: string) => (M[k] ??= std(color, { roughness: 0.95 }))
  // 다리와 신발 (가늘고 길게)
  for (const x of [-0.2, 0.2]) joint(x, 1.55, 'legs', () => {
    sph(0.23, 'shoe', 0, -1.42, 0.08, 1, 0.55, 1.45)
    if (girl) { cyl(0.125, 0.12, 0.6, 'skin', 0, -0.42, 0); cyl(0.14, 0.14, 0.55, 'white', 0, -0.98, 0) }
    else cyl(0.2, 0.18, 1.32, 'navy', 0, -0.68, 0)
  })
  if (girl) cyl(0.42, 0.78, 0.72, 'navy', 0, 1.72, 0, true)
  // 몸통 (머리보다 훨씬 작게)
  cyl(0.36, 0.46, 1.2, 'navy', 0, 2.25, 0, true)
  sph(0.4, 'navy', 0, 2.76, 0, 1.3, 0.42, 1)                      // 둥근 어깨
  cyl(0.15, 0.15, 0.2, 'skin', 0, 2.94, 0)
  const shirt = box(0.3, 0.42, 0.06, 'white', 0, 2.62, 0.37); shirt.rotation.x = -0.08
  if (['girl2', 'girl3', 'girl5', 'girl6'].includes(char)) { for (const sx of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(0.15, 0.26, 10), mat('navy'), sx * 0.14, 2.62, 0.43, false); w.rotation.z = sx * Math.PI / 2; g.add(w) } sph(0.07, 'navy', 0, 2.62, 0.44) }
  else box(0.11, 0.42, 0.05, 'navy', 0, 2.56, 0.42)
  if (!vest) { for (const y of [2.0, 2.2]) sph(0.05, 'cream', 0.1, y, 0.47); const hem = mesh(new THREE.TorusGeometry(0.465, 0.035, 8, 24), mat('cream'), 0, 1.68, 0, false); hem.rotation.x = Math.PI / 2; g.add(hem) }
  else { const hem = mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 24), mat('cream'), 0, 1.72, 0, false); hem.rotation.x = Math.PI / 2; g.add(hem) }
  // 팔과 손
  const arm = (sx: number, rot: number) => {
    const j = joint(sx * 0.5, 2.74, 'arms', () => {
      P.add(mesh(new THREE.CapsuleGeometry(0.14, 0.68, 4, 10), mat(vest ? 'cream' : 'navy'), 0, -0.48, 0, false))
      sph(0.16, 'skin', 0, -0.98, 0)
    })
    j.rotation.z = sx * rot
    return j
  }
  // 머리 (크고 동그랗게)
  const HY = 3.85
  sph(1, 'skin', 0, HY, 0, 1, 0.95, 0.95, true)
  for (const sx of [-1, 1]) sph(0.17, 'skin', sx * 0.97, HY - 0.1, 0)
  for (const x of [-0.34, 0.34]) { sph(0.115, 'dark', x, HY - 0.02, 0.88, 1, 1.3, 0.5); sph(0.04, 'white', x - 0.03, HY + 0.05, 0.95) }
  for (const sx of [-1, 1]) { const c = sph(0.17, 'skin', sx * 0.58, HY - 0.3, 0.74, 1, 0.6, 0.3); c.material = (M.blush ??= std('#ffb3ac', { roughness: 1, transparent: true, opacity: 0.6 })) }
  const mouth = mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 16, Math.PI), extra('mouth', '#c9504c'), 0, HY - 0.3, 0.9, false); mouth.rotation.z = Math.PI; g.add(mouth)
  // 머리카락: 윗머리를 덮는 반구 + 모양별 덩어리
  const cap = mesh(new THREE.SphereGeometry(1.06, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat('hair'), 0, HY + 0.02, -0.1, false)
  cap.scale.set(1, 0.97, 0.97); cap.rotation.x = -0.32; g.add(cap)
  const bangs = (list: number[][]) => { for (const [x, y, z, r] of list) sph(r, 'hair', x, HY + y - 0.03, z, 1.35, 0.62, 0.7) }
  const b3 = [[-0.5, 0.66, 0.5, 0.38], [0, 0.72, 0.58, 0.4], [0.5, 0.66, 0.5, 0.38]]
  if (char === 'boy2') {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; sph(0.36, 'hair', Math.cos(a) * 0.72, HY + 0.7 + (i % 2) * 0.12, Math.sin(a) * 0.66 - 0.05) }
    sph(0.5, 'hair', 0, HY + 1.0, 0); sph(0.34, 'hair', -0.35, HY + 0.95, 0.35); sph(0.34, 'hair', 0.35, HY + 0.95, 0.3)
    for (const x of [-0.34, 0.34]) g.add(mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 22), mat('dark'), x, HY - 0.02, 0.94, false))
    box(0.2, 0.04, 0.04, 'dark', 0, HY, 0.98)
    box(0.78, 0.95, 0.4, 'mint', 0, 2.2, -0.6)                     // 가방
    for (const x of [-0.27, 0.27]) box(0.09, 0.95, 0.05, 'mint', x, 2.35, 0.44)
  } else if (char === 'boy' || char === 'boy3' || char === 'girl4') {
    bangs([[-0.5, 0.68, 0.5, 0.42], [0.05, 0.76, 0.58, 0.46], [0.55, 0.66, 0.46, 0.4]])
    if (char === 'girl4') { const c = box(0.34, 0.08, 0.08, 'mint', 0.7, HY + 0.6, 0.6); c.rotation.z = -0.5 }   // 머리핀
  } else if (char === 'boy4') {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; sph(0.26, 'hair', Math.cos(a) * 0.6, HY + 0.85, Math.sin(a) * 0.55, 1, 1.3, 1) }   // 삐죽 머리
    sph(0.3, 'hair', 0, HY + 1.0, 0, 1, 1.3, 1)
  } else if (char === 'girl' || char === 'girl7') {
    sph(1.05, 'hair', 0, HY - 0.75, -0.45, 1.0, 1.5, 0.55)
    for (const sx of [-1, 1]) sph(0.34, 'hair', sx * 0.9, HY - 0.55, -0.05, 0.75, 2.2, 0.9)
    bangs([[-0.45, 0.7, 0.5, 0.44], [0.4, 0.72, 0.52, 0.42]])
  } else if (char === 'girl2') {
    sph(1.1, 'hair', 0, HY - 0.25, -0.3, 1.02, 1.0, 0.8)
    for (const sx of [-1, 1]) sph(0.4, 'hair', sx * 0.92, HY - 0.35, 0.1, 0.7, 1.5, 0.95)
    bangs(b3)
    for (const y of [0.62, 0.76]) { const c = box(0.36, 0.08, 0.08, 'mint', -0.7, HY + y, 0.6); c.rotation.z = 0.35 }   // 머리핀
  } else if (char === 'girl5') {
    bangs(b3)
    for (const sx of [-1, 1]) { for (let k = 0; k < 4; k++) sph(0.2, 'hair', sx * 1.0, HY - 0.55 - k * 0.3, 0.05); sph(0.1, 'mint', sx * 1.0, HY - 1.5, 0.05) }   // 양 갈래 땋은 머리
  } else if (char === 'girl6') {
    bangs([[-0.45, 0.7, 0.5, 0.44], [0.4, 0.72, 0.52, 0.42]])
    sph(0.4, 'hair', 0.75, HY + 0.75, -0.5); sph(0.3, 'hair', 0.95, HY + 0.1, -0.6, 0.8, 2.2, 0.8)   // 포니테일
  } else {
    sph(0.5, 'hair', 0, HY + 1.2, -0.2)                             // 똥머리
    bangs(b3)
    for (const sx of [-1, 1]) sph(0.08, 'hair', sx * 0.93, HY - 0.2, 0.3, 0.8, 2.2, 0.8)
  }
  arm(-1, 0.16); arm(1, 0.16)
  return g
}

/** 걷는 동작: 다리와 팔을 앞뒤로 번갈아 흔든다. phase는 걸음 진행도(라디안), on은 걷는 중인지 */
export type Emote = 'wave' | 'dance' | 'jump'
/** 인사(손 흔들기)·춤·점프 동작을 한 번 재생한다. 걷기 시작하면 멈춘다 */
export function emote(g: THREE.Object3D, name: Emote) { g.userData.emote = { name, t: 0 }; g.userData.emoteNew = true }

export function walk(g: THREE.Object3D, phase: number, on: boolean, run = false) {
  const U = g.userData
  const now = performance.now(), dt = Math.min(0.05, (now - (U.lastT ?? now)) / 1000)
  U.lastT = now
  const k = (U.walkK = THREE.MathUtils.lerp(U.walkK ?? 0, on ? 1 : 0, 0.25))
  let em = U.emote as { name: Emote; t: number } | undefined
  if (on && em) em = U.emote = undefined
  if (em) em.t += dt
  const fresh = !!U.emoteNew
  U.emoteNew = false
  const holder = U.model as THREE.Group | undefined
  const A = U.acts as Record<string, THREE.AnimationAction> | undefined
  if (holder && A) {
    // 동작이 들어 있는 모델: 걷기·달리기·인사·춤·점프를 부드럽게 바꿔 가며 재생. 아무것도 안 하면 서 있기(Idle) 동작, 없으면 기본 자세
    let cur = on ? (run && A.run ? 'run' : 'walk') : A.idle ? 'idle' : ''
    if (!on && em && A[em.name]) {
      if (fresh) A[em.name].reset()
      if (em.t > Math.min(A[em.name].getClip().duration, 6)) U.emote = undefined
      else cur = em.name
    }
    for (const n in A) { const w = THREE.MathUtils.lerp(A[n].getEffectiveWeight(), n === cur ? 1 : 0, 0.2); A[n].setEffectiveWeight(w < 0.01 ? 0 : w) }
    ;(U.mixer as THREE.AnimationMixer).update(dt)
    return
  }
  // 동작 파일이 없는 캐릭터: 계산으로 만든 간단한 동작
  const a = Math.sin(phase) * (run ? 0.85 : 0.55) * k
  let hop = Math.abs(Math.cos(phase)) * (run ? 0.16 : 0.07) * k, tilt = 0, liftA = 0, liftB = 0
  if (em) {
    const t = em.t, dur = em.name === 'wave' ? 2.4 : em.name === 'jump' ? 2.1 : 4
    if (t > dur) U.emote = undefined
    else {
      const e = Math.min(1, t * 5) * Math.min(1, (dur - t) * 5)
      if (em.name === 'wave') { liftA = (1.7 + Math.sin(t * 9) * 0.3) * e; tilt = Math.sin(t * 9) * 0.03 * e }
      else if (em.name === 'jump') { hop = Math.abs(Math.sin(t * 6)) * 1.1 * e; liftA = liftB = 1.1 * e }
      else { tilt = Math.sin(t * 7) * 0.16 * e; hop = Math.abs(Math.sin(t * 7)) * 0.3 * e; liftA = (1.1 + Math.sin(t * 7) * 0.6) * e; liftB = (1.1 - Math.sin(t * 7) * 0.6) * e }
    }
  }
  if (holder) {
    const B = U.bones as { legs: THREE.Bone[]; arms: THREE.Bone[] } | undefined
    if (B) {
      B.legs.forEach((j, i) => { j.rotation.x = i ? -a : a })
      B.arms[0].rotation.set(-a * 0.75, 0, liftA)
      B.arms[1].rotation.set(a * 0.75, 0, -liftB)
      holder.position.y = hop
      holder.rotation.z = tilt
    } else {
      // 팔다리가 짧은 로봇: 둥실둥실 떠서 이동, 인사는 몸을 흔들기
      holder.position.y = 0.12 * k + Math.abs(Math.sin(phase)) * 0.14 * k + (em ? hop : 0)
      holder.rotation.z = Math.sin(phase) * 0.08 * k + tilt + (em?.name === 'wave' ? Math.sin(em.t * 9) * 0.18 : 0)
    }
    return
  }
  const L = U.limbs as { legs: THREE.Group[]; arms: THREE.Group[] } | undefined
  if (!L) return
  L.legs.forEach((j, i) => { j.rotation.x = i ? -a : a })
  L.arms.forEach((j, i) => { j.rotation.x = (i ? a : -a) * 0.8 })
}

export default function City3D(props: City3DProps) {
  const host = useRef<HTMLDivElement>(null)
  const live = useRef(props)
  live.current = props
  const dynRef = useRef<{ group: THREE.Group; spin: THREE.Object3D[]; bob: THREE.Object3D[]; fade: THREE.Group[] } | null>(null)

  // 한 번만: 장면, 조명, 바닥, 내 캐릭터, 그리기 반복
  useEffect(() => {
    const el = host.current!
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch { live.current.onFail(); return }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.cursor = 'grab'
    renderer.domElement.style.touchAction = 'pan-y'

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#bfe3ff')
    scene.fog = new THREE.Fog('#bfe3ff', 70, 190)
    const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 400)
    scene.add(new THREE.HemisphereLight('#ffffff', '#a9dfc0', 1.25))
    const sun = new THREE.DirectionalLight('#fff4dc', 1.7)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const sc = sun.shadow.camera
    sc.left = -50; sc.right = 50; sc.top = 50; sc.bottom = -50; sc.near = 1; sc.far = 160
    scene.add(sun, sun.target)

    // 바닥과 길 (Campus.tsx의 2D 지도와 같은 위치)
    const W = WORLD.w * S, D = WORLD.h * S
    const ground = mesh(new THREE.PlaneGeometry(W + 160, D + 130), std('#b4e3bd'), W / 2, 0, D / 2 - 10, false)
    ground.rotation.x = -Math.PI / 2
    ground.userData = { kind: 'ground' }
    scene.add(ground)
    const flat = (x: number, y: number, w: number, h: number, color: string, lift = 0.03) => {
      const m = mesh(new THREE.PlaneGeometry(w * S, h * S), std(color), (x + w / 2) * S, lift, (y + h / 2) * S, false)
      m.rotation.x = -Math.PI / 2
      m.userData = { kind: 'ground' }
      scene.add(m)
    }
    const oval = (cx: number, cy: number, rx: number, ry: number, color: string, lift: number) => {
      const m = mesh(new THREE.CircleGeometry(1, 40), std(color), cx * S, lift, cy * S, false)
      m.rotation.x = -Math.PI / 2
      m.scale.set(rx * S, ry * S, 1)
      m.userData = { kind: 'ground' }
      scene.add(m)
    }
    const ROAD = '#f3e9cf'
    flat(30, 208, 1140, 96, ROAD); flat(30, 498, 1140, 80, ROAD); flat(352, 208, 96, 370, ROAD, 0.035); flat(752, 208, 96, 370, ROAD, 0.035)
    oval(600, 640, 170, 100, ROAD, 0.04)
    oval(195, 670, 135, 60, '#f2a98a', 0.04); oval(195, 670, 85, 30, '#8ed6a0', 0.05)

    // 나무
    const trunk = std('#a9785a'), leaf = std('#4fb986'), leaf2 = std('#6fd3a0')
    const tree = (x: number, z: number, k = 1) => {
      scene.add(mesh(new THREE.CylinderGeometry(0.3 * k, 0.4 * k, 2 * k, 8), trunk, x, k, z))
      scene.add(mesh(new THREE.SphereGeometry(1.9 * k, 12, 10), leaf, x, 3.3 * k, z))
      scene.add(mesh(new THREE.SphereGeometry(1.2 * k, 10, 8), leaf2, x + 0.5 * k, 4.6 * k, z + 0.3 * k))
    }
    for (const [x, y] of [[40, 24], [380, 60], [420, 140], [780, 70], [820, 150], [1160, 30], [44, 300], [1160, 300], [380, 380], [820, 400], [420, 450], [1150, 560], [360, 700], [820, 700], [36, 580], ...GAME_TREES]) tree(x * S, y * S)

    // 게임 거리: 길, OX 달리기 운동장, 입구 간판
    for (const [x, y, w, h] of GAME_ROADS) flat(x, y, w, h, ROAD, 0.036)
    flat(OX_FIELD.x, OX_FIELD.y, OX_FIELD.w, OX_FIELD.h, '#fffaf0', 0.045)
    flat(OX_O.x, OX_O.y, OX_O.w, OX_O.h, '#8fe3c4', 0.06); flat(OX_X.x, OX_X.y, OX_X.w, OX_X.h, '#ff9aa8', 0.06)
    const oMark = mesh(new THREE.TorusGeometry(4.6, 0.9, 10, 40), std('#1fa883'), (OX_O.x + OX_O.w / 2) * S, 0.3, (OX_O.y + OX_O.h / 2) * S, false)
    oMark.rotation.x = -Math.PI / 2
    scene.add(oMark)
    for (const r of [Math.PI / 4, -Math.PI / 4]) { const bar = mesh(new THREE.BoxGeometry(12.5, 0.5, 1.8), std('#e11d48'), (OX_X.x + OX_X.w / 2) * S, 0.3, (OX_X.y + OX_X.h / 2) * S, false); bar.rotation.y = r; scene.add(bar) }
    // 입구 문: 기둥 두 개 위에 간판을 얹은 아치. 글자는 간판 앞뒤 면에 붙여서 어느 쪽에서 봐도 떠 보이지 않게 한다. 시야를 가릴 때는 숨긴다
    const gateG = new THREE.Group()
    scene.add(gateG)
    for (const x of [515, 685]) {
      gateG.add(mesh(new THREE.CylinderGeometry(0.6, 0.7, 11, 14), std('#7c6ae0'), x * S, 5.5, 80))
      gateG.add(mesh(new THREE.SphereGeometry(0.95, 14, 10), std('#ffd84d'), x * S, 13.6, 80))
    }
    gateG.add(mesh(new THREE.BoxGeometry(19.4, 3.6, 0.9), std('#7c6ae0'), 60, 11.6, 80))
    const gate = label('🎮 게임 거리', { bg: 'rgba(0,0,0,0)', fg: '#ffffff', h: 2.6 })
    const gateMat = new THREE.MeshBasicMaterial({ map: gate.material.map, transparent: true })
    for (const dir of [1, -1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(gate.scale.x, gate.scale.y), gateMat)
      face.position.set(60, 11.6, 80 + dir * 0.47)
      if (dir < 0) face.rotation.y = Math.PI
      gateG.add(face)
    }

    // 도시 풍경: 걸어 다니는 구역 바깥의 건물들 (들어갈 수는 없다)
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const TOWER = ['#ffd6a5', '#cdb4f6', '#a8d8ff', '#ffc2d1', '#b8f0d0', '#ffe9a8', '#d0d8f0']
    const towers: { g: THREE.Group; x: number; z: number; w: number; d: number; h: number }[] = []
    const tower = (x: number, z: number, w: number, d: number, h: number) => {
      const tg = new THREE.Group()
      scene.add(tg)
      towers.push({ g: tg, x, z, w, d, h })
      tg.add(mesh(new THREE.BoxGeometry(w, h, d), std(TOWER[Math.floor(rnd() * TOWER.length)]), x, h / 2, z))
      tg.add(mesh(new THREE.BoxGeometry(w * 0.7, 0.8, d * 0.7), std('#8f98c2'), x, h + 0.4, z, false))
      const win = std('#fff7d6', { emissive: '#ffe9a8', emissiveIntensity: 0.35, roughness: 0.4 })
      for (let fy = 2.2; fy < h - 1; fy += 2.6) tg.add(mesh(new THREE.BoxGeometry(w * 0.76, 0.9, d + 0.3), win, x, fy, z, false))
    }
    for (let x = -24; x < W + 26; x += 9 + rnd() * 3) tower(x, -9 - rnd() * 4, 6 + rnd() * 3, 6, 9 + rnd() * 16)
    for (let x = -30; x < W + 34; x += 11 + rnd() * 4) tower(x, -24 - rnd() * 6, 8 + rnd() * 3, 7, 16 + rnd() * 22)
    for (let z = 0; z < D + 6; z += 11 + rnd() * 3) { tower(-10 - rnd() * 3, z, 6, 7 + rnd() * 2, 7 + rnd() * 12); tower(W + 10 + rnd() * 3, z, 6, 7 + rnd() * 2, 7 + rnd() * 12) }
    for (let z = -4; z < D + 10; z += 13 + rnd() * 4) { tower(-24 - rnd() * 4, z, 8, 9, 14 + rnd() * 18); tower(W + 24 + rnd() * 4, z, 8, 9, 14 + rnd() * 18) }
    for (let x = -24; x < W + 26; x += 10 + rnd() * 3) tower(x, D + 14 + rnd() * 4, 6 + rnd() * 3, 6, 9 + rnd() * 16)
    for (let x = -30; x < W + 34; x += 12 + rnd() * 4) tower(x, D + 28 + rnd() * 6, 8 + rnd() * 3, 7, 16 + rnd() * 22)
    for (let x = -6; x < W + 8; x += 7) { scene.add(mesh(new THREE.BoxGeometry(6, 1, 1), std('#5fbf8f'), x + 3, 0.5, D + 3)); if (Math.round(x) % 2) tree(x + 3, D + 7, 0.9) }
    // 바깥 도로
    flat(-80, -62, 1360, 44, '#c9cede', 0.02); flat(-60, -40, 44, 840, '#c9cede', 0.02); flat(1216, -40, 44, 840, '#c9cede', 0.02)

    // ── 살아 있는 도시: 걸어 다니는 사람들, 버스와 자동차, 새, 구름, 분수 물줄기 ──
    const walkers = ([
      [[80, 236], [1120, 236]], [[1120, 276], [80, 276]], [[400, 230], [400, 560]], [[800, 560], [800, 230]],
      [[80, 556], [1120, 556]], [[90, 830], [1110, 830]], [[1110, 860], [90, 860]], [[300, 820], [300, 1270]], [[900, 1270], [900, 820]], [[100, 1245], [1100, 1245]],
    ] as [number, number][][]).map((path, i) => {
      // 행인 10명 중 2명은 어른(선생님)
      const g = figure(others(live.current.char)[i % 10], ({ 2: 'npc_dress', 8: 'npc_suit' } as Record<number, string>)[i])
      g.scale.setScalar(0.85)
      scene.add(g)
      const [a, b] = path
      return { g, ax: a[0] * S, az: a[1] * S, bx: b[0] * S, bz: b[1] * S, len: Math.hypot(b[0] - a[0], b[1] - a[1]) * S, off: i * 7.3, speed: 4.5 + (i % 3) * 1.2 }
    })
    const vehicle = (color: string, long: number, tall: number) => {
      const g = new THREE.Group()
      g.add(mesh(new THREE.BoxGeometry(long, tall, 3), std(color), 0, tall / 2 + 0.6, 0))
      g.add(mesh(new THREE.BoxGeometry(long * 0.86, tall * 0.42, 3.1), std('#cfefff', { roughness: 0.2, emissive: '#9bd8f5', emissiveIntensity: 0.3 }), 0, tall * 0.68 + 0.6, 0, false))
      for (const x of [-long * 0.3, long * 0.3]) for (const z of [-1.5, 1.5]) { const w = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 12), std('#2b2f45'), x, 0.7, z, false); w.rotation.x = Math.PI / 2; g.add(w) }
      scene.add(g)
      return g
    }
    const bus = vehicle('#ffc93c', 9, 3.4), car = vehicle('#ff7e6b', 5, 2), car2 = vehicle('#7c9cff', 5, 2)
    const birds = [0, 1, 2, 3].map((i) => {
      const g = new THREE.Group()
      const wing = std('#ffffff')
      const l = mesh(new THREE.BoxGeometry(1.4, 0.08, 0.5), wing, -0.7, 0, 0, false), r = mesh(new THREE.BoxGeometry(1.4, 0.08, 0.5), wing, 0.7, 0, 0, false)
      g.add(l, r)
      scene.add(g)
      return { g, l, r, rad: 18 + i * 9, h: 20 + i * 3, sp: 0.35 + i * 0.07, ph: i * 1.7, cx: 40 + i * 14, cz: 40 + i * 18 }
    })
    const clouds = [0, 1, 2, 3, 4, 5].map((i) => {
      const g = new THREE.Group()
      const white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, fog: false })
      for (const [x, y, z, r] of [[0, 0, 0, 5], [5, -0.5, 1, 3.8], [-5, -0.6, -1, 3.6], [1.5, 2, 0, 3.4]]) g.add(mesh(new THREE.SphereGeometry(r, 10, 8), white, x, y, z, false))
      g.position.set(-60 + i * 48, 44 + (i % 3) * 5, -40 + ((i * 53) % 190))
      scene.add(g)
      return g
    })
    const jets = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const m = mesh(new THREE.SphereGeometry(0.28, 8, 6), std('#e8fbff', { emissive: '#c9f1fb', emissiveIntensity: 0.6 }), 60, 3, 64, false); scene.add(m); return { m, a: (i / 8) * Math.PI * 2, ph: i / 8 } })

    // 길 안내: 내 캐릭터 앞의 화살표와 목적지의 빛기둥
    const arrow = new THREE.Group()
    const aMat = new THREE.MeshBasicMaterial({ color: '#ffb300' })
    const head = mesh(new THREE.ConeGeometry(1, 1.8, 3), aMat, 0, 0, 1.6, false); head.rotation.x = Math.PI / 2
    arrow.add(head, mesh(new THREE.BoxGeometry(0.7, 0.3, 1.8), aMat, 0, 0, 0, false))
    scene.add(arrow)
    const beacon = new THREE.Group()
    beacon.add(mesh(new THREE.CylinderGeometry(1.3, 1.3, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd66b', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }), 0, 13, 0, false))
    const pin = mesh(new THREE.ConeGeometry(1.2, 2.4, 4), new THREE.MeshBasicMaterial({ color: '#ffb300' }), 0, 10, 0, false); pin.rotation.x = Math.PI
    beacon.add(pin)
    scene.add(beacon)

    // 내 캐릭터
    const me = figure(live.current.char)
    const tag = label(live.current.name || '나', { bg: 'rgba(31,42,92,.9)', fg: '#ffffff', h: 1.5 })
    tag.position.set(0, 6, 0)
    me.add(tag)
    const ring = mesh(new THREE.RingGeometry(1.2, 1.5, 32), new THREE.MeshBasicMaterial({ color: '#3ecfae', transparent: true, opacity: 0.8 }), 0, 0.08, 0, false)
    ring.rotation.x = -Math.PI / 2
    me.add(ring)
    scene.add(me)

    const dyn = new THREE.Group()
    scene.add(dyn)
    dynRef.current = { group: dyn, spin: [], bob: [], fade: [] }

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // 누른 곳 찾기
    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2()
    const click = (e: MouseEvent) => {
      if (dragged) { dragged = false; return }
      const r = renderer.domElement.getBoundingClientRect()
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ptr, camera)
      for (const hit of ray.intersectObjects(scene.children, true)) {
        let o: THREE.Object3D | null = hit.object
        while (o && !o.userData.kind) o = o.parent
        if (!o) continue
        if (o.userData.kind === 'ground') live.current.onPick({ kind: 'ground', x: hit.point.x / S, y: hit.point.z / S })
        else live.current.onPick({ kind: o.userData.kind, id: o.userData.id })
        return
      }
    }
    // 끌어서 시점 돌리기 (끈 직후의 누르기는 걷기로 치지 않는다)
    const cv = renderer.domElement
    let drag: { x: number; y: number; moved: boolean } | null = null, dragged = false
    let pitch = 0 // 기본 시선에서 위아래로 더한 각도. 양수면 더 위에서 내려다본다
    let zoom = 1 // 카메라 거리 배율. 작을수록 가까이(확대)
    const setZoom = (z: number) => { zoom = Math.max(0.35, Math.min(1.9, z)) }
    const pts = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const pd = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; dragged = true; return }
      drag = { x: e.clientX, y: e.clientY, moved: false }; dragged = false
    }
    const pm = (e: PointerEvent) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pts.size >= 2) {
        // 두 손가락 벌리기·오므리기
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch > 0 && d > 0) setZoom(zoom * pinch / d)
        pinch = d
        return
      }
      if (!drag) return
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 8) return
      pitch += dy * 0.005
      drag.y = e.clientY
      drag.moved = true; dragged = true
      live.current.yawRef.current -= dx * 0.008
      drag.x = e.clientX
      cv.style.cursor = 'grabbing'
    }
    const pu = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; drag = null; cv.style.cursor = 'grab' }
    const wheel = (e: WheelEvent) => { e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * 0.0012)) }
    cv.addEventListener('wheel', wheel, { passive: false })
    cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu)
    const turn = new Set<string>()
    const typing = (e: KeyboardEvent) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
    const kd = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (!typing(e) && ['q', 'e', 'r', 'f', 'z', 'x'].includes(k)) turn.add(k) }
    const ku = (e: KeyboardEvent) => turn.delete(e.key.toLowerCase())
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
    renderer.domElement.addEventListener('click', click)

    let raf = 0, t0 = performance.now()
    const cam = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3()
    let px = live.current.posRef.current.x * S, pz = live.current.posRef.current.y * S, face = 0, first = true, step = 0
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - t0) / 1000); t0 = t
      const p = live.current.posRef.current
      const nx = p.x * S, nz = p.y * S, dx = nx - px, dz = nz - pz
      const moving = Math.hypot(dx, dz) > 0.002, running = moving && !!live.current.runRef?.current
      if (moving) {
        const target = Math.atan2(dx, dz)
        let diff = target - face
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        face += diff * Math.min(1, dt * 12)
        step += dt * (running ? 15 : 10)
      }
      px = nx; pz = nz
      me.position.set(px, 0, pz)
      const em = live.current.emoteRef?.current
      if (em && live.current.emoteRef) { emote(me, em); live.current.emoteRef.current = null }
      walk(me, step, moving, running)
      // NPC: 내가 가까이 오면 나를 보고 손을 흔들어 인사한다
      for (const o of dynRef.current?.group.children ?? []) {
        if (o.userData.kind !== 'npc') continue
        const d = Math.hypot(o.position.x - px, o.position.z - pz)
        if (d < 11) {
          let df = Math.atan2(px - o.position.x, pz - o.position.z) - o.rotation.y
          while (df > Math.PI) df -= Math.PI * 2
          while (df < -Math.PI) df += Math.PI * 2
          o.rotation.y += df * Math.min(1, dt * 5)
          if (!o.userData.greeted) { o.userData.greeted = true; emote(o, 'wave') }
        } else if (d > 16) o.userData.greeted = false
        walk(o, 0, false)
      }
      me.rotation.y = face
      const far = live.current.far
      // 시선 높이: 기본 각도에 위아래 조절을 더하고, 땅에 붙거나 머리 위를 넘지 않게 막는다
      pitch += ((turn.has('r') ? 1 : 0) - (turn.has('f') ? 1 : 0) - live.current.tiltRef.current) * dt * 1.2
      setZoom(zoom * Math.exp(((turn.has('x') ? 1 : 0) - (turn.has('z') ? 1 : 0) - (live.current.zoomRef?.current ?? 0)) * dt * 1.4))
      const base = far ? 0.66 : 0.46, R = (far ? 55 : 28) * zoom
      pitch = Math.max(0.1 - base, Math.min(1.45 - base, pitch))
      const back = R * Math.cos(base + pitch), high = 3.5 + R * Math.sin(base + pitch) - (far ? 0 : 0)
      live.current.yawRef.current += ((turn.has('q') ? 1 : 0) - (turn.has('e') ? 1 : 0) + live.current.spinRef.current) * dt * 2.2
      const yaw = live.current.yawRef.current, sy = Math.sin(yaw) * back, cy = Math.cos(yaw) * back
      want.set(px + sy, high, pz + cy)
      if (first) { cam.copy(want); first = false } else cam.lerp(want, Math.min(1, dt * 10))
      camera.position.copy(cam)
      look.set(cam.x - sy, 3.5, cam.z - cy)
      camera.lookAt(look)
      sun.position.set(px + 22, 46, pz + 18); sun.target.position.set(px, 0, pz)
      const d = dynRef.current!
      // 카메라와 내 캐릭터 사이를 가리는 건물은 비쳐 보이게(미션 건물) 하거나 숨긴다(풍경 건물)
      const between = (cx: number, cz: number, w: number, dd: number, h: number) => {
        for (let f = 0.12; f <= 1; f += 0.11) {
          const x = px + (cam.x - px) * f, z = pz + (cam.z - pz) * f, y = 3 + (cam.y - 3) * f
          if (y < h + 1 && Math.abs(x - cx) < w / 2 + 1.2 && Math.abs(z - cz) < dd / 2 + 1.2) return true
        }
        return false
      }
      const tmpV = _tmpV
      for (const tw of towers) tw.g.visible = !between(tw.x, tw.z, tw.w, tw.d, tw.h)
      gateG.visible = !between(60, 80, 21, 2, 14)   // 카메라와 캐릭터 사이에 입구 문이 끼면 숨긴다
      for (const g of d.fade) {
        const u = g.userData
        const hide = between(u.cx, u.cz, u.w, u.d, 10)
        // 간판이 카메라 코앞에 오면 화면을 다 가리므로 숨긴다
        if (!u.signs) { u.signs = []; g.traverse((o) => { if ((o as THREE.Sprite).isSprite) u.signs.push(o) }) }
        for (const sp of u.signs as THREE.Object3D[]) sp.visible = !hide && sp.getWorldPosition(tmpV).distanceTo(camera.position) > 17
        if (hide === u.faded) continue
        u.faded = hide
        g.traverse((o) => {
          const mt = (o as THREE.Mesh).material as THREE.Material | undefined
          if ((o as THREE.Sprite).isSprite) return
          if (!mt) return
          mt.transparent = hide; mt.opacity = hide ? 0.22 : 1; mt.depthWrite = !hide; mt.needsUpdate = true
        })
      }
      for (const o of d.spin) o.rotation.y += dt * 2.4
      for (const o of d.bob) o.position.y = o.userData.baseY + Math.sin(t / 260 + o.userData.phase) * 0.25
      // 살아 있는 도시 움직이기
      const ts = t / 1000
      for (const w of walkers) {
        const u = ((ts * w.speed + w.off) % (w.len * 2)) / w.len, f = u < 1 ? u : 2 - u
        w.g.position.set(w.ax + (w.bx - w.ax) * f, 0, w.az + (w.bz - w.az) * f)
        walk(w.g, ts * 7 + w.off, true)
        w.g.rotation.y = Math.atan2(w.bx - w.ax, w.bz - w.az) + (u < 1 ? 0 : Math.PI)
      }
      const span = W + 110
      bus.position.set(-50 + ((ts * 11) % span), 0, -5.2)
      car.position.set(W + 55 - ((ts * 16 + 40) % span), 0, -2.6)
      car2.position.set(W + 14, 0, -30 + ((ts * 14) % (D + 60))); car2.rotation.y = Math.PI / 2
      for (const b of birds) {
        const a = ts * b.sp + b.ph
        b.g.position.set(b.cx + Math.cos(a) * b.rad, b.h + Math.sin(ts * 2 + b.ph), b.cz + Math.sin(a) * b.rad)
        b.g.rotation.y = -a
        const flap = Math.sin(ts * 9 + b.ph) * 0.6
        b.l.rotation.z = flap; b.r.rotation.z = -flap
      }
      for (const c of clouds) { c.position.x += dt * 1.6; if (c.position.x > W + 110) c.position.x = -110 }
      for (const j of jets) { const k = (ts * 0.9 + j.ph) % 1; j.m.position.set(60 + Math.cos(j.a) * k * 2.9, 3.6 + 2.6 * k - 5.4 * k * k, 64 + Math.sin(j.a) * k * 2.9) }
      const goal = live.current.goal
      if (goal) {
        const gx = goal.x * S, gz = goal.y * S, dist = Math.hypot(gx - px, gz - pz), ang = Math.atan2(gx - px, gz - pz)
        beacon.visible = true
        beacon.position.set(gx, 0, gz)
        pin.position.y = 9 + Math.sin(ts * 3) * 0.8; pin.rotation.y = ts * 2
        arrow.visible = dist > 9
        arrow.position.set(px + Math.sin(ang) * (4 + Math.sin(ts * 5) * 0.4), 0.5, pz + Math.cos(ang) * (4 + Math.sin(ts * 5) * 0.4))
        arrow.rotation.y = ang
      } else { beacon.visible = false; arrow.visible = false }
      renderer.render(scene, camera)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('click', click)
      cv.removeEventListener('wheel', wheel); cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu)
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku)
      dispose(scene)
      renderer.dispose()
      renderer.domElement.remove()
      dynRef.current = null
    }
  }, [])

  // 상태에 따라 바뀌는 것: 미션 건물, 사람, 살펴볼 장소, 별 조각
  const sig = JSON.stringify([props.buildings.map((b) => [b.open, b.done]), props.npcs.map((n) => n.done), props.spots.map((p) => p.done), props.coins.map((c) => c.id)])
  useEffect(() => {
    const d = dynRef.current
    if (!d) return
    const p = live.current
    dispose(d.group)
    d.group.clear()
    d.spin = []; d.bob = []; d.fade = []
    for (const b of p.buildings) { const g = building(b); d.fade.push(g); d.group.add(g) }

    p.npcs.forEach((n, i) => {
      const g = figure(others(live.current.char)[(i + 2) % 10], n.model)
      g.position.set(n.x * S, 0, n.y * S)
      const name = label(`${n.face} ${n.name}`, { h: 1.5 })
      name.position.set(0, 6, 0)
      const mark = label(n.done ? '✓' : '!', { bg: n.done ? '#3ecfae' : '#ffffff', fg: n.done ? '#0f1533' : '#f43f5e', h: 1.5, size: 60 })
      mark.position.set(0, 7.7, 0)
      mark.userData = { baseY: 7.7, phase: i }
      if (!n.done) d.bob.push(mark)
      g.add(name, mark)
      Object.assign(g.userData, { kind: 'npc', id: n.id })
      d.group.add(g)
    })

    for (const s of p.spots) {
      const g = new THREE.Group()
      g.position.set(s.x * S, 0, s.y * S)
      let top = 3.9
      if (s.id === 'fountain') {
        g.add(mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.9, 32), std('#e6e9f6'), 0, 0.45, 0))
        g.add(mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.2, 32), std('#7ccdea', { roughness: 0.15, emissive: '#7ccdea', emissiveIntensity: 0.2 }), 0, 0.92, 0, false))
        g.add(mesh(new THREE.CylinderGeometry(0.5, 0.8, 2.6, 12), std('#e6e9f6'), 0, 1.7, 0))
        g.add(mesh(new THREE.SphereGeometry(0.9, 16, 12), std('#c9f1fb', { roughness: 0.1, emissive: '#c9f1fb', emissiveIntensity: 0.3 }), 0, 3.4, 0))
        top = 5.1
      } else if (s.id === 'pond') {
        const rim = mesh(new THREE.CylinderGeometry(1, 1, 0.3, 40), std('#e6d8b4'), 0, 0.15, 0, false); rim.scale.set(10.1, 1, 5.6)
        const water = mesh(new THREE.CylinderGeometry(1, 1, 0.32, 40), std('#7ccdea', { roughness: 0.15, emissive: '#7ccdea', emissiveIntensity: 0.15 }), 0, 0.17, 0, false); water.scale.set(9.5, 1, 5)
        g.add(rim, water)
        for (const [x, z] of [[-2.5, -1], [3.5, 1.6], [0.5, -2.4]]) g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 12), std('#6cc48c'), x, 0.38, z, false))
        top = 2.0
      } else if (s.id === 'board') {
        for (const x of [-1.7, 1.7]) g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.4, 8), std('#a9785a'), x, 1.7, 0))
        g.add(mesh(new THREE.BoxGeometry(4.2, 2.5, 0.3), std('#a9785a'), 0, 2.6, 0))
        g.add(mesh(new THREE.BoxGeometry(3.7, 2, 0.1), std('#ffffff'), 0, 2.6, 0.2, false))
        for (const [x, y, c] of [[-1, 3, '#3ecfae'], [0.6, 2.9, '#ffd66b'], [-0.3, 2.1, '#9b8af0']] as [number, number, string][]) g.add(mesh(new THREE.BoxGeometry(1, 0.6, 0.05), std(c), x, y, 0.27, false))
        top = 4.6
      } else if (s.id === 'ox') {
        g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 5, 8), std('#e6e9f6'), 0, 2.5, 0))
        g.add(mesh(new THREE.BoxGeometry(2.4, 1.5, 0.15), std('#ffd66b'), 1.3, 4.2, 0))
        g.add(mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 16), std('#e6e9f6'), 0, 0.25, 0))
        top = 5.9
      } else if (s.game) {
        const c = s.id === 'calc' ? '#5ec4e8' : s.id === 'arcade' ? '#9b8af0' : '#ff9f6e'
        g.add(mesh(new THREE.BoxGeometry(7, 3.6, 4), std('#fffaf0'), 0, 1.8, -2.6))
        g.add(mesh(new THREE.BoxGeometry(8, 0.7, 5.6), std(c), 0, 4, -2.2))
        g.add(mesh(new THREE.BoxGeometry(5.4, 1.2, 0.3), std(c), 0, 1.2, -0.5, false))
        g.add(mesh(new THREE.BoxGeometry(5, 1.6, 0.2), std('#1f2a5c', { emissive: '#3ecfae', emissiveIntensity: 0.25 }), 0, 2.7, -0.55, false))
        top = 5.2
      } else {
        g.add(mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), std('#e6e9f6'), 0, 0.8, 0))
        g.add(mesh(new THREE.CylinderGeometry(0.9, 0.4, 1.3, 16), std('#ffc93c', { metalness: 0.6, roughness: 0.3 }), 0, 2.5, 0))
        g.add(mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.3, 16), std('#ffc93c', { metalness: 0.6, roughness: 0.3 }), 0, 1.75, 0))
      }
      const tagS = label(`${s.done ? '✓' : s.game ? '🎮' : '🔍'} ${s.name}`, { bg: s.done ? 'rgba(255,255,255,.85)' : '#ffd66b', h: 1.4 })
      tagS.position.set(0, top, 0)
      g.add(tagS)
      g.userData = { kind: 'spot', id: s.id }
      d.group.add(g)
    }

    const gold = std('#ffc93c', { metalness: 0.5, roughness: 0.25, emissive: '#ffb300', emissiveIntensity: 0.45 })
    p.coins.forEach((c, i) => {
      const m = mesh(new THREE.OctahedronGeometry(0.75), gold.clone(), c.x * S, 1.7, c.y * S)
      m.userData = { baseY: 1.7, phase: i * 0.8 }
      d.spin.push(m); d.bob.push(m)
      d.group.add(m)
    })
    gold.dispose()
  }, [sig])

  return <div ref={host} className="absolute inset-0" aria-label="3D 도시. 누른 곳으로 캐릭터가 걸어갑니다" />
}
