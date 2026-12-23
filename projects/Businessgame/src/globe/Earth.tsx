import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { isCityUnlocked } from '../game/data/regions'
import { useGameStore } from '../store/gameStore'
import { useHoverStore } from '../store/hoverStore'
import { useUiStore } from '../store/uiStore'
import { formatMoney } from '../ui/common/format'
import { useBuildErrorText } from './useBuildErrorText'
import { vector3ToLatLon } from './coords'
import type { GeoData } from './geoData'
import { drawGermanyTexture, drawWorldTexture, GERMANY_BOX, type AbroadShading } from './mapTexture'
import { pickRegion } from './picking'

const D2R = Math.PI / 180
/** Ab so vielen Pixeln Mausbewegung gilt ein Klick als Drehen und wählt nichts aus. */
const DRAG_THRESHOLD_PX = 5

function makeTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Der Planet: Kugel mit Welt-Textur plus hochauflösendes Detailstück für Deutschland. */
export function Earth({ data }: { data: GeoData }) {
  const select = useUiStore((s) => s.select)
  const tool = useUiStore((s) => s.tool)
  const showToast = useUiStore((s) => s.showToast)
  const place = useGameStore((s) => s.place)
  const launchSatellite = useGameStore((s) => s.launchSatellite)
  const buildAreaAt = useGameStore((s) => s.buildArea)
  const { t } = useTranslation()
  const errorText = useBuildErrorText()
  const phase = useGameStore((s) => s.game.regions.phase)
  // Auslandsausbau in 10-%-Schritten, damit die große Textur nicht täglich neu gezeichnet wird
  const abroadKey = useGameStore((s) =>
    s.game.network.abroad.map((c) => `${c.iso}:${Math.floor(c.progress * 10)}:${c.paused ? 1 : 0}`).join(','),
  )
  const worldTexture = useMemo(() => {
    const shading: AbroadShading = {}
    for (const part of abroadKey ? abroadKey.split(',') : []) {
      const [iso, step, paused] = part.split(':')
      shading[iso!] = { progress: Number(step) / 10, paused: paused === '1' }
    }
    return makeTexture(drawWorldTexture(data, phase, shading))
  }, [data, phase, abroadKey])
  const germanyTexture = useMemo(() => makeTexture(drawGermanyTexture(data, phase)), [data, phase])
  const box = GERMANY_BOX

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > DRAG_THRESHOLD_PX) return
    e.stopPropagation()
    const { lat, lon } = vector3ToLatLon(e.point)
    const region = pickRegion(data, lat, lon)
    if (!tool) {
      select(region)
      return
    }
    if (tool.kind === 'cable') {
      showToast('info', errorText('needEntity'))
      return
    }
    // Flächenbau: nur Städte in freigeschalteten Regionen werden geplant, der Kreis darf über Grenzen reichen
    if (tool.kind === 'area') {
      const r = buildAreaAt({ lat, lon }, tool.settings)
      if (!r.ok) showToast('error', errorText(r.reason))
      else showToast('success', t('area.built', { ...r, cost: formatMoney(r.cost) }))
      return
    }
    // Satelliten dürfen überall stehen (auch über dem Meer); versorgt werden nur spielbare Städte
    if (tool.kind === 'satellite') {
      const r = launchSatellite({ lat, lon }, tool.model)
      if (!r.ok) showToast('error', errorText(r.reason))
      else if (r.id !== undefined) select({ kind: 'satellite', id: r.id })
      return
    }
    // Bauen nur in freigeschalteten Regionen (Bundesland in Deutschland, sonst Land per ISO-Code)
    const area =
      region?.kind === 'state'
        ? region.id
        : region?.kind === 'country'
          ? data.countries.find((c) => c.properties.id === region.id)?.properties.iso2
          : undefined
    if (!area || !isCityUnlocked({ state: area }, phase)) {
      showToast('error', errorText('outsideRegion'))
      return
    }
    const r = place(tool.kind, { lat, lon }, tool.kind === 'mast' ? tool.generation : undefined)
    if (!r.ok) showToast('error', errorText(r.reason))
    else if (r.id !== undefined) select({ kind: tool.kind, id: r.id })
  }

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!tool) return
    useHoverStore.setState({ point: vector3ToLatLon(e.point) })
  }

  return (
    <group>
      <mesh
        onClick={onClick}
        onPointerMove={onPointerMove}
        onPointerOut={() => useHoverStore.setState({ point: null })}
      >
        <sphereGeometry args={[1, 128, 64]} />
        <meshStandardMaterial map={worldTexture} roughness={0.95} metalness={0} />
      </mesh>
      <mesh renderOrder={1}>
        <sphereGeometry
          args={[
            1.0004,
            64,
            64,
            (box.lonMin + 180) * D2R,
            (box.lonMax - box.lonMin) * D2R,
            (90 - box.latMax) * D2R,
            (box.latMax - box.latMin) * D2R,
          ]}
        />
        <meshStandardMaterial
          map={germanyTexture}
          transparent
          depthWrite={false}
          roughness={0.95}
          polygonOffset
          polygonOffsetFactor={-2}
        />
      </mesh>
    </group>
  )
}
