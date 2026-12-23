import type { ReactNode } from 'react'
import { House, Smartphone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { localPriceFactor } from '../../../game/market'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore, type Segment } from '../../../store/uiStore'
import { formatPercent } from '../../common/format'

/** Umschalter Mobilfunk / Heiminternet (gemeinsam für Tarif- und Kunden-App). */
export function SegmentTabs() {
  const { t } = useTranslation()
  const segment = useUiStore((s) => s.segment)
  const setSegment = useUiStore((s) => s.setSegment)
  const tabs: { id: Segment; icon: ReactNode }[] = [
    { id: 'mobile', icon: <Smartphone className="size-3.5" /> },
    { id: 'home', icon: <House className="size-3.5" /> },
  ]
  return (
    <div className="flex gap-1 rounded-xl bg-black/20 p-1" role="tablist">
      {tabs.map(({ id, icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={segment === id}
          onClick={() => setSegment(id)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs ${
            segment === id ? 'bg-signal/20 text-signal' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          {icon}
          {t(`segment.${id}`)}
        </button>
      ))}
    </div>
  )
}

export function SegmentContent({ mobile, home }: { mobile: ReactNode; home: ReactNode }) {
  const segment = useUiStore((s) => s.segment)
  return <>{segment === 'mobile' ? mobile : home}</>
}

export function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  )
}

/** Schalter „Preise nach Kaufkraft“: Tarifpreise je Land an die Kaufkraft anpassen (gilt für beide Sparten). */
export function RegionalPricingToggle() {
  const { t } = useTranslation()
  const market = useGameStore((s) => s.game.market)
  const set = useGameStore((s) => s.setRegionalPricing)
  const on = market.regionalPricing
  const example = (iso: string) => formatPercent(localPriceFactor({ ...market, regionalPricing: true }, iso))
  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => set(e.target.checked)}
        className="mt-0.5 accent-signal"
      />
      <span>
        <span className="font-semibold text-slate-200">{t('tariffs.regional.title')}</span>
        <br />
        <span className="text-slate-400">
          {t(on ? 'tariffs.regional.on' : 'tariffs.regional.off', {
            fr: example('FR'),
            in: example('IN'),
          })}
        </span>
      </span>
    </label>
  )
}
