import { useEffect } from 'react'
import { Stars } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { START_VIEW } from '../game/data/regions'
import { useGeoStore } from '../store/geoStore'
import { useUiStore } from '../store/uiStore'
import { Atmosphere } from './Atmosphere'
import { Borders } from './Borders'
import { CameraRig } from './CameraRig'
import { CityMarkers } from './CityMarkers'
import { latLonToVector3 } from './coords'
import { Earth } from './Earth'
import { GlobeLabels } from './GlobeLabels'
import { globeView } from './globeView'
import { NetworkLayer } from './NetworkLayer'
import { SatelliteLayer } from './SatelliteLayer'

const startPosition = latLonToVector3(START_VIEW.lat, START_VIEW.lon, 2.6).toArray()

/** Der 3D-Planet mit allen Ebenen, plus DOM-Beschriftungen darüber. */
export default function GlobeScene() {
  const data = useGeoStore((s) => s.data)
  const select = useUiStore((s) => s.select)
  const setTool = useUiStore((s) => s.setTool)
  const hasTool = useUiStore((s) => s.tool !== null)

  // Beim ersten Laden auf die Startregion zufliegen
  useEffect(() => {
    if (data) globeView.flyTo = { ...START_VIEW, distance: 1.18 }
  }, [data])

  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{ position: startPosition, fov: 40, near: 0.001, far: 200 }}
        dpr={[1, 2]}
        onPointerMissed={() => select(null)}
        onContextMenu={(e) => {
          // Rechtsklick bricht das Bauwerkzeug ab
          if (!hasTool) return
          e.preventDefault()
          setTool(null)
        }}
        style={{ cursor: hasTool ? 'crosshair' : undefined }}
      >
        <color attach="background" args={['#05070d']} />
        <ambientLight intensity={0.85} />
        <Stars radius={60} depth={40} count={4000} factor={3} saturation={0} fade speed={0} />
        <CameraRig />
        {data && (
          <>
            <Earth data={data} />
            <Borders data={data} />
            <CityMarkers cities={data.cities} />
            <NetworkLayer />
            <SatelliteLayer />
          </>
        )}
        <Atmosphere />
      </Canvas>
      {data && <GlobeLabels data={data} />}
    </div>
  )
}
