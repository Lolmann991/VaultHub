import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Group, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SATELLITES } from '../game/data/satellites'
import type { Satellite } from '../game/network/types'
import { useGameStore } from '../store/gameStore'
import { useHoverStore } from '../store/hoverStore'
import { useUiStore } from '../store/uiStore'
import { latLonToVector3 } from './coords'
import { circleRing } from './geodesic'
import { globeView } from './globeView'

/** Bahnradius im Modell (Erdradius = 1). Nicht maßstäblich, damit die Satelliten sichtbar bleiben. */
const ORBIT_RADIUS = 1.14
/** Neigung der gezeichneten Umlaufbahn gegenüber der Ost-West-Richtung */
const INCLINATION = (35 * Math.PI) / 180
/** Näher als hier blendet die Kamera Satelliten und Bahnen aus (sie stünden direkt vor der Linse) */
const HIDE_BELOW = 1.32

const COLORS = {
  online: '#a5f3fc',
  offline: '#f87171',
  building: '#f59e0b',
  selected: '#fde047',
  orbit: '#94a3b8',
} as const

/** Satellit: Körper mit zwei Solarflügeln */
const SATELLITE_GEOMETRY = mergeGeometries([
  new BoxGeometry(0.5, 0.5, 0.7),
  new BoxGeometry(2.2, 0.04, 0.5).translate(0, 0, 0),
  new BoxGeometry(0.08, 0.08, 0.5).translate(0, 0, 0.55),
])!

const UP = new Vector3(0, 1, 0)

/** Großkreis-Bahn durch den Punkt über dem Satelliten, leicht geneigt. */
function orbitRing(sat: { lat: number; lon: number }, segments = 128): Vector3[] {
  const p = latLonToVector3(sat.lat, sat.lon, 1).normalize()
  const east = new Vector3().crossVectors(UP, p)
  if (east.lengthSq() < 1e-6) east.set(1, 0, 0)
  east.normalize()
  const north = new Vector3().crossVectors(p, east).normalize()
  const dir = east.multiplyScalar(Math.cos(INCLINATION)).add(north.multiplyScalar(Math.sin(INCLINATION)))
  const pts: Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    const t = (2 * Math.PI * i) / segments
    pts.push(
      p
        .clone()
        .multiplyScalar(Math.cos(t))
        .add(dir.clone().multiplyScalar(Math.sin(t)))
        .multiplyScalar(ORBIT_RADIUS),
    )
  }
  return pts
}

function SatelliteItem({ sat, color, online }: { sat: Satellite; color: string; online: boolean }) {
  const select = useUiStore((s) => s.select)
  const group = useRef<Group>(null)
  const spec = SATELLITES[sat.model]
  const launched = sat.buildDaysLeft <= 0
  const { position, quaternion, footprint, orbit } = useMemo(() => {
    const pos = latLonToVector3(sat.lat, sat.lon, ORBIT_RADIUS)
    return {
      position: pos,
      quaternion: new Quaternion().setFromUnitVectors(UP, pos.clone().normalize()),
      footprint: circleRing(sat.lat, sat.lon, spec.radiusKm, 96, 1.0015),
      orbit: orbitRing(sat),
    }
  }, [sat, spec.radiusKm])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const d = globeView.distance
    g.visible = d > HIDE_BELOW
    g.scale.setScalar(Math.max(0.006, (d - 1) * 0.012))
    g.rotateY(dt * 0.4) // Solarflügel drehen sich langsam
  })

  return (
    <group>
      <Line
        points={footprint}
        color={color}
        lineWidth={launched ? 2 : 1.5}
        dashed={!launched || !online}
        dashSize={0.01}
        gapSize={0.006}
      />
      {launched && <OrbitLine points={orbit} />}
      {launched && (
        <group position={position} quaternion={quaternion}>
          <group
            ref={group}
            onClick={(e) => {
              if (e.delta > 5) return
              e.stopPropagation()
              select({ kind: 'satellite', id: sat.id })
            }}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <mesh geometry={SATELLITE_GEOMETRY}>
              <meshStandardMaterial
                color={color}
                metalness={0.4}
                roughness={0.4}
                emissive={color}
                emissiveIntensity={0.25}
              />
            </mesh>
          </group>
        </group>
      )}
    </group>
  )
}

function OrbitLine({ points }: { points: Vector3[] }) {
  const ref = useRef<Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = globeView.distance > HIDE_BELOW
  })
  return (
    <group ref={ref}>
      <Line points={points} color={COLORS.orbit} lineWidth={1} transparent opacity={0.45} />
    </group>
  )
}

/** Satelliten im Orbit: Ausleuchtzone auf der Erde, Umlaufbahn und das Modell selbst. */
export function SatelliteLayer() {
  const satellites = useGameStore((s) => s.game.network.satellites)
  const onlineIds = useGameStore((s) => s.game.network.derived.onlineSatellites)
  const selection = useUiStore((s) => s.selection)
  const online = useMemo(() => new Set(onlineIds), [onlineIds])
  return (
    <group>
      {satellites.map((sat) => {
        const selected = selection?.kind === 'satellite' && selection.id === sat.id
        const color = selected
          ? COLORS.selected
          : sat.buildDaysLeft > 0
            ? COLORS.building
            : online.has(sat.id)
              ? COLORS.online
              : COLORS.offline
        return <SatelliteItem key={sat.id} sat={sat} color={color} online={online.has(sat.id)} />
      })}
      <SatellitePreview />
    </group>
  )
}

/** Vorschau der Ausleuchtzone unter der Maus beim Satelliten-Werkzeug */
function SatellitePreview() {
  const tool = useUiStore((s) => s.tool)
  const hover = useHoverStore((s) => s.point)
  if (tool?.kind !== 'satellite' || !hover) return null
  const ring = circleRing(hover.lat, hover.lon, SATELLITES[tool.model].radiusKm, 96, 1.0015)
  return <Line points={ring} color={COLORS.selected} lineWidth={2} dashed dashSize={0.01} gapSize={0.006} />
}
