import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BackSide, type ShaderMaterial } from 'three'
import { globeView } from './globeView'

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`

const fragmentShader = /* glsl */ `
  uniform float uStrength;
  varying vec3 vNormal;
  void main() {
    float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
    gl_FragColor = vec4(0.35, 0.7, 1.0, 1.0) * intensity * uStrength;
  }`

/** Leichter blauer Schein um den Planeten (Fresnel-Shader auf der Rückseite einer größeren Kugel). */
export function Atmosphere() {
  const ref = useRef<ShaderMaterial>(null)

  useFrame(() => {
    const uniform = ref.current?.uniforms.uStrength
    // Nah an der Oberfläche ausblenden, sonst überdeckt der Schein die Karte
    if (uniform) uniform.value = Math.min(1, Math.max(0, (globeView.distance - 1.3) / 0.8))
  })

  return (
    <mesh scale={1.15}>
      <sphereGeometry args={[1, 64, 32]} />
      <shaderMaterial
        ref={ref}
        uniforms={{ uStrength: { value: 1 } }}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        side={BackSide}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}
