import type { TFunction } from 'i18next'
import type { PartnerEffect } from '../../game/data/partners'
import { formatPercent } from './format'

/** Wirkung eines Partners als Text, z. B. „Kabel 20 % günstiger“. */
export function partnerEffectText(t: TFunction, e: PartnerEffect): string {
  const percent = formatPercent(Math.abs(1 - e.factor))
  if (e.kind === 'cost' || e.kind === 'time')
    return t(`partners.effect.${e.kind}`, { target: t(`partners.target.${e.target}`), percent })
  return t(`partners.effect.${e.kind}`, { percent })
}
