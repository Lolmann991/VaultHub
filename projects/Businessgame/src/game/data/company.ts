/** Firmenname: frei wählbar, aber fiktiv (wie die Partnerfirmen, konzept/02-spielfunktionen.md Abschnitt 8.2). */
export const DEFAULT_COMPANY_NAME = 'Leinewelle Telekom'
export const COMPANY_NAME_MAX_LENGTH = 32

/** Vorschläge für den Start (fiktiv, mit Bezug zu Niedersachsen) */
export const COMPANY_NAME_SUGGESTIONS = [
  'Leinewelle Telekom',
  'Weserfunk',
  'Heidenetz',
  'Harzlink',
  'Nordwind Kommunikation',
  'Elbfunk & Co.',
  'Deichnetz',
  'Steinhuder Signal',
] as const

/** Leerzeichen kürzen, Länge begrenzen, leerer Name → Standardname. */
export function cleanCompanyName(name: string): string {
  const trimmed = name.replace(/\s+/g, ' ').trim().slice(0, COMPANY_NAME_MAX_LENGTH).trim()
  return trimmed || DEFAULT_COMPANY_NAME
}
