import { useState } from 'react'
import { FileSignature, FileText, Handshake } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../../game/calendar'
import { PARTNER_SETTINGS, PARTNERS, type PartnerSpec } from '../../../game/data/partners'
import { cancelQuote, partnerSlots, signBlocker } from '../../../game/partners'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatDate, formatMoney } from '../../common/format'
import { partnerEffectText } from '../../common/partnerText'
import { Section } from './LoansTab'

/** Partner-App: Plätze, laufende Verträge, Angebote der Partnerfirmen. */
export function PartnersApp() {
  const { t } = useTranslation()
  const contracts = useGameStore((s) => s.game.partners.contracts)
  const phase = useGameStore((s) => s.game.regions.phase)
  const slots = partnerSlots(phase)
  const fees = contracts.reduce(
    (s, c) => s + (PARTNERS.find((p) => p.id === c.partnerId)?.monthlyFee ?? 0),
    0,
  )
  const active = PARTNERS.filter((p) => contracts.some((c) => c.partnerId === p.id))
  const offers = PARTNERS.filter((p) => !contracts.some((c) => c.partnerId === p.id))

  return (
    <div className="space-y-5">
      <Section title={t('partners.slots')}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-semibold tabular-nums">
            {contracts.length} / {slots}
          </span>
          <span className="text-sm text-slate-300 tabular-nums">
            {t('partners.fees', { money: formatMoney(fees) })}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {t('partners.slotsHelp', { months: PARTNER_SETTINGS.minMonths })}
        </p>
      </Section>
      <Section title={t('partners.active')}>
        {active.length === 0 ? (
          <p className="text-sm text-slate-400">{t('partners.none')}</p>
        ) : (
          <ul className="space-y-2">
            {active.map((p) => (
              <PartnerCard key={p.id} spec={p} />
            ))}
          </ul>
        )}
      </Section>
      <Section title={t('partners.offers')}>
        <ul className="space-y-2">
          {offers.map((p) => (
            <PartnerCard key={p.id} spec={p} />
          ))}
        </ul>
      </Section>
    </div>
  )
}

function PartnerCard({ spec }: { spec: PartnerSpec }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const cancel = useGameStore((s) => s.cancelPartner)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const [confirm, setConfirm] = useState(false)
  const contract = game.partners.contracts.find((c) => c.partnerId === spec.id)
  const blocker = contract ? null : signBlocker(game, spec)
  const quote = contract ? cancelQuote(game, spec.id) : null

  return (
    <li
      className={`rounded-lg border p-2.5 text-sm ${
        contract ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-white/10 bg-white/5'
      } ${blocker === 'phase' || blocker === 'needsSatellites' ? 'opacity-60' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <Handshake className="size-4 text-amber-300" /> {t(`partner.${spec.id}.name`)}
        </span>
        <span className="text-xs text-slate-300 tabular-nums">
          {t('partners.perMonth', { money: formatMoney(spec.monthlyFee) })}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-slate-400">{t(`partner.${spec.id}.desc`)}</p>
      <ul className="mt-1 list-inside list-disc text-xs text-emerald-200">
        {spec.effects.map((e, i) => (
          <li key={i}>{partnerEffectText(t, e)}</li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        {contract ? (
          <>
            <span className="text-slate-400">
              {t('partners.since', { date: formatDate(dayToDate(contract.sinceDay)) })}
            </span>
            <span className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => showDocument({ kind: 'partner', id: spec.id })}
                className="flex items-center gap-1 text-signal hover:underline"
              >
                <FileText className="size-3.5" /> {t('partners.contract')}
              </button>
              <button
                type="button"
                onMouseLeave={() => setConfirm(false)}
                onClick={() => {
                  if (!confirm) return setConfirm(true)
                  const r = cancel(spec.id)
                  if (!r.ok) showToast('error', t(`partners.error.${r.error}`))
                  else showToast('info', t('partners.cancelled', { partner: t(`partner.${spec.id}.name`) }))
                }}
                title={
                  quote && quote.penalty > 0
                    ? t('partners.penaltyHint', {
                        money: formatMoney(quote.penalty),
                        months: quote.monthsLeft,
                      })
                    : undefined
                }
                className={confirm ? 'font-semibold text-red-400' : 'text-slate-400 hover:text-red-300'}
              >
                {confirm
                  ? quote && quote.penalty > 0
                    ? t('partners.confirmPenalty', { money: formatMoney(quote.penalty) })
                    : t('partners.confirmCancel')
                  : t('partners.cancel')}
              </button>
            </span>
          </>
        ) : (
          <>
            <span className="text-amber-200">
              {blocker && t(`partners.error.${blocker}`, { phase: t(`phase.${spec.minPhase}`) })}
            </span>
            <button
              type="button"
              disabled={blocker !== null}
              onClick={() => showDocument({ kind: 'partner', id: spec.id })}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
            >
              <FileSignature className="size-3.5" /> {t('partners.viewContract')}
            </button>
          </>
        )}
      </div>
    </li>
  )
}
