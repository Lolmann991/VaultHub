import type { TFunction } from 'i18next'
import type { GameMessage } from '../../game/messages'
import { areaName } from './areaName'
import { formatMoney, formatMoneySigned, formatMonth } from './format'

/** Übersetzt eine Spielnachricht. Formatierte Werte (Monat, Geld) werden hier ergänzt. */
export function messageText(t: TFunction, m: GameMessage): string {
  const p = m.params ?? {}
  const extra: Record<string, string> = {}
  if (typeof p.year === 'number' && typeof p.month === 'number')
    extra.monthName = formatMonth(p.year, p.month)
  if (typeof p.net === 'number') extra.netText = formatMoneySigned(p.net)
  if (typeof p.entity === 'string') extra.entityName = t(`entity.${p.entity}`)
  if (typeof p.tech === 'string') extra.techName = t(`homeTech.${p.tech}`)
  if (typeof p.reason === 'string') extra.reasonText = t(`problem.${p.reason}`)
  if (typeof p.research === 'string') extra.researchName = t(`research.tech.${p.research}.name`)
  if (typeof p.amount === 'number') extra.amountText = formatMoney(p.amount)
  if (typeof p.program === 'string') extra.programName = t(`subsidy.program.${p.program}`)
  if (typeof p.rejection === 'string') extra.rejectionText = t(`subsidy.rejection.${p.rejection}`)
  if (typeof p.phase === 'string') extra.phaseName = t(`phase.${p.phase}`)
  if (typeof p.investor === 'string') extra.investorName = t(`investor.${p.investor}.name`)
  if (typeof p.partner === 'string') extra.partnerName = t(`partner.${p.partner}.name`)
  if (typeof p.campaign === 'string') extra.campaignName = t(`marketing.type.${p.campaign}`)
  if (typeof p.area === 'string') extra.areaName = areaName(p.area)
  if (typeof p.country === 'string') extra.countryName = areaName(p.country)
  if (typeof p.modifier === 'string') extra.modifierName = t(`events.modifier.${p.modifier}`)
  if (typeof p.model === 'string') extra.modelName = t(`satellite.model.${p.model}`)
  if (typeof p.broadband === 'number') extra.broadbandText = formatMoney(p.broadband)
  if (typeof p.mobile === 'number') extra.mobileText = formatMoney(p.mobile)
  // Ergebnis-Varianten (z. B. Auktion gewonnen/verloren) als Unterschlüssel
  const key = typeof p.result === 'string' ? `${m.key}.${p.result}` : m.key
  return t(`messages.${key}`, { ...p, ...extra })
}
