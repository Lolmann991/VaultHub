import { describe, expect, it } from 'vitest'
import { distanceKm, householdsOf, summarizeState, type City } from '../geo'

const city = (id: number, state: string, population: number): City => ({
  id,
  name: `Stadt ${id}`,
  state,
  lat: 52,
  lon: 9,
  population,
})

describe('summarizeState', () => {
  const cities = [city(1, 'DE-NI', 500_000), city(2, 'DE-NI', 20_000), city(3, 'DE-HB', 600_000)]

  it('zählt nur Städte des Bundeslandes', () => {
    const s = summarizeState(cities, 'DE-NI')
    expect(s.cityCount).toBe(2)
    expect(s.cityPopulation).toBe(520_000)
    expect(s.largestCity?.id).toBe(1)
  })

  it('liefert leere Werte für unbekannte Bundesländer', () => {
    expect(summarizeState(cities, 'DE-XX')).toEqual({ cityCount: 0, cityPopulation: 0, largestCity: null })
  })
})

describe('householdsOf', () => {
  it('rechnet mit 2 Personen pro Haushalt', () => {
    expect(householdsOf({ population: 10_001 })).toBe(5_001)
  })
})

describe('distanceKm', () => {
  it('Hannover–Braunschweig sind etwa 57 km', () => {
    const d = distanceKm({ lat: 52.3705, lon: 9.7332 }, { lat: 52.2659, lon: 10.5267 })
    expect(d).toBeGreaterThan(50)
    expect(d).toBeLessThan(60)
  })

  it('ist 0 für denselben Punkt', () => {
    expect(distanceKm({ lat: 1, lon: 2 }, { lat: 1, lon: 2 })).toBe(0)
  })
})
