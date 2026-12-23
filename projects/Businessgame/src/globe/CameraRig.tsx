import { useRef, type ComponentRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import type { DirectionalLight } from 'three'
import { Vector3 } from 'three'
import { latLonToVector3 } from './coords'
import { globeView } from './globeView'

export const MIN_DISTANCE = 1.03
export const MAX_DISTANCE = 4

const FLY_SECONDS = 1.2

/**
 * Kamera-Steuerung: Drehen/Zoomen mit OrbitControls, Drehgeschwindigkeit passt sich der Zoomstufe an,
 * Kamerafahrten über globeView.flyTo. Das Licht folgt der Kamera, damit die sichtbare Seite immer hell ist.
 */
export function CameraRig() {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const light = useRef<DirectionalLight>(null)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const fly = useRef<{ from: Vector3; to: Vector3; t: number } | null>(null)

  useFrame((_, delta) => {
    globeView.camera = camera
    globeView.width = size.width
    globeView.height = size.height

    if (globeView.flyTo) {
      const { lat, lon, distance } = globeView.flyTo
      fly.current = { from: camera.position.clone(), to: latLonToVector3(lat, lon, distance), t: 0 }
      globeView.flyTo = null
    }
    if (fly.current) {
      const f = fly.current
      f.t = Math.min(1, f.t + delta / FLY_SECONDS)
      const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2 // easeInOutCubic
      const len = f.from.length() + (f.to.length() - f.from.length()) * e
      camera.position
        .copy(f.from)
        .normalize()
        .lerp(f.to.clone().normalize(), e)
        .normalize()
        .multiplyScalar(len)
      camera.lookAt(0, 0, 0)
      if (f.t >= 1) fly.current = null
    }

    const d = camera.position.length()
    globeView.distance = d
    if (controls.current) {
      controls.current.enabled = !fly.current
      controls.current.rotateSpeed = Math.min(1, Math.max(0.03, (d - 1) * 0.5))
    }
    light.current?.position
      .copy(camera.position)
      .multiplyScalar(3)
      .add(new Vector3(1, 1.5, 0))
  })

  return (
    <>
      <OrbitControls
        ref={controls}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={MIN_DISTANCE}
        maxDistance={MAX_DISTANCE}
        zoomSpeed={0.7}
      />
      <directionalLight ref={light} intensity={1.4} />
    </>
  )
}
