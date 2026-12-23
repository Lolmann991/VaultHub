import { useEffect, useMemo, useRef } from 'react'
import { Line } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry as BG,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MASTS } from '../game/data/network'
import { findEntity, quoteCable } from '../game/network/build'
import type { EntityKind, EntityRef, NetworkState } from '../game/network/types'
import { useGameStore } from '../store/gameStore'
import { useHoverStore } from '../store/hoverStore'
import { useUiStore } from '../store/uiStore'
import { latLonToVector3 } from './coords'
import { circleRing, greatCircle } from './geodesic'
import { globeView } from './globeView'
import { useBuildErrorText } from './useBuildErrorText'

const NETWORK_COLORS = {
  online: '#38bdf8',
  offline: '#f87171',
  building: '#f59e0b',
  node: '#c4b5fd',
  dataCenter: '#f1f5f9',
  home: '#34d399',
  selected: '#fde047',
  coverageOnline: '#38bdf8',
  coverageOther: '#cbd5e1',
} as const

/** Ab diesem Kameraabstand wird das Netz ausgeblendet. */
const VISIBLE_BELOW = 2.2

const MAST_GEOMETRY = new ConeGeometry(0.22, 1, 4).translate(0, 0.5, 0)
const NODE_GEOMETRY = new BoxGeometry(0.55, 0.4, 0.55).translate(0, 0.2, 0)
const DC_GEOMETRY = new BoxGeometry(1.1, 0.55, 0.8).translate(0, 0.275, 0)
/** Ortsnetz (Heiminternet): kleines Haus mit Dach */
const HOME_GEOMETRY = mergeGeometries([
  new BoxGeometry(0.6, 0.35, 0.6).translate(0, 0.175, 0),
  new ConeGeometry(0.5, 0.35, 4).rotateY(Math.PI / 4).translate(0, 0.525, 0),
])!

const UP = new Vector3(0, 1, 0)

interface Placed {
  id: number
  lat: number
  lon: number
  buildDaysLeft: number
}

/** Instanzen eines Gebäudetyps: auf der Oberfläche, senkrecht ausgerichtet, Größe passt sich dem Zoom an. */
function Buildings({
  kind,
  items,
  geometry,
  size,
  colorOf,
  onPick,
}: {
  kind: EntityKind
  items: Placed[]
  geometry: BG
  size: number
  colorOf: (item: Placed) => string
  /** false = Klick nicht behandelt, er geht an die Erde weiter (z. B. Flächenbau über vorhandenen Anlagen) */
  onPick: (ref: EntityRef, e: ThreeEvent<MouseEvent>) => boolean | void
}) {
  const ref = useRef<InstancedMesh>(null)
  const lastDistance = useRef(0)
  const frames = useMemo(
    () =>
      items.map((it) => {
        const pos = latLonToVector3(it.lat, it.lon, 1.0005)
        return { pos, quat: new Quaternion().setFromUnitVectors(UP, pos.clone().normalize()) }
      }),
    [items],
  )

  useEffect(() => {
    lastDistance.current = 0 // Matrizen beim nächsten Frame neu setzen
    const mesh = ref.current
    if (!mesh) return
    const c = new Color()
    items.forEach((it, i) => mesh.setColorAt(i, c.set(colorOf(it))))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [items, colorOf])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const d = globeView.distance
    mesh.visible = d < VISIBLE_BELOW
    if (!mesh.visible || Math.abs(d - lastDistance.current) / d < 0.005) return
    lastDistance.current = d
    const k = (d - 1) * size
    const m = new Matrix4()
    const s = new Vector3(k, k, k)
    frames.forEach((f, i) => mesh.setMatrixAt(i, m.compose(f.pos, f.quat, s)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  })

  if (items.length === 0) return null
  return (
    <instancedMesh
      key={items.length} // Anzahl ändert sich → neu anlegen
      ref={ref}
      args={[geometry, undefined, items.length]}
      onClick={(e) => {
        if (e.delta > 5 || e.instanceId === undefined) return
        const it = items[e.instanceId]
        if (it && onPick({ kind, id: it.id }, e) !== false) e.stopPropagation()
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
      renderOrder={4}
    >
      <meshStandardMaterial roughness={0.6} />
    </instancedMesh>
  )
}

/** Füllfläche aller Funkkreise einer Gruppe als ein Mesh (Dreiecksfächer). */
function coverageFill(circles: Vector3[][], center: Vector3[]): BufferGeometry {
  const pos: number[] = []
  circles.forEach((ring, i) => {
    const c = center[i]!
    for (let j = 0; j < ring.length - 1; j++) {
      const a = ring[j]!
      const b = ring[j + 1]!
      pos.push(c.x, c.y, c.z, a.x, a.y, a.z, b.x, b.y, b.z)
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  return g
}

function ringSegments(circles: Vector3[][]): [number, number, number][] {
  const out: [number, number, number][] = []
  for (const ring of circles) {
    for (let j = 0; j < ring.length - 1; j++) {
      out.push(
        ring[j]!.toArray() as [number, number, number],
        ring[j + 1]!.toArray() as [number, number, number],
      )
    }
  }
  return out
}

function Coverage({ net, emphasize }: { net: NetworkState; emphasize: boolean }) {
  const online = useMemo(() => new Set(net.derived.onlineMasts), [net.derived.onlineMasts])
  const groups = useMemo(() => {
    const make = (masts: NetworkState['masts']) => {
      const rings = masts.map((m) => circleRing(m.lat, m.lon, MASTS[m.generation].radiusKm, 48, 1.0007))
      const centers = masts.map((m) => latLonToVector3(m.lat, m.lon, 1.0007))
      return { fill: coverageFill(rings, centers), lines: ringSegments(rings), count: masts.length }
    }
    return {
      online: make(net.masts.filter((m) => online.has(m.id))),
      other: make(net.masts.filter((m) => !online.has(m.id))),
    }
  }, [net.masts, online])

  useEffect(
    () => () => {
      groups.online.fill.dispose()
      groups.other.fill.dispose()
    },
    [groups],
  )

  const fillOpacity = emphasize ? 0.22 : 0.12
  return (
    <group renderOrder={2}>
      {groups.online.count > 0 && (
        <>
          <mesh geometry={groups.online.fill} renderOrder={2}>
            <meshBasicMaterial
              color={NETWORK_COLORS.coverageOnline}
              transparent
              opacity={fillOpacity}
              depthWrite={false}
            />
          </mesh>
          <Line points={groups.online.lines} segments color={NETWORK_COLORS.coverageOnline} lineWidth={1.5} />
        </>
      )}
      {groups.other.count > 0 && (
        <>
          <mesh geometry={groups.other.fill} renderOrder={2}>
            <meshBasicMaterial
              color={NETWORK_COLORS.coverageOther}
              transparent
              opacity={fillOpacity * 0.7}
              depthWrite={false}
            />
          </mesh>
          <Line
            points={groups.other.lines}
            segments
            color={NETWORK_COLORS.coverageOther}
            lineWidth={1}
            dashed
            dashSize={0.002}
            gapSize={0.0015}
          />
        </>
      )}
    </group>
  )
}

function Cables({ net }: { net: NetworkState }) {
  const lines = useMemo(() => {
    const built: [number, number, number][] = []
    const building: [number, number, number][] = []
    for (const c of net.cables) {
      const a = findEntity(net, c.from)
      const b = findEntity(net, c.to)
      if (!a || !b) continue
      const pts = greatCircle(a, b, Math.max(2, Math.ceil(c.lengthKm / 5)), 1.0012)
      const target = c.buildDaysLeft > 0 ? building : built
      for (let i = 0; i < pts.length - 1; i++) {
        target.push(
          pts[i]!.toArray() as [number, number, number],
          pts[i + 1]!.toArray() as [number, number, number],
        )
      }
    }
    return { built, building }
  }, [net])

  return (
    <>
      {lines.built.length > 0 && (
        <Line points={lines.built} segments color={NETWORK_COLORS.online} lineWidth={2.5} />
      )}
      {lines.building.length > 0 && (
        <Line
          points={lines.building}
          segments
          color={NETWORK_COLORS.building}
          lineWidth={2}
          dashed
          dashSize={0.003}
          gapSize={0.002}
        />
      )}
    </>
  )
}

/** Vorschau unter der Maus: Funkkreis beim Mastbau, Kabel-Linie beim Verbinden. */
function BuildPreview({ net }: { net: NetworkState }) {
  const tool = useUiStore((s) => s.tool)
  const hover = useHoverStore((s) => s.point)
  if (!tool || !hover) return null

  if (tool.kind === 'mast') {
    const ring = circleRing(hover.lat, hover.lon, MASTS[tool.generation].radiusKm, 64, 1.001)
    return (
      <Line
        points={ring}
        color={NETWORK_COLORS.selected}
        lineWidth={2}
        dashed
        dashSize={0.002}
        gapSize={0.0015}
      />
    )
  }
  if (tool.kind === 'area') {
    const ring = circleRing(hover.lat, hover.lon, tool.settings.radiusKm, 96, 1.001)
    return (
      <Line
        points={ring}
        color={NETWORK_COLORS.selected}
        lineWidth={2}
        dashed
        dashSize={0.004}
        gapSize={0.003}
      />
    )
  }
  if (tool.kind === 'cable' && tool.from) {
    const from = findEntity(net, tool.from)
    if (!from) return null
    return (
      <Line
        points={greatCircle(from, hover, 24, 1.0015)}
        color={NETWORK_COLORS.selected}
        lineWidth={2}
        dashed
        dashSize={0.003}
        gapSize={0.002}
      />
    )
  }
  return null
}

/** Das komplette Netz auf dem Planeten. */
export function NetworkLayer() {
  const net = useGameStore((s) => s.game.network)
  const connect = useGameStore((s) => s.connect)
  const selection = useUiStore((s) => s.selection)
  const select = useUiStore((s) => s.select)
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const showToast = useUiStore((s) => s.showToast)
  const networkAppOpen = useUiStore((s) => s.openApp === 'network')
  // In den Ansichten Zufriedenheit/Auslastung stören die Funkkreise die Stadtfarben
  const showCoverage = useUiStore((s) => s.mapView === 'coverage' || s.tool !== null)
  const errorText = useBuildErrorText()
  const online = useMemo(() => new Set(net.derived.onlineMasts), [net.derived.onlineMasts])

  const onlineHomes = useMemo(() => new Set(net.derived.onlineHomes), [net.derived.onlineHomes])
  const isSelected = (kind: EntityKind, id: number) => selection?.kind === kind && selection.id === id
  const mastColor = (m: Placed) =>
    isSelected('mast', m.id)
      ? NETWORK_COLORS.selected
      : m.buildDaysLeft > 0
        ? NETWORK_COLORS.building
        : online.has(m.id)
          ? NETWORK_COLORS.online
          : NETWORK_COLORS.offline
  const homeColor = (h: Placed) =>
    isSelected('home', h.id)
      ? NETWORK_COLORS.selected
      : h.buildDaysLeft > 0
        ? NETWORK_COLORS.building
        : onlineHomes.has(h.id)
          ? NETWORK_COLORS.home
          : NETWORK_COLORS.offline
  const plainColor = (kind: EntityKind, base: string) => (it: Placed) =>
    isSelected(kind, it.id) ? NETWORK_COLORS.selected : it.buildDaysLeft > 0 ? NETWORK_COLORS.building : base

  const onPick = (ref: EntityRef) => {
    // Der Flächenbau-Kreis wird oft über eine vorhandene Anlage gesetzt: Klick an die Erde durchreichen
    if (tool?.kind === 'area') return false
    if (tool?.kind !== 'cable') {
      select(ref)
      return
    }
    if (!tool.from) {
      setTool({ kind: 'cable', from: ref })
      return
    }
    if (tool.from.kind === ref.kind && tool.from.id === ref.id) {
      setTool({ kind: 'cable' })
      return
    }
    const q = quoteCable(net, tool.from, ref)
    if (!q.ok) {
      showToast('error', errorText(q.reason))
      return
    }
    const r = connect(tool.from, ref)
    if (r.ok) setTool({ kind: 'cable' })
    else showToast('error', errorText(r.reason))
  }

  return (
    <group>
      {showCoverage && <Coverage net={net} emphasize={networkAppOpen || tool !== null} />}
      <Cables net={net} />
      <Buildings
        kind="mast"
        items={net.masts}
        geometry={MAST_GEOMETRY}
        size={0.034}
        colorOf={mastColor}
        onPick={onPick}
      />
      <Buildings
        kind="node"
        items={net.nodes}
        geometry={NODE_GEOMETRY}
        size={0.03}
        colorOf={plainColor('node', NETWORK_COLORS.node)}
        onPick={onPick}
      />
      <Buildings
        kind="dataCenter"
        items={net.dataCenters}
        geometry={DC_GEOMETRY}
        size={0.03}
        colorOf={plainColor('dataCenter', NETWORK_COLORS.dataCenter)}
        onPick={onPick}
      />
      <Buildings
        kind="home"
        items={net.homes}
        geometry={HOME_GEOMETRY}
        size={0.03}
        colorOf={homeColor}
        onPick={onPick}
      />
      <BuildPreview net={net} />
    </group>
  )
}
