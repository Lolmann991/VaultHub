import { useState } from 'react'
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { TARIFF_OPTIONS } from '../../../game/data/tariffs'
import { estimatedMobileRevenue } from '../../../game/mobile/demand'
import { marketValue, offerFor } from '../../../game/mobile/pricing'
import { activeTariffs, tariffCustomers } from '../../../game/mobile/tariffs'
import type { MobileTariff } from '../../../game/mobile/types'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatMoney, formatNumber, formatPercent, formatPrice } from '../../common/format'
import { HomeTariffs } from './HomeTariffs'
import { IconButton, RegionalPricingToggle, SegmentContent, SegmentTabs } from './TariffParts'
import { TariffEditor } from './TariffEditor'
import { priceColor, tariffSummary, useHomePriceIndex, useNetworkGeneration } from './tariffUi'

/** Tarife-App: Mobilfunk- und Heiminternet-Tarife anlegen, bearbeiten, einstellen, löschen. */
export function TariffsApp() {
  return (
    <div className="space-y-4">
      <SegmentTabs />
      <SegmentContent mobile={<MobileTariffs />} home={<HomeTariffs />} />
      <RegionalPricingToggle />
    </div>
  )
}

function MobileTariffs() {
  const { t } = useTranslation()
  const mobile = useGameStore((s) => s.game.mobile)
  const setStatus = useGameStore((s) => s.setTariffStatus)
  const remove = useGameStore((s) => s.deleteTariff)
  const showToast = useUiStore((s) => s.showToast)
  const gen = useNetworkGeneration()
  const index = useHomePriceIndex()
  const [editing, setEditing] = useState<MobileTariff | 'new' | null>(null)

  if (editing) {
    return <TariffEditor tariff={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
  }

  const offer = offerFor(mobile.tariffs, gen, index)
  const canCreate = activeTariffs(mobile).length < TARIFF_OPTIONS.maxActive
  const sorted = [...mobile.tariffs].sort(
    (a, b) => Number(a.status !== 'active') - Number(b.status !== 'active'),
  )
  const total = estimatedMobileRevenue(mobile)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-400">
          {t('tariffs.summary', { count: activeTariffs(mobile).length, max: TARIFF_OPTIONS.maxActive })}
          <br />
          {t('tariffs.revenue')}: <span className="text-emerald-300 tabular-nums">{formatMoney(total)}</span>
        </div>
        <button
          type="button"
          disabled={!canCreate}
          onClick={() => setEditing('new')}
          className="flex items-center gap-1.5 rounded-lg bg-signal px-3 py-1.5 text-sm font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
        >
          <Plus className="size-4" /> {t('tariffs.new')}
        </button>
      </div>

      <ul className="space-y-2">
        {sorted.map((tar) => {
          const customers = tariffCustomers(mobile, tar.id)
          const value = marketValue(tar, gen, index)
          const ratio = tar.price / value
          const retired = tar.status !== 'active'
          return (
            <li
              key={tar.id}
              className={`rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 ${retired ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{tar.name}</span>
                    <span className="rounded bg-white/10 px-1.5 text-[10px] tracking-wide uppercase">
                      {t(`tariffs.kind.${tar.kind}`)}
                    </span>
                    {retired && (
                      <span className="rounded bg-amber-400/20 px-1.5 text-[10px] text-amber-200 uppercase">
                        {t('tariffs.retired')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">{tariffSummary(t, tar)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{formatPrice(tar.price)}</div>
                  <div className={`text-[11px] tabular-nums ${priceColor(ratio)}`}>
                    {t('tariffs.vsMarket', { value: formatPrice(value) })}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  {formatNumber(customers)} {t('tariffs.customers')}
                  {!retired && ` · ${formatPercent(offer.shares.get(tar.id) ?? 0)} ${t('tariffs.share')}`}
                </span>
                <span className="flex gap-1">
                  <IconButton label={t('tariffs.edit')} onClick={() => setEditing(tar)}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                  {retired ? (
                    <>
                      <IconButton
                        label={t('tariffs.reactivate')}
                        onClick={() => {
                          const r = setStatus(tar.id, 'active')
                          if (!r.ok)
                            showToast(
                              'error',
                              t(`tariffError.${r.errors[0]}`, { max: TARIFF_OPTIONS.maxActive }),
                            )
                        }}
                      >
                        <ArchiveRestore className="size-3.5" />
                      </IconButton>
                      <IconButton
                        label={t('tariffs.delete')}
                        disabled={customers > 0}
                        onClick={() => remove(tar.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    </>
                  ) : (
                    <IconButton label={t('tariffs.retire')} onClick={() => setStatus(tar.id, 'retired')}>
                      <Archive className="size-3.5" />
                    </IconButton>
                  )}
                </span>
              </div>
            </li>
          )
        })}
      </ul>

      <p className="text-[11px] text-slate-500">{t('tariffs.help', { gen })}</p>
    </div>
  )
}
