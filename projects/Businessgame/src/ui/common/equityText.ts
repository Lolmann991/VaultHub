import type { TFunction } from 'i18next'
import { EQUITY } from '../../game/data/equity'
import { formatMoney, formatPercent } from './format'

/** Fehlermeldung zu einer Kapitalmaßnahme (Sperrfrist mit Resttagen). */
export function equityErrorText(
  t: TFunction,
  error: string,
  day: number,
  lastRoundDay: number | null,
  /** Mindest-Firmenwert für die Meldung „value“ (Standard: Börsengang) */
  minValue: number = EQUITY.ipoMinValue,
): string {
  const days = lastRoundDay === null ? 0 : Math.max(0, lastRoundDay + EQUITY.roundCooldownDays - day)
  return t(`stock.error.${error}`, {
    days,
    minValue: formatMoney(minValue),
    minOwn: formatPercent(EQUITY.minOwnShare),
  })
}
