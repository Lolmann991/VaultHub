import { HandCoins } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { grantEligibility, openGrant } from '../../game/banking/subsidies'
import { SUBSIDIES, SUBSIDY_PROGRAMS } from '../../game/data/finance'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatPercent } from '../common/format'
import { GrantDetail } from './apps/SubsidiesTab'

/** Kartenauskunft einer Stadt: Förderung beantragen oder Stand des Antrags sehen. */
export function SubsidyBox({ cityId }: { cityId: number }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const apply = useGameStore((s) => s.applyForGrant)
  const showToast = useUiStore((s) => s.showToast)

  const rows = SUBSIDY_PROGRAMS.map((program) => {
    const open = openGrant(game.finance, program, cityId)
    const problem = open ? null : grantEligibility(game, world, program, cityId)
    return { program, open, problem }
  })
  // Großstädte und gesperrte Regionen: kein Förderkasten
  if (rows.every((r) => r.problem === 'tooLarge' || r.problem === 'locked')) return null

  return (
    <div className="mt-3 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-2.5 text-xs">
      <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-200">
        <HandCoins className="size-3.5" /> {t('subsidy.title')}
      </div>
      {rows.map(({ program, open, problem }) => {
        const spec = SUBSIDIES.programs[program]
        return (
          <div key={program} className="flex items-center justify-between gap-2 py-0.5">
            <div className="min-w-0">
              <div className="text-slate-200">{t(`subsidy.program.${program}`)}</div>
              <div className="text-slate-400">
                {open ? (
                  <GrantDetail grant={open} />
                ) : problem ? (
                  t(`subsidy.problem.${problem}`, { max: SUBSIDIES.maxOpenPerProgram })
                ) : (
                  t('subsidy.terms', { share: formatPercent(spec.share), max: formatMoney(spec.maxPerCity) })
                )}
              </div>
            </div>
            {!open && !problem && (
              <button
                type="button"
                onClick={() => {
                  const r = apply(program, cityId)
                  if (!r.ok)
                    showToast('error', t(`subsidy.problem.${r.error}`, { max: SUBSIDIES.maxOpenPerProgram }))
                  else showToast('success', t('subsidy.applied', { days: SUBSIDIES.decisionDays }))
                }}
                className="shrink-0 rounded-lg bg-emerald-500/80 px-2.5 py-1 font-semibold text-tablet hover:brightness-110"
              >
                {t('subsidy.apply')}
              </button>
            )}
          </div>
        )
      })}
      {rows.some((r) => r.open?.status === 'approved') && (
        <p className="mt-1 text-slate-400">{t('subsidy.howToUse')}</p>
      )}
    </div>
  )
}
