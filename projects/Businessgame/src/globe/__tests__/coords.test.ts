import { describe, expect, it } from 'vitest'
import { latLonToVector3, vector3ToLatLon } from '../coords'

describe('Koordinaten', () => {
  it('Nordpol liegt oben', () => {
    const v = latLonToVector3(90, 0)
    expect(v.y).toBeCloseTo(1)
  })

  it.each([
    [52.37, 9.73],
    [-33.9, 151.2],
    [0, -179.5],
    [40.7, -74],
  ])('Hin- und Rückrechnung (%f, %f)', (lat, lon) => {
    const back = vector3ToLatLon(latLonToVector3(lat, lon, 1.5))
    expect(back.lat).toBeCloseTo(lat, 6)
    expect(back.lon).toBeCloseTo(lon, 6)
  })
})
