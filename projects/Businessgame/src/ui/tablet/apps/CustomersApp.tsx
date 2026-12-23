import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { REFERENCE_OFFERS } from '../../../game/data/market'
import { HOME_COUNTRY } from '../../../game/data/regions'
import { cityCustomers, totalCustomers } from '../../../game/customers/types'
import { HOME_TECH, HOME_TECH_ORDER } from '../../../game/data/home'
import { homeMarketValue } from '../../../game/home/pricing'
import { monthLost, overallSatisfaction } from '../../../game/mobile/demand'
import { marketValue } from '../../../game/mobile/pricing'
import { CHURN_REASONS } from '../../../game/customers/satisfaction'
import { globeView } from '../../../globe/globeView'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore, type Segment } from '../../../store/uiStore'
import { formatMonthShort, formatNumber, formatPercent, formatPrice } from '../../common/format'
import { ProblemTags, SatisfactionValue, ScoreBar, UtilizationValue } from './CustomerParts'
import { SegmentContent, SegmentTabs } from './TariffParts'
import { tariffSummary, useHomePriceIndex, useNetworkGeneration } from './tariffUi'

const CITY_LIMIT = 25

/** Kunden-App: Kundenzahlen, Zufriedenheit, Kündigungsgründe, Städte und Marktpreise je Sparte. */
export function CustomersApp() {
  return (
    <div className="space-y-4">
      <SegmentTabs />
      <SegmentContent
        mobile={<SegmentCustomers segment="mobile" />}
        home={<SegmentCustomers segment="home" />}
      />
    </div>
  )
}

function SegmentCustomers({ segment }: { segment: Segment }) {
  const { t } = useTranslation()
  const data = useGameStore((s) => (segment === 'mobile' ? s.game.mobile : s.game.home))
  const image = useGameStore((s) => s.game.image)
  const reports = useGameStore((s) => s.game.reports)
  const cities = useGameStore((s) => s.world.cities)
  const select = useUiStore((s) => s.select)
  const index = useHomePriceIndex()
  const gen = useNetworkGeneration()
  const [showAll, setShowAll] = useState(false)

  const total = totalCustomers(data.customers)
  const sat = overallSatisfaction(data)
  const lost = monthLost(data)
  const rows = useMemo(() => {
    const byId = new Map(cities.map((c) => [c.id, c]))
    return Object.entries(data.cities)
      .map(([id, status]) => ({
        city: byId.get(Number(id))!,
        status,
        customers: cityCustomers(data.customers, Number(id)),
      }))
      .filter((r) => r.city)
      .sort((a, b) => b.customers - a.customers || b.city.population - a.city.population)
  }, [data, cities])
  const history = reports
    .slice(-6)
    .reverse()
    .map((r) => ({ ...r, seg: segment === 'mobile' ? r.customers : r.homeCustomers }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        <Tile label={t('customers.total')} value={formatNumber(total)} />
        <Tile
          label={t('customers.satisfaction')}
          value={sat && total >= 1 ? <SatisfactionValue value={sat.total} /> : '–'}
        />
        <Tile
          label={t('customers.image')}
          value={<SatisfactionValue value={image} />}
          hint={t('customers.imageHint')}
        />
        <Tile
          label={t('customers.thisMonth')}
          value={
            <>
              <span className="text-emerald-300">+{formatNumber(data.month.gained)}</span>{' '}
              <span className="text-red-300">−{formatNumber(lost)}</span>
            </>
          }
        />
      </div>

      {sat && total >= 1 && (
        <Section title={t('customers.breakdown')}>
          <ScoreBar factor="price" label={t('problemFactor.price')} value={sat.price} />
          <ScoreBar factor="speed" label={t('problemFactor.speed')} value={sat.speed} />
          <ScoreBar factor="congestion" label={t('problemFactor.congestion')} value={sat.congestion} />
          <ScoreBar factor="image" label={t('problemFactor.image')} value={sat.image} />
          <p className="mt-1 text-[11px] text-slate-500">{t('customers.breakdownHelp')}</p>
        </Section>
      )}

      <Section title={t('customers.churn')}>
        {lost < 1 ? (
          <p className="text-sm text-slate-400">{t('customers.noChurn')}</p>
        ) : (
          CHURN_REASONS.filter((r) => (data.month.lost[r] ?? 0) >= 1)
            .sort((a, b) => (data.month.lost[b] ?? 0) - (data.month.lost[a] ?? 0))
            .map((r) => {
              const n = data.month.lost[r] ?? 0
              return (
                <Row key={r} label={t(`churnReason.${r}`)}>
                  {formatNumber(n)} <span className="text-slate-500">({formatPercent(n / lost)})</span>
                </Row>
              )
            })
        )}
        {data.month.switched >= 1 && (
          <Row label={t('customers.switched')}>
            <span className="text-slate-400">{formatNumber(data.month.switched)}</span>
          </Row>
        )}
      </Section>

      <Section title={t('customers.cities', { count: rows.length })}>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400">
            {t(segment === 'mobile' ? 'customers.noCities' : 'customers.noHomeCities')}
          </p>
        ) : (
          <ul className="divide-y divide-white/5">
            {(showAll ? rows : rows.slice(0, CITY_LIMIT)).map(({ city, status, customers }) => (
              <li key={city.id}>
                <button
                  type="button"
                  className="w-full py-1.5 text-left hover:bg-white/5"
                  onClick={() => {
                    select({ kind: 'city', id: city.id })
                    globeView.flyTo = { lat: city.lat, lon: city.lon, distance: 1.06 }
                  }}
                >
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="truncate">{city.name}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatNumber(customers)} · <SatisfactionValue value={status.satisfaction.total} /> ·{' '}
                      <span className="text-slate-500">{t('customers.load')}</span>{' '}
                      <UtilizationValue value={status.utilization} />
                    </span>
                  </div>
                  <div className="mt-0.5 flex justify-end">
                    <ProblemTags satisfaction={status.satisfaction} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!showAll && rows.length > CITY_LIMIT && (
          <button
            type="button"
            className="mt-1 text-xs text-signal hover:underline"
            onClick={() => setShowAll(true)}
          >
            {t('customers.showAll', { count: rows.length - CITY_LIMIT })}
          </button>
        )}
      </Section>

      <Section title={t('customers.market', { country: t(`country.${HOME_COUNTRY}`) })}>
        {segment === 'home' &&
          HOME_TECH_ORDER.map((tech) => {
            const spec = { speedMbit: HOME_TECH[tech].speedMbit, phone: true, tv: false }
            return (
              <div key={tech} className="flex justify-between gap-3 border-b border-white/5 py-1 text-sm">
                <span>
                  <span className="block">{t(`homeTech.${tech}`)}</span>
                  <span className="block text-[11px] text-slate-500">
                    {t('customers.homeOffer', { speed: spec.speedMbit })}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatPrice(homeMarketValue(spec, index))}</span>
              </div>
            )
          })}
        {segment === 'mobile' &&
          REFERENCE_OFFERS.map(({ key, spec }) => {
            const offer = { ...spec, name: '', price: 0 }
            return (
              <div key={key} className="flex justify-between gap-3 border-b border-white/5 py-1 text-sm">
                <span>
                  <span className="block">{t(`marketOffer.${key}`)}</span>
                  <span className="block text-[11px] text-slate-500">{tariffSummary(t, offer)}</span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  {formatPrice(marketValue(offer, spec.maxGeneration, index))}
                  <span className="block text-[11px] text-slate-500">
                    {t('customers.onYourNet', { gen, price: formatPrice(marketValue(offer, gen, index)) })}
                  </span>
                </span>
              </div>
            )
          })}
        <p className="mt-1 text-[11px] text-slate-500">
          {t(segment === 'mobile' ? 'customers.marketHelp' : 'customers.homeMarketHelp', {
            index: formatPercent(index),
          })}
        </p>
      </Section>

      {history.length > 0 && (
        <Section title={t('customers.history')}>
          <table className="w-full text-sm tabular-nums">
            <thead className="text-[11px] text-slate-500">
              <tr>
                <th className="text-left font-normal">{t('customers.month')}</th>
                <th className="text-right font-normal">{t('customers.total')}</th>
                <th className="text-right font-normal">{t('customers.gained')}</th>
                <th className="text-right font-normal">{t('customers.lost')}</th>
                <th className="text-right font-normal">{t('customers.satisfactionShort')}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={`${r.year}-${r.month}`} className="border-t border-white/5">
                  <td className="py-0.5">{formatMonthShort(r.year, r.month)}</td>
                  <td className="text-right">{formatNumber(r.seg.total)}</td>
                  <td className="text-right text-emerald-300">+{formatNumber(r.seg.gained)}</td>
                  <td className="text-right text-red-300">−{formatNumber(r.seg.lost)}</td>
                  <td className="text-right">
                    {r.seg.satisfaction === null ? '–' : <SatisfactionValue value={r.seg.satisfaction} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">{title}</h3>
      {children}
    </section>
  )
}

function Tile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2" title={hint}>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className="tabular-nums">{children}</span>
    </div>
  )
}
