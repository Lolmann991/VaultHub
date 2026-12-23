import { useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { START_STATE_ID } from '../game/data/regions'
import { useGameStore } from '../store/gameStore'
import { useUiStore } from '../store/uiStore'
import type { GeoData } from './geoData'
import { globeView, LOD } from './globeView'
import { multiLineToSegments, polygonOutlineSegments } from './lines'

function Segments({
  positions,
  color,
  opacity,
}: {
  positions: Float32Array
  color: string
  opacity: number
}) {
  return (
    <lineSegments>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </lineSegments>
  )
}

/** Küsten, Ländergrenzen, Bundesländergrenzen, Umriss der Startregion und der Auswahl. */
export function Borders({ data }: { data: GeoData }) {
  const coast = useMemo(() => multiLineToSegments(data.coastlines, 1.0008), [data])
  const countries = useMemo(() => multiLineToSegments(data.countryBorders, 1.0008), [data])
  const states = useMemo(() => multiLineToSegments(data.stateBorders, 1.0012), [data])
  // Umriss der aktuellen Region: Niedersachsen, dann Deutschland; ab Europa zeigt die Einfärbung die Region
  const phase = useGameStore((s) => s.game.regions.phase)
  const startRegion = useMemo(() => {
    const f =
      phase === 'niedersachsen'
        ? data.states.find((s) => s.properties.id === START_STATE_ID)
        : phase === 'deutschland'
          ? data.countries.find((c) => c.properties.iso2 === 'DE')
          : undefined
    return f ? polygonOutlineSegments(f.geometry, 1.0016) : null
  }, [data, phase])

  const selection = useUiStore((s) => s.selection)
  const selectedOutline = useMemo(() => {
    if (!selection || selection.kind === 'city') return null
    const f =
      selection.kind === 'state'
        ? data.states.find((s) => s.properties.id === selection.id)
        : data.countries.find((c) => c.properties.id === selection.id)
    return f ? polygonOutlineSegments(f.geometry, 1.002) : null
  }, [data, selection])

  const statesRef = useRef<Group>(null)
  useFrame(() => {
    if (statesRef.current) statesRef.current.visible = globeView.distance < LOD.states
  })

  return (
    <group>
      <Segments positions={coast} color="#e8f1f8" opacity={0.55} />
      <Segments positions={countries} color="#3d4a3a" opacity={0.55} />
      <group ref={statesRef}>
        <Segments positions={states} color="#4f5d48" opacity={0.6} />
      </group>
      {startRegion && <Line points={toPoints(startRegion)} segments color="#ffcf4a" lineWidth={2.5} />}
      {selectedOutline && <Line points={toPoints(selectedOutline)} segments color="#ff5a4f" lineWidth={3} />}
    </group>
  )
}

function toPoints(arr: Float32Array): [number, number, number][] {
  const pts: [number, number, number][] = []
  for (let i = 0; i < arr.length; i += 3) pts.push([arr[i]!, arr[i + 1]!, arr[i + 2]!])
  return pts
}
