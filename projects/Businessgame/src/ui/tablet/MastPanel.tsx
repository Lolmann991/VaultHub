import { useState } from 'react'
import { ArrowUpCircle, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MAST_GENERATIONS, MASTS, type MastGeneration } from '../../game/data/network'
import { quoteMastUpgrade } from '../../game/network/build'
import { coverCity } from '../../game/network/coverage'
import { mastCapacity } from '../../game/network/tech'
import type { Mast } from '../../game/network/types'
import { useBuildErrorText } from '../../globe/useBuildErrorText'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatNumber } from '../common/format'
import { InfoRow } from './InfoRow'

/** Kennzahlen eines Masts und Aufrüstung auf eine höhere Generation. */
export function MastRows({ mast }: { mast: Mast }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const cities = useGameStore((s) => s.world.cities)
  const spec = MASTS[mast.generation]
  const people = cities.reduce((sum, c) => sum + c.population * coverCity(c, [mast]).fraction, 0)
  return (
    <>
      <InfoRow label={t('entityInfo.generation')} value={mast.generation} />
      <InfoRow label={t('entityInfo.radius')} value={`${spec.radiusKm} km`} />
      <InfoRow label={t('entityInfo.capacity')} value={formatNumber(mastCapacity(net, mast.generation))} />
      <InfoRow label={t('entityInfo.people')} value={formatNumber(Math.round(people))} />
      <InfoRow
        label={t('entityInfo.maintenance')}
        value={formatMoney(spec.maintenance * net.tech.maintenance)}
      />
      {mast.upgrade ? (
        <p className="mt-2 rounded-lg bg-amber-400/15 px-2.5 py-1.5 text-xs text-amber-200">
          {t('mast.upgradeRunning', { generation: mast.upgrade.generation, days: mast.upgrade.daysLeft })}
        </p>
      ) : (
        mast.buildDaysLeft <= 0 &&
        mast.generation !== '5G' && <MastUpgradeForm mast={mast} key={mast.generation} />
      )}
    </>
  )
}

function MastUpgradeForm({ mast }: { mast: Mast }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const money = useGameStore((s) => s.game.money)
  const upgrade = useGameStore((s) => s.upgradeMast)
  const showToast = useUiStore((s) => s.showToast)
  const errorText = useBuildErrorText()
  const higher = MAST_GENERATIONS.slice(MAST_GENERATIONS.indexOf(mast.generation) + 1)
  const firstUnlocked = higher.find((g) => net.tech.mastGenerations.includes(g))
  const [target, setTarget] = useState<MastGeneration>(firstUnlocked ?? higher[0]!)
  const q = quoteMastUpgrade(net, mast.id, target)
  const spec = MASTS[target]
  return (
    <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-2.5">
      <div className="mb-1.5 text-xs font-semibold text-slate-300">{t('mast.upgradeTitle')}</div>
      <div className="mb-2 flex gap-1">
        {higher.map((g) => {
          const available = net.tech.mastGenerations.includes(g)
          return (
            <button
              key={g}
              type="button"
              disabled={!available}
              aria-pressed={target === g}
              title={available ? undefined : t('network.mastLocked')}
              onClick={() => setTarget(g)}
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs disabled:opacity-40 ${
                target === g
                  ? 'border-signal bg-signal/20 text-signal'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              {!available && <Lock className="size-3" />}
              {g}
            </button>
          )
        })}
      </div>
      {q.ok ? (
        <>
          <p className="text-[11px] text-slate-400">
            {t('mast.upgradeEffect', {
              radius: spec.radiusKm,
              capacity: formatNumber(mastCapacity(net, target)),
            })}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="tabular-nums text-slate-300">
              {formatMoney(q.cost)} · {t('home.days', { days: q.buildDays })}
            </span>
            <button
              type="button"
              disabled={money < q.cost}
              onClick={() => {
                const r = upgrade(mast.id, target)
                if (!r.ok) showToast('error', errorText(r.reason))
                else showToast('success', t('mast.upgradeStarted', { generation: target }))
              }}
              className="flex items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
            >
              <ArrowUpCircle className="size-3.5" /> {t('mast.upgrade')}
            </button>
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-400">{errorText(q.reason)}</p>
      )}
    </div>
  )
}
