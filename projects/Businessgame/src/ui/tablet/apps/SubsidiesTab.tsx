import { FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { remainingBudget } from '../../../game/banking/subsidies'
import type { SubsidyGrant } from '../../../game/banking/types'
import { dayToDate } from '../../../game/calendar'
import { SUBSIDIES, SUBSIDY_PROGRAMS } from '../../../game/data/finance'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatDate, formatMoney, formatNumber, formatPercent } from '../../common/format'
import { Section } from './LoansTab'

const STATUS_STYLE: Record<SubsidyGrant['status'], string> = {
  pending: 'bg-sky-400/15 text-sky-300',
  approved: 'bg-emerald-400/15 text-emerald-300',
  used: 'bg-white/10 text-slate-300',
  rejected: 'bg-red-400/15 text-red-300',
  expired: 'bg-white/5 text-slate-500',
}

/** Finanz-App, Reiter „Förderung“: Programme mit Fördertopf und alle Anträge/Bescheide. */
export function SubsidiesTab() {
  const { t } = useTranslation()
  const finance = useGameStore((s) => s.game.finance)
  const grants = [...finance.grants].reverse()

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-300">
        {t('subsidy.intro', {
          population: formatNumber(SUBSIDIES.maxPopulation),
          days: SUBSIDIES.decisionDays,
        })}
      </p>
      <Section title={t('subsidy.programs', { year: finance.subsidyYear })}>
        <div className="grid grid-cols-2 gap-2">
          {SUBSIDY_PROGRAMS.map((p) => {
            const spec = SUBSIDIES.programs[p]
            const left = remainingBudget(finance, p)
            return (
              <div key={p} className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs">
                <div className="text-sm font-semibold">{t(`subsidy.program.${p}`)}</div>
                <p className="mt-0.5 text-slate-400">{t(`subsidy.programDesc.${p}`)}</p>
                <p className="mt-1 text-slate-300">
                  {t('subsidy.terms', {
                    share: formatPercent(spec.share),
                    max: formatMoney(spec.maxPerCity),
                  })}
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${(left / spec.yearlyBudget) * 100}%` }}
                  />
                </div>
                <div className="mt-0.5 text-slate-400 tabular-nums">
                  {t('subsidy.budgetLeft', {
                    left: formatMoney(left),
                    total: formatMoney(spec.yearlyBudget),
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </Section>
      <Section title={t('subsidy.grants')}>
        {grants.length === 0 ? (
          <p className="text-sm text-slate-400">{t('subsidy.noGrants')}</p>
        ) : (
          <ul className="divide-y divide-white/5 text-sm">
            {grants.map((g) => (
              <GrantRow key={g.id} grant={g} />
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

function GrantRow({ grant }: { grant: SubsidyGrant }) {
  const { t } = useTranslation()
  const city = useGameStore((s) => s.world.cities.find((c) => c.id === grant.cityId))
  const showDocument = useUiStore((s) => s.showDocument)
  const select = useUiStore((s) => s.select)
  return (
    <li className="flex items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className="font-semibold hover:underline"
          onClick={() => select({ kind: 'city', id: grant.cityId })}
        >
          {city?.name ?? '?'}
        </button>{' '}
        <span className="text-xs text-slate-400">· {t(`subsidy.program.${grant.program}`)}</span>
        <div className="text-xs text-slate-400">
          <GrantDetail grant={grant} />
        </div>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_STYLE[grant.status]}`}>
        {t(`subsidy.status.${grant.status}`)}
      </span>
      {grant.status !== 'pending' && (
        <button
          type="button"
          title={t('subsidy.notice')}
          aria-label={t('subsidy.notice')}
          onClick={() => showDocument({ kind: 'grant', id: grant.id })}
          className="rounded-md p-1 text-slate-300 hover:bg-white/10"
        >
          <FileText className="size-4" />
        </button>
      )}
    </li>
  )
}

/** Kurzinfo zum Stand eines Antrags (Liste und Kartenauskunft). */
export function GrantDetail({ grant }: { grant: SubsidyGrant }) {
  const { t } = useTranslation()
  switch (grant.status) {
    case 'pending':
      return <>{t('subsidy.detail.pending', { date: formatDate(dayToDate(grant.decisionDay)) })}</>
    case 'approved':
      return (
        <>
          {t('subsidy.detail.approved', {
            date: formatDate(dayToDate(grant.expiresDay ?? grant.decisionDay)),
          })}
        </>
      )
    case 'used':
      return <>{t('subsidy.detail.used', { money: formatMoney(grant.paid) })}</>
    case 'rejected':
      return <>{t(`subsidy.rejection.${grant.rejection ?? 'notEligible'}`)}</>
    case 'expired':
      return <>{t('subsidy.detail.expired')}</>
  }
}
