import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export default function Orb({ state }) {
  const mountRef = useRef(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const mount = mountRef.current
    const size = mount.clientWidth

    // mouse position from -1 (left/top) to 1 (right/bottom)
    let mouseX = 0
    let mouseY = 0
    const onMove = (e) => {
      mouseX = (e.clientX / window.innerWidth) * 2 - 1
      mouseY = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
    camera.position.z = 5

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(size, size)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mount.appendChild(renderer.domElement)

    // 3000 dots placed randomly on a sphere
    const COUNT = 5000
    const positions = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      const phi = Math.acos(2 * Math.random() - 1)
      const theta = Math.random() * Math.PI * 2
      const r = 1.2 * (0.5 + Math.random() * 0.7)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = r * Math.cos(phi)
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

    const material = new THREE.PointsMaterial({
      color: 0xff9a3c,
      size: 0.05,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const points = new THREE.Points(geometry, material)
    scene.add(points)
    const clock = new THREE.Clock()

    const looks = {
      idle:      { color: 0x66ccff, pulse: 0.03, speed: 1.5 },
      listening: { color: 0xff0000, pulse: 0.06, speed: 4 },
      speaking:  { color: 0xff9a3c, pulse: 0.08, speed: 8 },
    }
    const target = new THREE.Color()


    let frame
    const animate = () => {
      
      points.rotation.y += (mouseX * 0.8 - points.rotation.y) * 0.05
      points.rotation.x += (mouseY * 0.8 - points.rotation.x) * 0.05
      const t = clock.getElapsedTime()
      points.rotation.z = t * 0.05
      const look = looks[stateRef.current]
      target.set(look.color)
      material.color.lerp(target, 0.08)
      points.scale.setScalar(1 + Math.sin(t * look.speed) * look.pulse)  
      renderer.render(scene, camera)
      frame = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      mount.removeChild(renderer.domElement)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, [])

  return <div ref={mountRef} className="h-72 w-72" />
}