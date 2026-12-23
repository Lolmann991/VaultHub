import { useMemo } from 'react'
import { Award, Map as MapIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { nextPhase, phaseIndex, REGION_SETTINGS } from '../../game/data/regions'
import { VICTORY } from '../../game/data/victory'
import { regionSupply, worldCovers } from '../../game/regions'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatNumber, formatPercent } from '../common/format'

/**
 * Fortschritt der aktuellen Region: Anteil versorgter Einwohner bis zur nächsten Freischaltung.
 * In der letzten Phase (Welt) der Weg zum Sieg: Einwohner und ausgeleuchtete Fläche.
 */
export function RegionProgress() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const phase = game.regions.phase
  const next = nextPhase(phase)
  const ready = worldCovers(world, phase)
  // Netz und Weltdaten ändern sich selten – nur dann neu rechnen
  const supply = useMemo(
    () => regionSupply(game, world),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.network, world, phase],
  )
  const showDocument = useUiStore((s) => s.showDocument)
  const target = next ? REGION_SETTINGS.unlockShare : VICTORY.supplyShare
  const surface = game.network.derived.satelliteSurface
  const pct = (v: number) => (supply.population > 0 ? v / supply.population : 0)

  return (
    <section className="rounded-xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <MapIcon className="size-4 text-signal" /> {t(`phase.${phase}`)}
        </span>
        <span className="text-xs text-slate-400">{t('region.phaseOf', { n: phaseIndex(phase) + 1 })}</span>
      </div>
      {!ready ? (
        <p className="mt-1 text-xs text-slate-400">{t('region.loading')}</p>
      ) : (
        <>
          <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-emerald-400" style={{ width: `${supply.share * 100}%` }} />
            <div className="absolute inset-y-0 w-0.5 bg-amber-300" style={{ left: `${target * 100}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-xs tabular-nums">
            <span>
              {t('region.supplied', { percent: formatPercent(supply.share) })}
              <span className="text-slate-400">
                {' '}
                · {formatNumber(supply.population)} {t('region.people')}
              </span>
            </span>
            <span className="text-amber-200">{t('region.target', { percent: formatPercent(target) })}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
            {t('region.breakdown', {
              mobile: formatPercent(pct(supply.mobile)),
              internet: formatPercent(pct(supply.internet)),
            })}
          </div>
          {!next && (
            <>
              <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${surface * 100}%` }} />
                <div
                  className="absolute inset-y-0 w-0.5 bg-amber-300"
                  style={{ left: `${VICTORY.surfaceShare * 100}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-xs tabular-nums">
                <span>{t('region.surface', { percent: formatPercent(surface) })}</span>
                <span className="text-amber-200">
                  {t('region.target', { percent: formatPercent(VICTORY.surfaceShare) })}
                </span>
              </div>
            </>
          )}
          <p className="mt-1.5 text-xs text-slate-300">
            {next
              ? t('region.next', { phase: t(`phase.${next}`) })
              : game.victory
                ? t('region.won')
                : t('region.final', {
                    supply: formatPercent(VICTORY.supplyShare),
                    surface: formatPercent(VICTORY.surfaceShare),
                  })}
          </p>
          {game.victory && (
            <button
              type="button"
              onClick={() => showDocument({ kind: 'victory' })}
              className="mt-1 flex items-center gap-1 text-xs text-signal hover:underline"
            >
              <Award className="size-3.5" /> {t('region.certificate')}
            </button>
          )}
        </>
      )}
    </section>
  )
}
