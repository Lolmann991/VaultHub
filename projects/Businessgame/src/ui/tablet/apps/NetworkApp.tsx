import {
  Cable,
  CheckCircle2,
  Circle,
  Lock,
  RadioTower,
  Satellite,
  Server,
  Tags,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { AreaTools } from './AreaTools'
import { UpgradeAutomation } from './UpgradeAutomation'
import { useState } from 'react'
import {
  CABLE,
  DATA_CENTER,
  MAST_GENERATIONS,
  MASTS,
  NODE,
  type MastGeneration,
} from '../../../game/data/network'
import { SATELLITE_MODELS, SATELLITES, type SatelliteModel } from '../../../game/data/satellites'
import { mastCapacity, scaledCost } from '../../../game/network/tech'
import type { NetworkTech } from '../../../game/network/types'
import { estimatedHomeRevenue, totalHomeCustomers } from '../../../game/home/demand'
import { activeHomeTariffs } from '../../../game/home/tariffs'
import { estimatedMobileRevenue, totalMobileCustomers } from '../../../game/mobile/demand'
import { activeTariffs } from '../../../game/mobile/tariffs'
import { maintenanceCost } from '../../../game/network/economy'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore, type Tool } from '../../../store/uiStore'
import { RegionProgress } from '../RegionProgress'
import { formatMoney, formatNumber } from '../../common/format'

type ToolKind = NonNullable<Tool>['kind']

const TOOLS: {
  kind: Exclude<ToolKind, 'satellite' | 'area'>
  icon: LucideIcon
  cost: (gen: MastGeneration, tech: NetworkTech) => string
}[] = [
  {
    kind: 'dataCenter',
    icon: Server,
    cost: (_gen, tech) => formatMoney(scaledCost(DATA_CENTER.cost, tech, 'dataCenter')),
  },
  { kind: 'node', icon: Waypoints, cost: (_gen, tech) => formatMoney(scaledCost(NODE.cost, tech, 'node')) },
  {
    kind: 'mast',
    icon: RadioTower,
    cost: (gen, tech) => formatMoney(scaledCost(MASTS[gen].cost, tech, 'mast')),
  },
  {
    kind: 'cable',
    icon: Cable,
    cost: (_gen, tech) => `${formatMoney(scaledCost(CABLE.costPerKm, tech, 'cable'))}/km`,
  },
]

function toolOf(kind: Exclude<ToolKind, 'satellite' | 'area'>, generation: MastGeneration): Tool {
  return kind === 'mast' ? { kind, generation } : kind === 'cable' ? { kind } : { kind }
}

/** Netzausbau-App: Bauwerkzeuge, Schritt-für-Schritt-Anleitung, Netzübersicht. */
export function NetworkApp() {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const mobile = useGameStore((s) => s.game.mobile)
  const home = useGameStore((s) => s.game.home)
  const openApp = useUiStore((s) => s.setOpenApp)
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const showDocument = useUiStore((s) => s.showDocument)
  const auctionOpen = useGameStore((s) => s.game.events.auction !== null)
  const unlocked = net.tech.mastGenerations
  const [generation, setGeneration] = useState<MastGeneration>(() => unlocked[unlocked.length - 1] ?? '2G')

  const built = <T extends { buildDaysLeft: number }>(l: T[]) => l.filter((x) => x.buildDaysLeft <= 0).length
  const online = net.derived.onlineMasts.length
  const offline = built(net.masts) - online
  const customers = totalMobileCustomers(mobile)
  const mastCapacityTotal = net.masts
    .filter((m) => net.derived.onlineMasts.includes(m.id))
    .reduce((s, m) => s + mastCapacity(net, m.generation), 0)

  const onlineHomes = net.homes.filter((h) => net.derived.onlineHomes.includes(h.id))
  const households = onlineHomes.reduce((sum, h) => sum + h.households * h.degree, 0)

  const steps = [
    { done: net.dataCenters.length > 0, text: t('network.step1') },
    { done: net.nodes.length > 0, text: t('network.step2') },
    { done: net.masts.length > 0, text: t('network.step3') },
    {
      done:
        net.cables.some((c) => c.to.kind === 'dataCenter') && net.cables.some((c) => c.from.kind === 'mast'),
      text: t('network.step4'),
    },
    { done: online > 0, text: t('network.step5') },
  ]
  const allDone = steps.every((s) => s.done)

  return (
    <div className="space-y-5">
      <RegionProgress />
      <section>
        <h3 className="mb-2 text-xs tracking-widest text-slate-500 uppercase">{t('network.build')}</h3>
        <div className="grid grid-cols-2 gap-2">
          {TOOLS.map(({ kind, icon: Icon, cost }) => {
            const active = tool?.kind === kind
            return (
              <button
                key={kind}
                type="button"
                onClick={() => setTool(active ? null : toolOf(kind, generation))}
                aria-pressed={active}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  active ? 'border-signal bg-signal/15' : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <Icon className={`size-5 ${active ? 'text-signal' : 'text-slate-300'}`} />
                <span>
                  <span className="block text-sm">
                    {t(`tool.${kind}`)}
                    {kind === 'mast' && ` ${generation}`}
                  </span>
                  <span className="block text-[11px] text-slate-400 tabular-nums">
                    {cost(generation, net.tech)}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex items-center gap-1" role="group" aria-label={t('network.mastGeneration')}>
          <span className="mr-1 text-[11px] text-slate-400">{t('network.mastGeneration')}</span>
          {MAST_GENERATIONS.map((g) => {
            const available = unlocked.includes(g)
            return (
              <button
                key={g}
                type="button"
                disabled={!available}
                aria-pressed={generation === g}
                title={
                  available
                    ? t('network.mastSpec', {
                        radius: MASTS[g].radiusKm,
                        capacity: formatNumber(MASTS[g].capacity * net.tech.mastCapacity),
                      })
                    : net.tech.missingLicenses.includes(g)
                      ? t('network.mastNoLicense')
                      : t('network.mastLocked')
                }
                onClick={() => {
                  setGeneration(g)
                  if (tool?.kind === 'mast') setTool({ kind: 'mast', generation: g })
                  if (tool?.kind === 'area' && tool.settings.generation)
                    setTool({ kind: 'area', settings: { ...tool.settings, generation: g } })
                }}
                className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs disabled:opacity-40 ${
                  generation === g
                    ? 'border-signal bg-signal/20 text-signal'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {!available && <Lock className="size-3" />}
                {g}
              </button>
            )
          })}
        </div>
        {net.tech.missingLicenses.length > 0 && (
          <p className="mt-1 text-[11px] text-amber-300">
            {t('network.needsLicense', { generations: net.tech.missingLicenses.join(', ') })}
          </p>
        )}
        {auctionOpen && (
          <button
            type="button"
            onClick={() => showDocument({ kind: 'auction' })}
            className="mt-1 text-[11px] text-signal hover:underline"
          >
            {t('network.openAuction')}
          </button>
        )}
        <p className="mt-2 text-[11px] text-slate-500">{t('network.toolHelp')}</p>
      </section>

      <AreaTools generation={generation} />
      {net.tech.satelliteModels.length > 0 && <SatelliteTools />}
      {net.tech.features.includes('autoUpgrade') && <UpgradeAutomation />}

      {!allDone && (
        <section>
          <h3 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">{t('network.guide')}</h3>
          <ol className="space-y-1 text-sm">
            {steps.map((s, i) => (
              <li key={i} className={`flex items-start gap-2 ${s.done ? 'text-slate-500 line-through' : ''}`}>
                {s.done ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-slate-500" />
                )}
                {s.text}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h3 className="mb-1 text-xs tracking-widest text-slate-500 uppercase">{t('network.overview')}</h3>
        <Stat label={t('network.masts')} value={`${online} ${t('network.online')} / ${net.masts.length}`} />
        {offline > 0 && <Stat label={t('network.offlineMasts')} value={formatNumber(offline)} warn />}
        <Stat label={t('network.nodes')} value={formatNumber(net.nodes.length)} />
        <Stat label={t('network.dataCenters')} value={formatNumber(net.dataCenters.length)} />
        <Stat
          label={t('network.cableKm')}
          value={`${formatNumber(net.cables.reduce((s, c) => s + c.lengthKm, 0))} km`}
        />
        <Stat label={t('network.reachable')} value={formatNumber(net.derived.reachablePopulation)} />
        <Stat label={t('network.customers')} value={formatNumber(customers)} />
        <Stat
          label={t('network.capacity')}
          value={`${formatNumber(mastCapacityTotal)} / ${formatNumber(net.derived.dataCenterCapacity)}`}
          hint={t('network.capacityHint')}
        />
      </section>

      <section>
        <h3 className="mb-1 text-xs tracking-widest text-slate-500 uppercase">{t('network.home')}</h3>
        <Stat
          label={t('network.homeAreas')}
          value={`${onlineHomes.length} ${t('network.online')} / ${net.homes.length}`}
        />
        {net.homes.length > onlineHomes.length && built(net.homes) > onlineHomes.length && (
          <Stat
            label={t('network.offlineHomes')}
            value={formatNumber(built(net.homes) - onlineHomes.length)}
            warn
          />
        )}
        <Stat label={t('network.households')} value={formatNumber(households)} />
        <Stat label={t('network.homeCustomers')} value={formatNumber(totalHomeCustomers(home))} />
        <p className="mt-1.5 text-[11px] text-slate-500">{t('network.homeHelp')}</p>
      </section>

      <section>
        <h3 className="mb-1 text-xs tracking-widest text-slate-500 uppercase">{t('network.tariff')}</h3>
        <Stat label={t('network.activeTariffs')} value={formatNumber(activeTariffs(mobile).length)} />
        <Stat label={t('network.activeHomeTariffs')} value={formatNumber(activeHomeTariffs(home).length)} />
        <Stat
          label={t('network.estRevenue')}
          value={formatMoney(estimatedMobileRevenue(mobile) + estimatedHomeRevenue(home))}
        />
        <Stat label={t('network.maintenance')} value={formatMoney(maintenanceCost(net))} />
        <button
          type="button"
          onClick={() => openApp('tariffs')}
          className="mt-2 flex items-center gap-1.5 text-xs text-signal hover:underline"
        >
          <Tags className="size-3.5" /> {t('network.openTariffs')}
        </button>
      </section>
    </div>
  )
}

/** Satelliten bauen (ab Forschung „Raketenstart“): Modell wählen, dann Mittelpunkt auf dem Globus klicken. */
function SatelliteTools() {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const inOrbit = net.satellites.filter((s) => s.buildDaysLeft <= 0).length
  const pick = (model: SatelliteModel) =>
    setTool(tool?.kind === 'satellite' && tool.model === model ? null : { kind: 'satellite', model })
  return (
    <section>
      <h3 className="mb-2 text-xs tracking-widest text-slate-500 uppercase">{t('network.satellites')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {SATELLITE_MODELS.map((model) => {
          const available = net.tech.satelliteModels.includes(model)
          const active = tool?.kind === 'satellite' && tool.model === model
          const spec = SATELLITES[model]
          return (
            <button
              key={model}
              type="button"
              disabled={!available}
              onClick={() => pick(model)}
              aria-pressed={active}
              title={t('network.satelliteSpec', {
                radius: formatNumber(spec.radiusKm),
                capacity: formatNumber(spec.capacity),
                generation: spec.generation,
              })}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition disabled:opacity-40 ${
                active ? 'border-signal bg-signal/15' : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
            >
              {available ? (
                <Satellite className={`size-5 ${active ? 'text-signal' : 'text-slate-300'}`} />
              ) : (
                <Lock className="size-5 text-slate-500" />
              )}
              <span>
                <span className="block text-sm">{t(`satellite.model.${model}`)}</span>
                <span className="block text-[11px] text-slate-400 tabular-nums">
                  {formatMoney(scaledCost(spec.cost, net.tech, 'satellite'))}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <Stat
        label={t('network.satellitesInOrbit')}
        value={`${formatNumber(inOrbit)} / ${formatNumber(net.satellites.length)}`}
      />
      <Stat
        label={t('network.satelliteSurface')}
        value={`${(net.derived.satelliteSurface * 100).toFixed(1).replace('.', ',')} %`}
        hint={t('network.satelliteSurfaceHint')}
      />
      <p className="mt-1.5 text-[11px] text-slate-500">{t('network.satelliteHelp')}</p>
    </section>
  )
}

function Stat({ label, value, warn, hint }: { label: string; value: string; warn?: boolean; hint?: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1 text-sm" title={hint}>
      <span className="text-slate-400">{label}</span>
      <span className={`tabular-nums ${warn ? 'text-red-300' : ''}`}>{value}</span>
    </div>
  )
}
