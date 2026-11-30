import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export default function ParticleField({ state = 'idle' }) {
  const mountRef = useRef(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const mount = mountRef.current
    let width = mount.clientWidth
    let height = mount.clientHeight
    const isPhone = window.innerWidth < 640

    // mouse position from -1 to 1
    let mouseX = 0
    let mouseY = 0
    const onMove = (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1
      mouseY = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove)

    // the set, camera, renderer
    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0x020617, 12, 34)

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100)
    camera.position.set(0, 2.2, isPhone ? 12 : 9)
    camera.lookAt(0, 1.8, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mount.appendChild(renderer.domElement)

    // the floor
    const floor = new THREE.GridHelper(20, 28, 0x3355aa, 0x1a2244)
    floor.position.z = -4
    scene.add(floor)

    // soft round dot picture
    const dotCanvas = document.createElement('canvas')
    dotCanvas.width = dotCanvas.height = 64
    const ctx = dotCanvas.getContext('2d')
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.4, 'rgba(255,255,255,0.5)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
    const dotTexture = new THREE.CanvasTexture(dotCanvas)

    // the flock: fewer dots on phones
    const COUNT = isPhone ? 2500 : 6000
    const g = () => Math.random() + Math.random() + Math.random() - 1.5
    const positions = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      const stray = Math.random() < 0.08 ? 1.8 : 1
      positions[i * 3]     = g() * 4.5 * stray
      positions[i * 3 + 1] = Math.max(-1.6, Math.min(2, g() * 1.6 * stray))
      positions[i * 3 + 2] = Math.max(-12, Math.min(5, g() * 6 * stray))
    }
    const base = positions.slice()

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const posAttr = geometry.attributes.position

    const material = new THREE.PointsMaterial({
      color: 0xff8a2a,
      size: 0.07,
      map: dotTexture,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const points = new THREE.Points(geometry, material)
    points.position.y = 2.4
    scene.add(points)

    // resize
    const onResize = () => {
      width = mount.clientWidth
      height = mount.clientHeight
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }
    window.addEventListener('resize', onResize)

    // looks for each state
    const looks = {
      idle:      { color: 0xff8a2a, spread: 1.0, wind: 1.0, ripple: 0,    wave: 0,   spin: 0.0 },
      listening: { color: 0x33ccff, spread: 0.8, wind: 0.5, ripple: 0.12, wave: 0,   spin: 0.1 },
      thinking:  { color: 0xb066ff, spread: 0.6, wind: 0.4, ripple: 0,    wave: 0,   spin: 1.2 },
      speaking:  { color: 0xffd84a, spread: 1.1, wind: 0.8, ripple: 0,    wave: 0.4, spin: 0.2 },
      happy: { color: 0x7dffb2, spread: 1.15, wind: 0.9, ripple: 0,    wave: 0.5, spin: 0.3 },
      alert: { color: 0xff4d4d, spread: 0.7,  wind: 0.6, ripple: 0.15, wave: 0.1, spin: 0.4 },      
    }
    const cur = { spread: 1, wind: 1, ripple: 0, wave: 0, spin: 0 }
    const target = new THREE.Color()

    // the loop
    const clock = new THREE.Clock()
    let frame
    let spinAngle = 0
    let bank = 0

    const animate = () => {
      const t = clock.getElapsedTime()

      const look = looks[stateRef.current] || looks.idle
      for (const k of ['spread', 'wind', 'ripple', 'wave', 'spin']) {
        cur[k] += (look[k] - cur[k]) * 0.04
      }
      target.set(look.color)
      material.color.lerp(target, 0.05)

      const breathe = (1 + Math.sin(t * 0.5) * 0.12) * cur.spread

      for (let i = 0; i < COUNT; i++) {
        const i3 = i * 3
        const bx = base[i3]
        const by = base[i3 + 1]
        const bz = base[i3 + 2]

        const wx = Math.sin(t * 0.5 + by * 1.3 + bz * 0.9) * 0.5 * cur.wind
        const wy = Math.sin(t * 0.7 + bx * 1.1 + bz * 0.7) * 0.3 * cur.wind
        const wz = Math.cos(t * 0.45 + bx * 0.8 + by * 1.2) * 0.5 * cur.wind

        const dist = Math.sqrt(bx * bx + bz * bz)
        const rip = 1 + Math.sin(t * 4 - dist * 2) * cur.ripple

        posAttr.array[i3]     = bx * breathe * rip + wx + Math.sin(t * 1.7 + i) * 0.05
        posAttr.array[i3 + 1] = by * breathe + wy + Math.sin(t * 6 + bx * 2) * cur.wave + Math.sin(t * 1.3 + i * 1.7) * 0.05
        posAttr.array[i3 + 2] = bz * breathe * rip + wz + Math.cos(t * 1.5 + i * 0.9) * 0.05
      }
      posAttr.needsUpdate = true

      const targetX = mouseX * 4 + Math.sin(t * 0.3) * 1.5
      const targetY = 2.4 - mouseY * 0.8 + Math.sin(t * 0.5) * 0.2
      const targetZ = Math.cos(t * 0.25) * 3
      const dx = targetX - points.position.x

      points.position.x += dx * 0.02
      points.position.y += (targetY - points.position.y) * 0.03
      points.position.z += (targetZ - points.position.z) * 0.02

      points.rotation.z += (-dx * 0.12 - points.rotation.z) * 0.05
      bank += (dx * 0.15 - bank) * 0.03
      spinAngle += cur.spin * 0.01
      points.rotation.y = bank + spinAngle

      renderer.render(scene, camera)
      frame = requestAnimationFrame(animate)
    }
    animate()

    // cleanup
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      mount.removeChild(renderer.domElement)
      geometry.dispose()
      material.dispose()
      dotTexture.dispose()
      floor.geometry.dispose()
      floor.material.dispose()
      renderer.dispose()
    }
  }, [])

  return <div ref={mountRef} className="h-full w-full" />
}