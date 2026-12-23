import { useGeoStore } from '../../store/geoStore'

/**
 * Anzeigename eines Gebiets: Bundesland-Code („DE-NI“) oder ISO-Ländercode („FR“), aus den Geodaten.
 * Fällt auf den Code zurück, solange die Karte noch lädt.
 */
export function areaName(code: string): string {
  const data = useGeoStore.getState().data
  if (!data) return code
  if (code.length > 2) return data.states.find((s) => s.properties.id === code)?.properties.name ?? code
  return data.countries.find((c) => c.properties.iso2 === code)?.properties.name ?? code
}
