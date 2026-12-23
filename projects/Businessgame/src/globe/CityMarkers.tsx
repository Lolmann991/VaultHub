import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'
import type { HomeTech } from '../game/data/home'
import { isCityUnlocked, type RegionPhase } from '../game/data/regions'
import type { HomeArea } from '../game/network/types'
import type { City } from '../game/geo'
import { useGameStore } from '../store/gameStore'
import { useUiStore } from '../store/uiStore'
import {
  HOME_BUILDING_HEX,
  HOME_TECH_HEX,
  LEVEL_HEX,
  satisfactionLevel,
  utilizationLevel,
  worstStatus,
  type Level,
} from '../ui/common/levels'
import { latLonToVector3 } from './coords'
import { globeView, LOD } from './globeView'

const COLOR_UNLOCKED = new Color('#ffcf4a')
const COLOR_LOCKED = new Color('#8995a3')
const COLOR_SELECTED = new Color('#ff5a4f')
const COLOR_COVERED = new Color('#4ade80')
const COLOR_SELECTED_VIEW = new Color('#ffffff')
const COLOR_DIM = new Color('#5b6470')
const LEVEL_COLORS = Object.fromEntries(
  Object.entries(LEVEL_HEX).map(([k, v]) => [k, new Color(v)]),
) as Record<Level, Color>
const TECH_COLORS = Object.fromEntries(
  Object.entries(HOME_TECH_HEX).map(([k, v]) => [k, new Color(v)]),
) as Record<HomeTech, Color>
const COLOR_HOME_BUILDING = new Color(HOME_BUILDING_HEX)

/** Markergröße relativ zum Abstand Kamera–Oberfläche, damit Punkte auf dem Bildschirm etwa gleich groß bleiben. */
function markerScale(city: City, distance: number, phase: RegionPhase): number {
  const popFactor = 0.5 + 0.7 * Math.min(1, Math.sqrt(city.population / 500_000))
  const unlocked = isCityUnlocked(city, phase) ? 1 : 0.7
  return (distance - 1) * 0.0048 * popFactor * unlocked
}

/** Alle Städte als Instanzen einer Kugel (ein Draw-Call), anklickbar. */
export function CityMarkers({ cities }: { cities: City[] }) {
  const ref = useRef<InstancedMesh>(null)
  const select = useUiStore((s) => s.select)
  const selection = useUiStore((s) => s.selection)
  const coverage = useGameStore((s) => s.game.network.derived.cityCoverage)
  const status = useGameStore((s) => s.game.mobile.cities)
  const homeStatus = useGameStore((s) => s.game.home.cities)
  const homes = useGameStore((s) => s.game.network.homes)
  const homeByCity = useMemo(() => new Map<number, HomeArea>(homes.map((h) => [h.cityId, h])), [homes])
  const view = useUiStore((s) => s.mapView)
  const phase = useGameStore((s) => s.game.regions.phase)
  const lastDistance = useRef(0)
  const lastPhase = useRef<RegionPhase | null>(null)
  // Neue Städte (Region nachgeladen) erzeugen ein neues Mesh: dann Größen neu setzen
  const lastMesh = useRef<InstancedMesh | null>(null)
  const positions = useMemo(() => cities.map((c) => latLonToVector3(c.lat, c.lon, 1.0015)), [cities])

  // Farben setzen (und bei Auswahl aktualisieren)
  useEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    cities.forEach((c, i) => {
      const selected = selection?.kind === 'city' && selection.id === c.id
      let color: Color
      if (view === 'coverage') {
        color = selected
          ? COLOR_SELECTED
          : (coverage[c.id] ?? 0) >= 0.5
            ? COLOR_COVERED
            : isCityUnlocked(c, phase)
              ? COLOR_UNLOCKED
              : COLOR_LOCKED
      } else if (view === 'internet') {
        const area = homeByCity.get(c.id)
        color = selected
          ? COLOR_SELECTED_VIEW
          : !area
            ? COLOR_DIM
            : area.buildDaysLeft > 0
              ? COLOR_HOME_BUILDING
              : TECH_COLORS[area.technology]
      } else {
        const st = worstStatus(status[c.id], homeStatus[c.id])
        color = selected
          ? COLOR_SELECTED_VIEW
          : !st
            ? COLOR_DIM
            : LEVEL_COLORS[view === 'satisfaction' ? satisfactionLevel(st.sat) : utilizationLevel(st.util)]
      }
      mesh.setColorAt(i, color)
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [cities, selection, coverage, status, homeStatus, homeByCity, view, phase])

  // Größe an Zoomstufe anpassen
  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const d = globeView.distance
    mesh.visible = d < LOD.cities
    const unchanged =
      Math.abs(d - lastDistance.current) / d < 0.005 &&
      lastPhase.current === phase &&
      lastMesh.current === mesh
    if (!mesh.visible || unchanged) return
    lastDistance.current = d
    lastPhase.current = phase
    lastMesh.current = mesh
    const m = new Matrix4()
    const q = new Quaternion()
    const s = new Vector3()
    cities.forEach((c, i) => {
      const k = markerScale(c, d, phase)
      m.compose(positions[i]!, q, s.set(k, k, k))
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5 || e.instanceId === undefined) return
    // Mit Bauwerkzeug: Klick geht an den Planeten weiter (dort wird gebaut)
    if (useUiStore.getState().tool) return
    e.stopPropagation()
    const city = cities[e.instanceId]
    if (city) select({ kind: 'city', id: city.id })
  }

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, cities.length]}
      onClick={onClick}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
      renderOrder={3}
    >
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}
