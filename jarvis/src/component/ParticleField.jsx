import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// [HUD-POLISH]: Unified Full-Screen 3D Particle Dot Engine (Glass Orb removed)
// [JARVIS-V2-COCKPIT]: Syncs real-time voice audioLevel (0.0-1.0) & cockpit states (BOOTING, LISTENING, THINKING, SPEAKING, STANDBY)

const COUNT = 3500
const FORMATION_SCALE = 1.92

function normalizeParticleState(raw = 'idle') {
  const s = String(raw || 'idle').toLowerCase()
  if (s === 'standby') return 'idle'
  return s
}

// Deterministic pseudo-random helper for reproducible 3D formations
function seeded(i, salt = 1) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function generateShapePositions(shapeId) {
  const out = new Float32Array(COUNT * 3)

  for (let i = 0; i < COUNT; i++) {
    const i3 = i * 3
    const u = seeded(i, 1)
    const v = seeded(i, 2)
    const w = seeded(i, 3)
    const t = (i / COUNT) * Math.PI * 2
    let x
    let y
    let z

    switch (shapeId) {
      case 'humanoid': {
        if (i < COUNT * 0.42) {
          const phi = Math.acos(2 * u - 1)
          const theta = v * Math.PI * 2
          const r = 0.72 + w * 0.08
          x = r * 0.82 * Math.sin(phi) * Math.cos(theta)
          y = 0.85 + r * 1.05 * Math.cos(phi)
          z = r * 0.88 * Math.sin(phi) * Math.sin(theta)
        } else if (i < COUNT * 0.52) {
          const theta = u * Math.PI * 2
          const r = 0.28 + w * 0.06
          x = r * Math.cos(theta)
          y = 0.05 + (v - 0.5) * 0.45
          z = r * Math.sin(theta)
        } else {
          const side = (u - 0.5) * 3.0
          const chestDepth = (v - 0.5) * 1.05
          const arch = -0.35 * (side * side) * 0.38
          x = side
          y = -0.22 + arch - w * 1.15
          z = chestDepth * (1 - Math.abs(side) * 0.25)
        }
        break
      }

      case 'brain': {
        const hemi = i % 2 === 0 ? 1 : -1
        const phi = Math.acos(2 * u - 1)
        const theta = v * Math.PI * 2
        const fold = 1 + 0.14 * Math.sin(phi * 10) * Math.cos(theta * 8)
        const r = (0.85 + w * 0.35) * fold
        x = hemi * (0.28 + Math.abs(Math.sin(phi) * Math.cos(theta)) * 0.92 * r)
        y = r * 0.88 * Math.cos(phi)
        z = r * 1.18 * Math.sin(phi) * Math.sin(theta)
        break
      }

      case 'eye': {
        if (i < COUNT * 0.28) {
          const a = u * Math.PI * 2
          const r = Math.sqrt(v) * 0.45
          x = r * Math.cos(a)
          y = r * Math.sin(a)
          z = 0.35 + (1 - r) * 0.15
        } else if (i < COUNT * 0.65) {
          const a = u * Math.PI * 2
          const r = 0.48 + v * 0.72
          x = r * Math.cos(a)
          y = r * Math.sin(a)
          z = 0.2 + Math.sin(a * 24) * 0.04
        } else {
          const a = (u - 0.5) * Math.PI
          const lid = i % 2 === 0 ? 1 : -1
          x = Math.sin(a) * 2.1
          y = lid * Math.cos(a) * (0.95 + w * 0.18)
          z = (v - 0.5) * 0.45
        }
        break
      }

      case 'hand': {
        if (i < COUNT * 0.36) {
          x = (u - 0.5) * 1.45
          y = -0.55 + (v - 0.5) * 1.35
          z = (w - 0.5) * 0.32
        } else {
          const fingerIdx = i % 5
          const fingerX = [-0.85, -0.45, -0.05, 0.35, 0.72][fingerIdx]
          const fingerLen = [0.95, 1.35, 1.5, 1.38, 1.08][fingerIdx]
          const baseY = fingerIdx === 0 ? -0.35 : 0.15
          const angle = fingerIdx === 0 ? -0.42 : (fingerIdx - 2) * 0.08
          const lenPos = u * fingerLen
          const rad = (v - 0.5) * 0.18
          x = fingerX + Math.sin(angle) * lenPos + rad
          y = baseY + Math.cos(angle) * lenPos
          z = (w - 0.5) * 0.22
        }
        break
      }

      case 'dna': {
        const strand = i % 10 < 8 ? (i % 2 === 0 ? 1 : -1) : 0
        const height = (u - 0.5) * 3.8
        const angle = height * 2.2
        if (strand !== 0) {
          x = Math.cos(angle + (strand === -1 ? Math.PI : 0)) * 0.95 + (v - 0.5) * 0.12
          y = height
          z = Math.sin(angle + (strand === -1 ? Math.PI : 0)) * 0.95 + (w - 0.5) * 0.12
        } else {
          const stepY = Math.round((u - 0.5) * 16) * 0.23
          const stepA = stepY * 2.2
          const span = (v - 0.5) * 1.9
          x = Math.cos(stepA) * span
          y = stepY
          z = Math.sin(stepA) * span
        }
        break
      }

      case 'heart': {
        const a = u * Math.PI * 2
        const fill = 0.45 + Math.pow(v, 0.4) * 0.65
        const hx = 16 * Math.pow(Math.sin(a), 3)
        const hy =
          13 * Math.cos(a) -
          5 * Math.cos(2 * a) -
          2 * Math.cos(3 * a) -
          Math.cos(4 * a)
        x = (hx / 11) * fill
        y = ((hy + 2) / 11) * fill
        z = (w - 0.5) * 0.85 * (1 - (Math.abs(a - Math.PI) / Math.PI) * 0.4)
        break
      }

      case 'arc_reactor': {
        if (i < COUNT * 0.22) {
          const phi = Math.acos(2 * u - 1)
          const theta = v * Math.PI * 2
          const r = 0.42 * Math.cbrt(w)
          x = r * Math.sin(phi) * Math.cos(theta)
          y = r * Math.sin(phi) * Math.sin(theta)
          z = r * Math.cos(phi)
        } else if (i < COUNT * 0.5) {
          const seg = i % 3
          const p0 = [
            [0, -1.05],
            [0.95, 0.65],
            [-0.95, 0.65],
          ][seg]
          const p1 = [
            [0.95, 0.65],
            [-0.95, 0.65],
            [0, -1.05],
          ][seg]
          x = p0[0] + (p1[0] - p0[0]) * u + (v - 0.5) * 0.08
          y = p0[1] + (p1[1] - p0[1]) * u + (w - 0.5) * 0.08
          z = (v - 0.5) * 0.16
        } else {
          const coil = i % 10
          const baseA = (coil / 10) * Math.PI * 2 + (u - 0.5) * 0.34
          const r = 1.45 + (v - 0.5) * 0.35
          x = r * Math.cos(baseA)
          y = r * Math.sin(baseA)
          z = (w - 0.5) * 0.28
        }
        break
      }

      case 'gyroscope': {
        const ring = i % 4
        const a = u * Math.PI * 2
        const r = 1.15 + ring * 0.22
        if (ring === 0) {
          x = r * Math.cos(a)
          y = r * Math.sin(a)
          z = (v - 0.5) * 0.1
        } else if (ring === 1) {
          x = r * Math.cos(a)
          y = (v - 0.5) * 0.1
          z = r * Math.sin(a)
        } else if (ring === 2) {
          x = (v - 0.5) * 0.1
          y = r * Math.cos(a)
          z = r * Math.sin(a)
        } else {
          const phi = Math.acos(2 * u - 1)
          const cr = 0.45 * Math.cbrt(w)
          x = cr * Math.sin(phi) * Math.cos(v * Math.PI * 2)
          y = cr * Math.sin(phi) * Math.sin(v * Math.PI * 2)
          z = cr * Math.cos(phi)
        }
        break
      }

      case 'atom': {
        if (i < COUNT * 0.22) {
          const phi = Math.acos(2 * u - 1)
          const theta = v * Math.PI * 2
          const r = 0.42 * Math.cbrt(w)
          x = r * Math.sin(phi) * Math.cos(theta)
          y = r * Math.sin(phi) * Math.sin(theta)
          z = r * Math.cos(phi)
        } else {
          const orbit = i % 3
          const a = u * Math.PI * 2
          const ox = 1.85 * Math.cos(a)
          const oy = 0.72 * Math.sin(a)
          const rot = (orbit * Math.PI) / 3
          x = ox * Math.cos(rot) - oy * Math.sin(rot)
          y = ox * Math.sin(rot) + oy * Math.cos(rot)
          z = 0.85 * Math.sin(a + orbit) + (v - 0.5) * 0.1
        }
        break
      }

      case 'globe': {
        const lat = (Math.floor(u * 14) / 14 - 0.5) * Math.PI
        const lon = v * Math.PI * 2
        const r = 1.65 + (w - 0.5) * 0.05
        if (i % 2 === 0) {
          x = r * Math.cos(lat) * Math.cos(lon)
          y = r * Math.sin(lat)
          z = r * Math.cos(lat) * Math.sin(lon)
        } else {
          const mLon = (Math.floor(u * 18) / 18) * Math.PI * 2
          const mLat = (v - 0.5) * Math.PI
          x = r * Math.cos(mLat) * Math.cos(mLon)
          y = r * Math.sin(mLat)
          z = r * Math.cos(mLat) * Math.sin(mLon)
        }
        break
      }

      case 'satellite': {
        if (i < COUNT * 0.3) {
          const a = u * Math.PI * 2
          const r = 0.48
          x = (v - 0.5) * 0.9
          y = r * Math.cos(a)
          z = r * Math.sin(a)
        } else {
          const wing = i % 2 === 0 ? 1 : -1
          x = wing * (0.7 + u * 1.55)
          y = (v - 0.5) * 0.95
          z = (w - 0.5) * 0.08
        }
        break
      }

      case 'shield': {
        const sx = (u - 0.5) * 2.3
        const sy = (v - 0.5) * 2.6
        const taper = 1 - Math.max(0, -sy) * 0.42
        x = sx * taper
        y = sy
        z = 0.35 - (x * x + y * y) * 0.08 + (w - 0.5) * 0.08
        break
      }

      case 'prism': {
        const face = i % 8
        const sX = face & 1 ? 1 : -1
        const sY = face & 2 ? 1 : -1
        const sZ = face & 4 ? 1 : -1
        let a1 = u
        let a2 = v
        if (a1 + a2 > 1) {
          a1 = 1 - a1
          a2 = 1 - a2
        }
        const a3 = 1 - a1 - a2
        x = sX * a1 * 1.55
        y = sY * a2 * 2.05
        z = sZ * a3 * 1.55
        break
      }

      case 'crown': {
        const a = u * Math.PI * 2
        const r = 1.45 + (w - 0.5) * 0.1
        const peak = Math.max(0, Math.cos(a * 5)) * 1.15
        x = r * Math.cos(a)
        y = -0.6 + v * (0.65 + peak)
        z = r * Math.sin(a)
        break
      }

      case 'hourglass': {
        const hy = (u - 0.5) * 3.2
        const radius = 0.14 + Math.abs(hy) * 0.85
        const a = v * Math.PI * 2
        x = radius * Math.cos(a) * (0.85 + w * 0.15)
        y = hy
        z = radius * Math.sin(a) * (0.85 + w * 0.15)
        break
      }

      case 'compass': {
        if (i < COUNT * 0.45) {
          const a = u * Math.PI * 2
          const r = 1.75 + (v - 0.5) * 0.15
          x = r * Math.cos(a)
          y = r * Math.sin(a)
          z = (w - 0.5) * 0.12
        } else {
          const point = i % 4
          const dir = (point * Math.PI) / 2
          const len = u * 1.55
          const width = (1 - u) * 0.26 * (v - 0.5) * 2
          x = Math.cos(dir) * len - Math.sin(dir) * width
          y = Math.sin(dir) * len + Math.cos(dir) * width
          z = (1 - u) * 0.25 * (w > 0.5 ? 1 : -1)
        }
        break
      }

      case 'soundwave': {
        const row = (i % 7) - 3
        const sx = (u - 0.5) * 4.8
        const env = Math.exp(-sx * sx * 0.22)
        x = sx
        y = Math.sin(sx * 3.2 + row * 0.7) * 1.25 * env + (v - 0.5) * 0.12
        z = row * 0.42 + (w - 0.5) * 0.12
        break
      }

      case 'galaxy': {
        const arm = i % 4
        const dist = Math.pow(u, 0.75) * 2.6
        const angle = dist * 2.3 + (arm * Math.PI) / 2 + (v - 0.5) * 0.45
        x = Math.cos(angle) * dist
        y = (w - 0.5) * (0.55 / (1 + dist))
        z = Math.sin(angle) * dist
        break
      }

      case 'saturn': {
        if (i < COUNT * 0.45) {
          const phi = Math.acos(2 * u - 1)
          const theta = v * Math.PI * 2
          const r = 1.05
          x = r * Math.sin(phi) * Math.cos(theta)
          y = r * Math.cos(phi)
          z = r * Math.sin(phi) * Math.sin(theta)
        } else {
          const a = u * Math.PI * 2
          const r = 1.45 + v * 1.15
          const rx = r * Math.cos(a)
          const rz = r * Math.sin(a)
          x = rx
          y = rz * 0.38
          z = rz * 0.92
        }
        break
      }

      case 'torus_knot': {
        const p = 3
        const q = 2
        const r = 1.25 + 0.48 * Math.cos(q * t)
        x = r * Math.cos(p * t) + (u - 0.5) * 0.18
        y = 0.65 * Math.sin(q * t) + (v - 0.5) * 0.18
        z = r * Math.sin(p * t) + (w - 0.5) * 0.18
        break
      }

      case 'tesseract': {
        const edge = i % 32
        const corners = []
        for (let c = 0; c < 16; c++) {
          const s = c & 8 ? 1.65 : 0.85
          corners.push([
            (c & 1 ? 1 : -1) * s,
            (c & 2 ? 1 : -1) * s,
            (c & 4 ? 1 : -1) * s,
          ])
        }
        let cA
        let cB
        if (edge < 24) {
          const cubeOffset = edge < 12 ? 0 : 8
          const e = edge % 12
          const pairs = [
            [0, 1], [2, 3], [4, 5], [6, 7],
            [0, 2], [1, 3], [4, 6], [5, 7],
            [0, 4], [1, 5], [2, 6], [3, 7],
          ]
          cA = cubeOffset + pairs[e][0]
          cB = cubeOffset + pairs[e][1]
        } else {
          cA = edge - 24
          cB = cA + 8
        }
        const pA = corners[cA]
        const pB = corners[cB]
        x = pA[0] + (pB[0] - pA[0]) * u + (v - 0.5) * 0.05
        y = pA[1] + (pB[1] - pA[1]) * u + (w - 0.5) * 0.05
        z = pA[2] + (pB[2] - pA[2]) * u
        break
      }

      case 'mobius': {
        const a = u * Math.PI * 2
        const strip = (v - 0.5) * 0.9
        const r = 1.55 + strip * Math.cos(a / 2)
        x = r * Math.cos(a)
        y = strip * Math.sin(a / 2) * 1.4
        z = r * Math.sin(a)
        break
      }

      case 'vortex': {
        const height = (u - 0.5) * 3.4
        const radius = 0.25 + Math.pow((height + 1.7) / 3.4, 1.4) * 2.1
        const angle = height * 4.5 + v * Math.PI * 2
        x = radius * Math.cos(angle)
        y = height
        z = radius * Math.sin(angle)
        break
      }

      case 'infinity': {
        const denom = 1 + Math.sin(t) * Math.sin(t)
        x = (2.2 * Math.cos(t)) / denom + (u - 0.5) * 0.16
        y = (2.2 * Math.sin(t) * Math.cos(t)) / denom + (v - 0.5) * 0.16
        z = 0.45 * Math.sin(t * 2) + (w - 0.5) * 0.16
        break
      }

      case 'wave_grid': {
        const col = i % 60
        const row = Math.floor(i / 60)
        x = (col / 60 - 0.5) * 5.2
        z = (row / 58 - 0.5) * 4.8
        y = Math.sin(x * 1.6) * Math.cos(z * 1.6) * 0.75 - 0.2
        break
      }

      case 'phoenix': {
        if (i < COUNT * 0.25) {
          x = (u - 0.5) * 0.45
          y = (v - 0.35) * 2.4
          z = (w - 0.5) * 0.45
        } else if (i < COUNT * 0.8) {
          const wing = i % 2 === 0 ? 1 : -1
          const span = u * 2.5
          const sweep = Math.sin(u * Math.PI * 0.85) * 1.2
          x = wing * span
          y = sweep - u * 0.35 + (v - 0.5) * 0.45
          z = -u * 0.55 + (w - 0.5) * 0.22
        } else {
          const plume = (i % 3) - 1
          x = plume * u * 0.55 + (v - 0.5) * 0.15
          y = -0.75 - u * 1.6
          z = -u * 0.5
        }
        break
      }

      case 'supernova': {
        const phi = Math.acos(2 * u - 1)
        const theta = v * Math.PI * 2
        const spike = Math.pow(Math.abs(Math.sin(phi * 6) * Math.cos(theta * 6)), 0.5)
        const r = 0.4 + w * (1.2 + spike * 1.6)
        x = r * Math.sin(phi) * Math.cos(theta)
        y = r * Math.sin(phi) * Math.sin(theta)
        z = r * Math.cos(phi)
        break
      }

      case 'flock':
      default: {
        // [HUD-POLISH]: Wide full-screen ambient dust spanning the entire viewport
        const g = (s1, s2, s3) => s1 + s2 + s3 - 1.5
        const stray = u < 0.14 ? 1.85 : 1.15
        x = g(u, v, w) * 6.2 * stray
        y = g(v, w, u) * 3.2 * stray
        z = Math.max(-9, Math.min(4.5, g(w, u, v) * 4.8 * stray))
        break
      }
    }

    // [HUD-POLISH]: Scale shaped formations up (~1.92x) so they fill the viewport boldly
    const scale = shapeId === 'flock' ? 1.15 : FORMATION_SCALE
    out[i3] = x * scale
    out[i3 + 1] = y * scale
    out[i3 + 2] = z * scale
  }

  return out
}

export default function ParticleField({
  state = 'idle',
  shape = 'auto',
  autoShapeHint = null,
  theme = 'dark',
  audioLevel = 0,
}) {
  const mountRef = useRef(null)
  const stateRef = useRef(normalizeParticleState(state))
  const shapeRef = useRef(shape)
  const autoHintRef = useRef(autoShapeHint)
  const themeRef = useRef(theme)
  const audioLevelRef = useRef(audioLevel)

  const targetShapeDataRef = useRef(generateShapePositions('flock'))
  const currentActiveShapeRef = useRef('flock')

  useEffect(() => {
    stateRef.current = normalizeParticleState(state)
  }, [state])

  useEffect(() => {
    audioLevelRef.current = typeof audioLevel === 'number' ? audioLevel : 0
  }, [audioLevel])

  useEffect(() => {
    shapeRef.current = shape
  }, [shape])

  useEffect(() => {
    autoHintRef.current = autoShapeHint
  }, [autoShapeHint])

  useEffect(() => {
    themeRef.current = theme
  }, [theme])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return undefined

    let width = mount.clientWidth || window.innerWidth
    let height = mount.clientHeight || window.innerHeight

    let mouseX = 0
    let mouseY = 0
    const onMove = (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1
      mouseY = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove)

    const scene = new THREE.Scene()
    // [HUD-POLISH]: Widened camera framing so large 3D formations fill the viewport edge-to-edge
    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 100)
    camera.position.set(0, 0.15, width < 640 ? 9.6 : 7.0)
    camera.lookAt(0, 0, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mount.appendChild(renderer.domElement)

    // Crisp glowing radial sprite texture for 3D particle dots
    const dotCanvas = document.createElement('canvas')
    dotCanvas.width = dotCanvas.height = 64
    const ctx = dotCanvas.getContext('2d')
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.32, 'rgba(255,255,255,0.75)')
    grad.addColorStop(0.7, 'rgba(255,255,255,0.18)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    const dotTexture = new THREE.CanvasTexture(dotCanvas)

    const dotsGroup = new THREE.Group()
    const positions = new Float32Array(COUNT * 3)
    positions.set(targetShapeDataRef.current)

    const dotsGeo = new THREE.BufferGeometry()
    dotsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const posAttr = dotsGeo.attributes.position

    const dotsMat = new THREE.PointsMaterial({
      color: 0xe5484d,
      size: 0.11,
      map: dotTexture,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const points = new THREE.Points(dotsGeo, dotsMat)
    dotsGroup.add(points)
    scene.add(dotsGroup)

    const onResize = () => {
      width = mount.clientWidth || window.innerWidth
      height = mount.clientHeight || window.innerHeight
      camera.aspect = width / height
      camera.position.z = width < 640 ? 9.6 : 7.0
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    window.addEventListener('resize', onResize)

    const darkLooks = {
      idle: { dot: 0xe5484d, spin: 0.14, spread: 1.0 },
      booting: { dot: 0x38bdf8, spin: 1.05, spread: 1.3 },
      listening: { dot: 0x38bdf8, spin: 0.25, spread: 1.06 },
      thinking: { dot: 0xa855f7, spin: 0.85, spread: 0.94 },
      speaking: { dot: 0xf59e0b, spin: 0.34, spread: 1.08 },
      happy: { dot: 0x10b981, spin: 0.32, spread: 1.12 },
      alert: { dot: 0xff4d4d, spin: 0.55, spread: 0.95 },
    }

    const lightLooks = {
      idle: { dot: 0xc81e24, spin: 0.14, spread: 1.0 },
      booting: { dot: 0x0284c7, spin: 1.05, spread: 1.3 },
      listening: { dot: 0x0369a1, spin: 0.25, spread: 1.06 },
      thinking: { dot: 0x6d28d9, spin: 0.85, spread: 0.94 },
      speaking: { dot: 0xb45309, spin: 0.34, spread: 1.08 },
      happy: { dot: 0x047857, spin: 0.32, spread: 1.12 },
      alert: { dot: 0xc81e24, spin: 0.55, spread: 0.95 },
    }

    const cur = { spin: 0.14, spread: 1.0, audio: 0 }
    const targetDotCol = new THREE.Color()

    const clock = new THREE.Clock()
    let frame
    let spinAngle = 0

    // [HUD-POLISH]: Resolve Auto Chat Sync -> active keyword hint, mood state, or wide ambient flock
    const resolveEffectiveShape = () => {
      const requested = shapeRef.current
      if (requested && requested !== 'auto') return requested
      switch (stateRef.current) {
        case 'booting':
          return 'supernova'
        case 'listening':
          return 'soundwave'
        case 'thinking':
          return autoHintRef.current || 'brain'
        case 'speaking':
          return autoHintRef.current || 'arc_reactor'
        case 'happy':
          return autoHintRef.current || 'supernova'
        case 'alert':
          return 'shield'
        default:
          return autoHintRef.current || 'flock'
      }
    }

    const animate = () => {
      const t = clock.getElapsedTime()
      const isLight = themeRef.current === 'light'
      const lookSet = isLight ? lightLooks : darkLooks
      const activeState = stateRef.current
      const look = lookSet[activeState] || lookSet.idle

      cur.spin += (look.spin - cur.spin) * 0.05
      cur.spread += (look.spread - cur.spread) * 0.05
      cur.audio += (audioLevelRef.current - cur.audio) * 0.22

      // [HUD-POLISH]: Switch blending & sprite crispness per Dark / Light theme
      const desiredBlending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending
      if (dotsMat.blending !== desiredBlending) {
        dotsMat.blending = desiredBlending
        dotsMat.needsUpdate = true
      }
      dotsMat.size = (isLight ? 0.12 : 0.108) + cur.audio * 0.055
      dotsMat.opacity = isLight ? 0.92 : 0.95

      targetDotCol.set(look.dot)
      dotsMat.color.lerp(targetDotCol, 0.06)

      const nextShape = resolveEffectiveShape()
      if (nextShape !== currentActiveShapeRef.current) {
        currentActiveShapeRef.current = nextShape
        targetShapeDataRef.current = generateShapePositions(nextShape)
      }

      const targets = targetShapeDataRef.current
      const voicePulse = cur.audio * 0.32
      const listenWave = activeState === 'listening' ? Math.sin(t * 4.5) * 0.05 : 0
      const bootWave = activeState === 'booting' ? Math.sin(t * 7.0) * 0.14 : 0
      const breathe = (1 + Math.sin(t * 0.85) * 0.045 + voicePulse + listenWave + bootWave) * cur.spread
      const isFlock = currentActiveShapeRef.current === 'flock'

      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3
        const driftAmp = (isFlock ? 0.34 : 0.045) + cur.audio * 0.08
        const driftX = Math.sin(t * 1.0 + i * 0.13) * driftAmp
        const driftY = Math.cos(t * 1.2 + i * 0.17) * driftAmp
        const driftZ = Math.sin(t * 0.85 + i * 0.19) * driftAmp

        const tx = targets[i3] * breathe + driftX
        const ty = targets[i3 + 1] * breathe + driftY
        const tz = targets[i3 + 2] * breathe + driftZ

        posAttr.array[i3] += (tx - posAttr.array[i3]) * 0.065
        posAttr.array[i3 + 1] += (ty - posAttr.array[i3 + 1]) * 0.065
        posAttr.array[i3 + 2] += (tz - posAttr.array[i3 + 2]) * 0.065
      }
      posAttr.needsUpdate = true

      spinAngle += cur.spin * 0.011
      dotsGroup.position.x += (mouseX * 0.85 - dotsGroup.position.x) * 0.04
      dotsGroup.position.y += (-mouseY * 0.55 - dotsGroup.position.y) * 0.04
      dotsGroup.rotation.y = spinAngle + mouseX * 0.35
      dotsGroup.rotation.x += (mouseY * 0.22 - dotsGroup.rotation.x) * 0.04

      renderer.render(scene, camera)
      frame = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement)
      }
      dotsGeo.dispose()
      dotsMat.dispose()
      dotTexture.dispose()
      renderer.dispose()
    }
  }, [])

  return <div ref={mountRef} className="fixed inset-0 w-screen h-screen pointer-events-none z-0" />
}
