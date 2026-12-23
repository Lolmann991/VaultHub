import { X } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { CABLE, DATA_CENTER, MASTS, NODE } from '../../game/data/network'
import { SATELLITES } from '../../game/data/satellites'
import { scaledCost } from '../../game/network/tech'
import { planArea, type AreaSettings } from '../../game/network/areaBuild'
import { findEntity } from '../../game/network/build'
import { distanceKm } from '../../game/geo'
import { useGameStore } from '../../store/gameStore'
import { useHoverStore } from '../../store/hoverStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatNumber } from '../common/format'
import { AREA_BUILD } from '../../game/data/areaBuild'

/** Hinweisleiste über der App-Leiste, solange ein Bauwerkzeug aktiv ist. */
export function ToolHint() {
  const { t } = useTranslation()
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const net = useGameStore((s) => s.game.network)
  const hover = useHoverStore((s) => s.point)
  if (!tool) return null

  let text: string
  if (tool.kind === 'area') {
    text = ''
  } else if (tool.kind === 'cable') {
    const from = tool.from ? findEntity(net, tool.from) : undefined
    if (from && tool.from) {
      const km = hover ? Math.max(CABLE.minKm, distanceKm(from, hover)) : 0
      text = t('toolHint.cableTo', {
        from: t(`entity.${tool.from.kind}`),
        km: km.toFixed(1).replace('.', ','),
        cost: formatMoney(scaledCost(km * CABLE.costPerKm, net.tech, 'cable')),
      })
    } else text = t('toolHint.cableFrom')
  } else if (tool.kind === 'satellite') {
    text = t('toolHint.satellite', {
      model: t(`satellite.model.${tool.model}`),
      cost: formatMoney(scaledCost(SATELLITES[tool.model].cost, net.tech, 'satellite')),
    })
  } else {
    const cost =
      tool.kind === 'mast'
        ? scaledCost(MASTS[tool.generation].cost, net.tech, 'mast')
        : tool.kind === 'node'
          ? scaledCost(NODE.cost, net.tech, 'node')
          : scaledCost(DATA_CENTER.cost, net.tech, 'dataCenter')
    const entity = t(`entity.${tool.kind}`) + (tool.kind === 'mast' ? ` ${tool.generation}` : '')
    text = t('toolHint.place', { entity, cost: formatMoney(cost) })
  }

  return (
    <div className="tablet pointer-events-auto !rounded-xl !p-1">
      <div className="tablet-screen flex items-center gap-3 !rounded-lg px-3 py-1.5 text-sm">
        {tool.kind === 'area' ? <AreaHint settings={tool.settings} hover={hover} /> : <span>{text}</span>}
        <span className="text-xs text-slate-500">{t('toolHint.cancel')}</span>
        <button
          type="button"
          onClick={() => setTool(null)}
          className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label={t('apps.close')}
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** Vorschau des Flächenbaus unter dem Mauszeiger (Plan wird nur bei ~5 km Bewegung neu gerechnet). */
function AreaHint({
  settings,
  hover,
}: {
  settings: AreaSettings
  hover: { lat: number; lon: number } | null
}) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const lat = hover ? Math.round(hover.lat * 20) / 20 : null
  const lon = hover ? Math.round(hover.lon * 20) / 20 : null
  const plan = useMemo(
    () => (lat === null || lon === null ? null : planArea(game, world, { lat, lon }, settings)),
    [game, world, lat, lon, settings],
  )
  if (!plan) return <span>{t('toolHint.areaNoHover', { radius: settings.radiusKm })}</span>
  const money = game.money >= plan.cost.total
  return (
    <span>
      {t('toolHint.area', {
        radius: settings.radiusKm,
        cities: formatNumber(plan.cityCount),
        masts: formatNumber(plan.masts.length),
        upgrades: formatNumber(plan.mastUpgrades.length),
        nodes: formatNumber(plan.nodes.filter((n) => n.id === undefined).length),
        dataCenters: formatNumber(plan.dataCenters.filter((d) => d.id === undefined).length),
        homes: formatNumber(plan.homes.length),
      })}{' '}
      <span className={money ? 'text-signal' : 'text-rose-300'}>{formatMoney(plan.cost.total)}</span>
      {plan.truncated && (
        <span className="text-amber-300">
          {' '}
          · {t('toolHint.areaTruncated', { max: AREA_BUILD.maxCities })}
        </span>
      )}
    </span>
  )
}
