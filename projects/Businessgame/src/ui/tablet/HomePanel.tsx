import { useState } from 'react'
import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HOME_DEGREES, HOME_TECH, HOME_TECH_ORDER, type HomeTech } from '../../game/data/home'
import { dataCenterLevel, MAX_DATA_CENTER_LEVEL } from '../../game/data/network'
import { expectedSubsidy } from '../../game/banking/subsidies'
import { cityCustomers } from '../../game/customers/types'
import { totalHomeCustomers } from '../../game/home/demand'
import { totalMobileCustomers } from '../../game/mobile/demand'
import { quoteDataCenterUpgrade } from '../../game/network/build'
import { homeAreaOfCity, quoteHome } from '../../game/network/homeBuild'
import type { DataCenter, HomeArea } from '../../game/network/types'
import { useBuildErrorText } from '../../globe/useBuildErrorText'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatNumber, formatPercent } from '../common/format'
import { ProblemTags, SatisfactionValue, UtilizationValue } from './apps/CustomerParts'
import { InfoRow } from './InfoRow'

/** Ausbau oder Upgrade des Heiminternets einer Stadt: Technik und Ausbaugrad wählen, Kosten sehen, bauen. */
export function HomeBuildForm({ cityId }: { cityId: number }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const world = useGameStore((s) => s.world)
  const money = useGameStore((s) => s.game.money)
  const game = useGameStore((s) => s.game)
  const build = useGameStore((s) => s.buildHome)
  const showToast = useUiStore((s) => s.showToast)
  const select = useUiStore((s) => s.select)
  const errorText = useBuildErrorText()
  const existing = homeAreaOfCity(net, cityId)
  const [tech, setTech] = useState<HomeTech>(existing?.technology ?? 'dsl')
  const firstDegree = HOME_DEGREES.find((d) => d > (existing?.degree ?? 0)) ?? 1
  const [degree, setDegree] = useState<number>(existing ? firstDegree : 0.5)

  if (existing && (existing.buildDaysLeft > 0 || existing.upgrade)) return null
  const q = quoteHome(net, world, cityId, tech, degree)
  const hasGrant = game.finance.grants.some(
    (g) => g.program === 'broadband' && g.cityId === cityId && g.status === 'approved',
  )
  const subsidy = q.ok && hasGrant ? expectedSubsidy(game, 'broadband', q.quote.cost) : 0

  return (
    <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-2.5">
      <div className="mb-1.5 text-xs font-semibold text-slate-300">
        {existing ? t('home.upgradeTitle') : t('home.buildTitle')}
      </div>
      <div className="mb-1 text-[11px] text-slate-400">{t('home.technology')}</div>
      <div className="mb-2 flex flex-wrap gap-1">
        {HOME_TECH_ORDER.map((tk) => {
          const spec = HOME_TECH[tk]
          const available = net.tech.homeTechs.includes(tk)
          const disabled =
            !available ||
            (existing && HOME_TECH_ORDER.indexOf(tk) < HOME_TECH_ORDER.indexOf(existing.technology))
          return (
            <button
              key={tk}
              type="button"
              disabled={disabled}
              aria-pressed={tech === tk}
              title={available ? `${spec.speedMbit} Mbit/s` : t('home.locked')}
              onClick={() => setTech(tk)}
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs disabled:opacity-40 ${
                tech === tk
                  ? 'border-signal bg-signal/20 text-signal'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              {!available && <Lock className="size-3" />}
              {t(`homeTech.${tk}`)}
            </button>
          )
        })}
      </div>
      <div className="mb-1 text-[11px] text-slate-400">{t('home.degree')}</div>
      <div className="mb-2 flex gap-1">
        {HOME_DEGREES.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={degree === d}
            disabled={existing && d < existing.degree}
            onClick={() => setDegree(d)}
            className={`rounded-md border px-2 py-1 text-xs tabular-nums disabled:opacity-40 ${
              degree === d
                ? 'border-signal bg-signal/20 text-signal'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            {formatPercent(d)}
          </button>
        ))}
      </div>
      {q.ok ? (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400 tabular-nums">
            {formatMoney(q.quote.cost)} · {t('home.days', { days: q.quote.buildDays })}
            {subsidy > 0 && (
              <span className="block text-emerald-300">
                {t('subsidy.expected', { money: formatMoney(subsidy) })}
              </span>
            )}
          </span>
          <button
            type="button"
            disabled={money < q.quote.cost}
            onClick={() => {
              const r = build(cityId, tech, degree)
              if (!r.ok) return showToast('error', errorText(r.reason))
              showToast('success', t(existing ? 'home.upgradeStarted' : 'home.buildStarted'))
              if (r.id !== undefined) select({ kind: 'home', id: r.id })
            }}
            className="rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
          >
            {existing ? t('home.upgrade') : t('home.build')}
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-400">{errorText(q.reason)}</p>
      )}
    </div>
  )
}

/** Kennzahlen eines Ortsnetzes. */
export function HomeAreaRows({ area }: { area: HomeArea }) {
  const { t } = useTranslation()
  const home = useGameStore((s) => s.game.home)
  const tech = useGameStore((s) => s.game.network.tech)
  const status = home.cities[area.cityId]
  const spec = HOME_TECH[area.technology]
  return (
    <>
      <InfoRow
        label={t('home.technology')}
        value={`${t(`homeTech.${area.technology}`)} (${spec.speedMbit} Mbit/s)`}
      />
      <InfoRow
        label={t('home.connected')}
        value={`${formatNumber(area.households * area.degree)} (${formatPercent(area.degree)})`}
      />
      <InfoRow label={t('home.customers')} value={formatNumber(cityCustomers(home.customers, area.cityId))} />
      {status && (
        <>
          <InfoRow
            label={t('info.satisfaction')}
            value={<SatisfactionValue value={status.satisfaction.total} />}
          />
          <InfoRow label={t('info.problems')} value={<ProblemTags satisfaction={status.satisfaction} />} />
        </>
      )}
      <InfoRow
        label={t('entityInfo.maintenance')}
        value={formatMoney(spec.maintenancePerHousehold * area.households * area.degree * tech.maintenance)}
      />
      <InfoRow
        label={t('home.lineCost')}
        value={`${formatMoney(spec.lineCostPerCustomer)} / ${t('home.perCustomer')}`}
      />
      {area.upgrade && (
        <p className="mt-2 rounded-lg bg-amber-400/15 px-2.5 py-1.5 text-xs text-amber-200">
          {t('home.upgradeRunning', {
            tech: t(`homeTech.${area.upgrade.technology}`),
            percent: Math.round(area.upgrade.degree * 100),
            days: area.upgrade.daysLeft,
          })}
        </p>
      )}
    </>
  )
}

/** Kennzahlen und Ausbau eines Rechenzentrums. */
export function DataCenterRows({ dc }: { dc: DataCenter }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const mobile = useGameStore((s) => s.game.mobile)
  const home = useGameStore((s) => s.game.home)
  const money = useGameStore((s) => s.game.money)
  const upgrade = useGameStore((s) => s.upgradeDataCenter)
  const showToast = useUiStore((s) => s.showToast)
  const errorText = useBuildErrorText()
  const level = dataCenterLevel(dc.level)
  const customers = totalMobileCustomers(mobile) + totalHomeCustomers(home)
  const capacity = net.derived.dataCenterCapacity
  const q = quoteDataCenterUpgrade(net, dc.id)
  return (
    <>
      <InfoRow label={t('entityInfo.level')} value={`${dc.level} / ${MAX_DATA_CENTER_LEVEL}`} />
      <InfoRow label={t('entityInfo.ports')} value={formatNumber(level.capacity)} />
      <InfoRow
        label={t('entityInfo.allCustomers')}
        value={`${formatNumber(customers)} / ${formatNumber(capacity)}`}
      />
      {capacity > 0 && (
        <InfoRow label={t('info.utilization')} value={<UtilizationValue value={customers / capacity} />} />
      )}
      <InfoRow
        label={t('entityInfo.maintenance')}
        value={formatMoney(level.maintenance * net.tech.maintenance)}
      />
      {dc.upgradeDaysLeft > 0 ? (
        <p className="mt-2 rounded-lg bg-amber-400/15 px-2.5 py-1.5 text-xs text-amber-200">
          {t('entityInfo.upgradeRunning', { level: dc.level + 1, days: dc.upgradeDaysLeft })}
        </p>
      ) : q.ok ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">
            {t('entityInfo.upgradeTo', {
              level: q.level,
              capacity: formatNumber(dataCenterLevel(q.level).capacity),
            })}
            <br />
            <span className="tabular-nums">
              {formatMoney(q.cost)} · {t('home.days', { days: q.buildDays })}
            </span>
          </span>
          <button
            type="button"
            disabled={money < q.cost}
            onClick={() => {
              const r = upgrade(dc.id)
              if (!r.ok) showToast('error', errorText(r.reason))
            }}
            className="rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
          >
            {t('entityInfo.upgrade')}
          </button>
        </div>
      ) : (
        (q.reason === 'maxLevel' || q.reason === 'needsResearch') && (
          <p className="mt-2 text-xs text-slate-400">
            {q.reason === 'needsResearch'
              ? t('entityInfo.levelNeedsResearch', { level: dc.level + 1 })
              : errorText(q.reason)}
          </p>
        )
      )}
    </>
  )
}
