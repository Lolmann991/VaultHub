import { useState, type ReactNode } from 'react'
import { House, RadioTower, Satellite, Server, Trash2, Waypoints } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NODE } from '../../game/data/network'
import { SATELLITES } from '../../game/data/satellites'
import { distanceKm } from '../../game/geo'
import { linkStatus } from '../../game/network/topology'
import { entitiesOf, type EntityKind } from '../../game/network/types'
import { useGameStore } from '../../store/gameStore'
import { useUiStore } from '../../store/uiStore'
import { formatMoney, formatNumber } from '../common/format'
import { DataCenterRows, HomeAreaRows, HomeBuildForm } from './HomePanel'
import { InfoRow, InfoTitle } from './InfoRow'
import { MastRows } from './MastPanel'

const ICONS: Record<EntityKind, ReactNode> = {
  mast: <RadioTower className="size-4" />,
  node: <Waypoints className="size-4" />,
  dataCenter: <Server className="size-4" />,
  home: <House className="size-4" />,
  satellite: <Satellite className="size-4" />,
}

/** Infos zu einem Mast, Knoten oder Rechenzentrum inkl. Verbindungsstatus und Abriss. */
export function EntityInfo({ kind, id }: { kind: EntityKind; id: number }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const cities = useGameStore((s) => s.world.cities)
  const demolish = useGameStore((s) => s.demolish)
  const select = useUiStore((s) => s.select)
  const [confirm, setConfirm] = useState(false)

  const entity = entitiesOf(net, kind).find((e) => e.id === id)
  if (!entity) return <p className="text-sm text-slate-400">{t('info.hint')}</p>

  const status = linkStatus(net, { kind, id })
  const ok = status === 'online'
  const statusText =
    status === 'building'
      ? t(kind === 'satellite' ? 'linkStatus.launching' : 'linkStatus.building', {
          days: entity.buildDaysLeft,
        })
      : t(`linkStatus.${status}`)

  let rows: ReactNode
  const mast = kind === 'mast' ? net.masts.find((m) => m.id === id) : undefined
  if (mast) {
    rows = <MastRows mast={mast} />
  } else if (kind === 'node') {
    const connected = net.cables.filter((c) => c.to.kind === 'node' && c.to.id === id).length
    rows = (
      <>
        <InfoRow label={t('entityInfo.connectedLinks')} value={`${connected} / ${NODE.maxLinks}`} />
        <InfoRow
          label={t('entityInfo.maintenance')}
          value={formatMoney(NODE.maintenance * net.tech.maintenance)}
        />
      </>
    )
  } else if (kind === 'satellite') {
    const sat = net.satellites.find((s) => s.id === id)!
    const spec = SATELLITES[sat.model]
    const inZone = cities.filter((c) => distanceKm(c, sat) <= spec.radiusKm)
    rows = (
      <>
        <InfoRow label={t('entityInfo.satelliteModel')} value={t(`satellite.model.${sat.model}`)} />
        <InfoRow label={t('entityInfo.satelliteRadius')} value={`${formatNumber(spec.radiusKm)} km`} />
        <InfoRow
          label={t('entityInfo.satelliteCapacity')}
          value={t('entityInfo.satelliteCapacityValue', {
            customers: formatNumber(spec.capacity),
            generation: spec.generation,
          })}
        />
        <InfoRow
          label={t('entityInfo.satelliteZone')}
          value={t('entityInfo.satelliteZoneValue', {
            cities: formatNumber(inZone.length),
            people: formatNumber(inZone.reduce((s, c) => s + c.population, 0)),
          })}
        />
        <InfoRow
          label={t('entityInfo.maintenance')}
          value={formatMoney(spec.maintenance * net.tech.maintenance)}
        />
      </>
    )
  } else if (kind === 'home') {
    const area = net.homes.find((h) => h.id === id)!
    rows = (
      <>
        <HomeAreaRows area={area} />
        <HomeBuildForm cityId={area.cityId} key={`${area.technology}-${area.degree}`} />
      </>
    )
  } else {
    rows = <DataCenterRows dc={net.dataCenters.find((d) => d.id === id)!} />
  }

  const name =
    kind === 'home'
      ? (cities.find((c) => c.id === net.homes.find((h) => h.id === id)?.cityId)?.name ?? `#${id}`)
      : `${t(`entity.${kind}`)} #${id}`

  return (
    <>
      <InfoTitle icon={ICONS[kind]} kind={t(`entity.${kind}`)} name={name} />
      {rows}
      <div
        className={`mt-3 rounded-lg px-2.5 py-1.5 text-xs ${
          ok
            ? 'bg-emerald-400/15 text-emerald-300'
            : status === 'building'
              ? 'bg-amber-400/15 text-amber-200'
              : 'bg-red-400/15 text-red-300'
        }`}
      >
        {statusText}
      </div>
      <button
        type="button"
        onClick={() => {
          if (!confirm) {
            setConfirm(true)
            return
          }
          demolish({ kind, id })
          select(null)
        }}
        onMouseLeave={() => setConfirm(false)}
        className={`mt-2 flex items-center gap-1.5 text-xs ${confirm ? 'font-semibold text-red-400' : 'text-slate-400 hover:text-red-300'}`}
      >
        <Trash2 className="size-3.5" />{' '}
        {confirm
          ? t('entityInfo.confirmDemolish')
          : t(kind === 'satellite' ? 'entityInfo.decommission' : 'entityInfo.demolish')}
      </button>
    </>
  )
}
