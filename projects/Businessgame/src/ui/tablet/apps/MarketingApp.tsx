import { useMemo, useState } from 'react'
import { Globe2, Megaphone, MonitorPlay, Radio, RectangleHorizontal, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { CAMPAIGN_TYPES, CAMPAIGNS, MARKETING, type CampaignType } from '../../../game/data/marketing'
import { HOME_COUNTRY, isCityUnlocked } from '../../../game/data/regions'
import { countryOf } from '../../../game/market'
import { activeCampaigns, areaPopulation, campaignCost, type Campaign } from '../../../game/marketing'
import { marketingCostFactor } from '../../../game/partners'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { areaName } from '../../common/areaName'
import { formatMoney, formatNumber, formatPercent } from '../../common/format'
import { Chip, Section } from './LoansTab'

const TYPE_ICONS: Record<CampaignType, LucideIcon> = {
  online: Globe2,
  poster: RectangleHorizontal,
  radio: Radio,
  tv: MonitorPlay,
}

/** Marketing-App: Image, laufende Kampagnen, neue Kampagne für ein Gebiet und einen Zeitraum. */
export function MarketingApp() {
  const { t } = useTranslation()
  const image = useGameStore((s) => s.game.image)
  const campaigns = useGameStore((s) => s.game.marketing.campaigns)
  const day = useGameStore((s) => s.game.day)
  const running = campaigns.filter((c) => c.startDay <= day && day < c.endDay)
  const finished = campaigns
    .filter((c) => c.endDay <= day)
    .slice(-5)
    .reverse()

  return (
    <div className="space-y-5">
      <Section title={t('marketing.image')}>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold tabular-nums">{formatPercent(image)}</span>
          <span className="text-xs text-slate-400">{t('marketing.imageHelp')}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-fuchsia-400" style={{ width: `${image * 100}%` }} />
        </div>
      </Section>

      <Section title={t('marketing.running', { count: running.length, max: MARKETING.maxActive })}>
        {running.length === 0 ? (
          <p className="text-sm text-slate-400">{t('marketing.none')}</p>
        ) : (
          <ul className="space-y-2">
            {running.map((c) => (
              <CampaignRow key={c.id} campaign={c} day={day} />
            ))}
          </ul>
        )}
      </Section>

      <NewCampaign full={running.length >= MARKETING.maxActive} />

      {finished.length > 0 && (
        <Section title={t('marketing.finished')}>
          <ul className="space-y-1 text-xs text-slate-400">
            {finished.map((c) => (
              <li key={c.id} className="flex justify-between gap-2">
                <span>
                  {t(`marketing.type.${c.type}`)} · {areaName(c.area)}
                </span>
                <span className="tabular-nums">{formatMoney(c.cost)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}

function CampaignRow({ campaign: c, day }: { campaign: Campaign; day: number }) {
  const { t } = useTranslation()
  const Icon = TYPE_ICONS[c.type]
  const total = c.endDay - c.startDay
  const left = c.endDay - day
  return (
    <li className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <Icon className="size-4 text-fuchsia-300" /> {t(`marketing.type.${c.type}`)} · {areaName(c.area)}
        </span>
        <span className="text-xs text-slate-400">{t('marketing.daysLeft', { count: left })}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-fuchsia-400"
          style={{ width: `${((total - left) / total) * 100}%` }}
        />
      </div>
      <div className="mt-1 text-xs text-slate-400">
        {t('marketing.effect', { boost: formatPercent(CAMPAIGNS[c.type].demandBoost) })}
      </div>
    </li>
  )
}

/** Wählbare Gebiete: Bundesländer und Länder in freigeschalteten Regionen */
function useAreas(): string[] {
  const cities = useGameStore((s) => s.world.cities)
  const phase = useGameStore((s) => s.game.regions.phase)
  return useMemo(() => {
    const states = new Set<string>()
    const countries = new Set<string>()
    for (const c of cities) {
      if (!isCityUnlocked(c, phase)) continue
      if (c.state.length > 2) states.add(c.state)
      // Ein Land als Ganzes erst, wenn es komplett spielbar ist (Deutschland ab Phase Deutschland)
      const country = countryOf(c)
      if (isCityUnlocked({ state: country }, phase)) countries.add(country)
    }
    const byName = (a: string, b: string) => areaName(a).localeCompare(areaName(b), 'de')
    const home = countries.has(HOME_COUNTRY) ? [HOME_COUNTRY] : []
    countries.delete(HOME_COUNTRY)
    return [...home, ...[...states].sort(byName), ...[...countries].sort(byName)]
  }, [cities, phase])
}

function NewCampaign({ full }: { full: boolean }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const start = useGameStore((s) => s.startCampaign)
  const showToast = useUiStore((s) => s.showToast)
  const areas = useAreas()
  const [type, setType] = useState<CampaignType>('poster')
  const [area, setArea] = useState<string | null>(null)
  const [weeks, setWeeks] = useState(4)
  const chosen = area && areas.includes(area) ? area : (areas[0] ?? null)
  const cost = chosen ? campaignCost(game, world, type, chosen, weeks) : 0
  const discount = marketingCostFactor(game)
  const spec = CAMPAIGNS[type]
  const alreadyHere = chosen ? activeCampaigns(game).some((c) => c.area === chosen && c.type === type) : false

  return (
    <Section title={t('marketing.new')}>
      <div className="mb-1 text-[11px] text-slate-400">{t('marketing.channel')}</div>
      <div className="mb-2 grid grid-cols-4 gap-1" role="group" aria-label={t('marketing.channel')}>
        {CAMPAIGN_TYPES.map((id) => {
          const Icon = TYPE_ICONS[id]
          const active = type === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => setType(id)}
              className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-1.5 text-[11px] ${
                active
                  ? 'border-signal bg-signal/20 text-signal'
                  : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
            >
              <Icon className="size-4" />
              {t(`marketing.type.${id}`)}
            </button>
          )
        })}
      </div>
      <p className="mb-2 text-[11px] text-slate-400">{t(`marketing.typeHelp.${type}`)}</p>

      <label className="mb-1 block text-[11px] text-slate-400" htmlFor="campaign-area">
        {t('marketing.area')}
      </label>
      <select
        id="campaign-area"
        value={chosen ?? ''}
        onChange={(e) => setArea(e.target.value)}
        className="mb-2 w-full rounded-md border border-white/10 bg-tablet px-2 py-1 text-sm"
      >
        {areas.map((a) => (
          <option key={a} value={a}>
            {areaName(a)}
          </option>
        ))}
      </select>

      <div className="mb-1 text-[11px] text-slate-400">{t('marketing.duration')}</div>
      <div className="mb-2 flex gap-1" role="group" aria-label={t('marketing.duration')}>
        {MARKETING.durations.map((w) => (
          <Chip key={w} active={weeks === w} onClick={() => setWeeks(w)}>
            {t('marketing.weeks', { count: w })}
          </Chip>
        ))}
      </div>

      {chosen && (
        <div className="rounded-lg border border-signal/30 bg-signal/10 p-2.5 text-xs">
          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <Stat label={t('marketing.cost')} value={formatMoney(cost)} />
            <Stat label={t('marketing.demand')} value={`+${formatPercent(spec.demandBoost)}`} />
            <Stat label={t('marketing.people')} value={formatNumber(areaPopulation(world, chosen))} />
          </div>
          {discount < 1 && (
            <p className="mt-1 text-emerald-300">
              {t('marketing.discount', { percent: formatPercent(1 - discount) })}
            </p>
          )}
          {alreadyHere && <p className="mt-1 text-amber-200">{t('marketing.stacking')}</p>}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-slate-400">{t('marketing.imageNote')}</span>
            <button
              type="button"
              disabled={full || game.money < cost}
              onClick={() => {
                const r = start(type, chosen, weeks)
                if (!r.ok) showToast('error', t(`marketing.error.${r.error}`, { max: MARKETING.maxActive }))
                else showToast('success', t('marketing.started', { area: areaName(chosen) }))
              }}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
            >
              <Megaphone className="size-3.5" /> {t('marketing.start')}
            </button>
          </div>
          {full && (
            <p className="mt-1 text-amber-200">
              {t('marketing.error.maxActive', { max: MARKETING.maxActive })}
            </p>
          )}
        </div>
      )}
    </Section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  )
}
