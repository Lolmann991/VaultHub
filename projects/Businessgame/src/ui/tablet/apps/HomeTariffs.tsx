import { useState, type ReactNode } from 'react'
import { Archive, ArchiveRestore, ArrowLeft, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { HOME_TARIFF_OPTIONS, HOME_TECH, START_HOME_TARIFF } from '../../../game/data/home'
import { estimatedHomeRevenue, homeSatisfactionOf } from '../../../game/home/demand'
import {
  bookable,
  effectiveHomePrice,
  homeAttraction,
  homeMarketValue,
  homeOfferFor,
} from '../../../game/home/pricing'
import { activeHomeTariffs, homeTariffCustomers, validateHomeTariff } from '../../../game/home/tariffs'
import type { HomeTariff, HomeTariffSpec } from '../../../game/home/types'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatMoney, formatNumber, formatPercent, formatPrice } from '../../common/format'
import { LEVEL_TEXT, satisfactionLevel } from '../../common/levels'
import { IconButton } from './TariffParts'
import { homeTariffSummary, priceColor, useBestLineMbit, useHomePriceIndex } from './tariffUi'

const O = HOME_TARIFF_OPTIONS

/** Liste der Heiminternet-Tarife. */
export function HomeTariffs() {
  const { t } = useTranslation()
  const home = useGameStore((s) => s.game.home)
  const setStatus = useGameStore((s) => s.setHomeTariffStatus)
  const remove = useGameStore((s) => s.deleteHomeTariff)
  const showToast = useUiStore((s) => s.showToast)
  const line = useBestLineMbit()
  const index = useHomePriceIndex()
  const [editing, setEditing] = useState<HomeTariff | 'new' | null>(null)

  if (editing) {
    return <HomeTariffEditor tariff={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
  }

  const offer = homeOfferFor(home.tariffs, line, index)
  const active = activeHomeTariffs(home).length
  const sorted = [...home.tariffs].sort(
    (a, b) => Number(a.status !== 'active') - Number(b.status !== 'active'),
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-xs text-slate-400">
          {t('tariffs.summary', { count: active, max: O.maxActive })}
          <br />
          {t('tariffs.revenue')}:{' '}
          <span className="text-emerald-300 tabular-nums">{formatMoney(estimatedHomeRevenue(home))}</span>
        </div>
        <button
          type="button"
          disabled={active >= O.maxActive}
          onClick={() => setEditing('new')}
          className="flex items-center gap-1.5 rounded-lg bg-signal px-3 py-1.5 text-sm font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
        >
          <Plus className="size-4" /> {t('tariffs.new')}
        </button>
      </div>

      <ul className="space-y-2">
        {sorted.map((tar) => {
          const customers = homeTariffCustomers(home, tar.id)
          const value = homeMarketValue(tar, index)
          const total = effectiveHomePrice(tar, 0)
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
                    {retired && (
                      <span className="rounded bg-amber-400/20 px-1.5 text-[10px] text-amber-200 uppercase">
                        {t('tariffs.retired')}
                      </span>
                    )}
                    {!bookable(tar, line) && (
                      <span className="rounded bg-red-400/20 px-1.5 text-[10px] text-red-200 uppercase">
                        {t('homeTariffs.tooFast')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400">{homeTariffSummary(t, tar)}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{formatPrice(tar.price)}</div>
                  <div className={`text-[11px] tabular-nums ${priceColor(total / value)}`}>
                    {t('homeTariffs.vsMarket', { total: formatPrice(total), value: formatPrice(value) })}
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
                          if (!r.ok) showToast('error', t(`tariffError.${r.errors[0]}`, { max: O.maxActive }))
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
      <p className="text-[11px] text-slate-500">{t('homeTariffs.help', { line })}</p>
    </div>
  )
}

/** Formular für einen Heiminternet-Tarif mit Live-Bewertung. */
function HomeTariffEditor({ tariff, onClose }: { tariff: HomeTariff | null; onClose: () => void }) {
  const { t } = useTranslation()
  const tariffs = useGameStore((s) => s.game.home.tariffs)
  const image = useGameStore((s) => s.game.image)
  const create = useGameStore((s) => s.createHomeTariff)
  const update = useGameStore((s) => s.updateHomeTariff)
  const showToast = useUiStore((s) => s.showToast)
  const line = useBestLineMbit()
  const index = useHomePriceIndex()
  const [draft, setDraft] = useState<HomeTariffSpec>(() => {
    if (!tariff) return { ...START_HOME_TARIFF, name: '' }
    const { id: _id, status: _status, ...spec } = tariff
    return spec
  })
  const set = (patch: Partial<HomeTariffSpec>) => setDraft((d) => ({ ...d, ...patch }))

  const errors = validateHomeTariff(draft)
  const value = homeMarketValue(draft, index)
  const total = effectiveHomePrice(draft, 0)
  const ratio = total / value
  const others = tariffs.filter((x) => x.id !== tariff?.id)
  const preview = homeOfferFor([...others, { ...draft, id: -1, status: 'active' }], line, index)
  const without = homeOfferFor(others, line, index)
  const sat = homeSatisfactionOf(
    { ...draft, id: -1, status: 'active' },
    { technology: lineTech(line) },
    index,
    0,
    1,
    image,
  )
  const tips: string[] = []
  if (!bookable(draft, line)) tips.push(t('homeTariffs.tipTooFast', { line }))
  if (ratio > 1.3) tips.push(t('tariffEditor.tipExpensive'))
  if (ratio < 0.7) tips.push(t('tariffEditor.tipCheap'))

  const save = () => {
    const r = tariff ? update(tariff.id, draft) : create(draft)
    if (!r.ok) return showToast('error', t(`tariffError.${r.errors[0]}`, { max: O.maxActive }))
    showToast(
      'success',
      t(tariff ? 'tariffEditor.saved' : 'tariffEditor.created', { name: draft.name.trim() }),
    )
    onClose()
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onClose}
        className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
      >
        <ArrowLeft className="size-3.5" /> {t('tariffEditor.back')}
      </button>
      <h3 className="text-base font-semibold">
        {tariff ? t('homeTariffs.editTitle') : t('homeTariffs.newTitle')}
      </h3>
      <Field label={t('tariffEditor.name')}>
        <input
          value={draft.name}
          maxLength={O.maxNameLength}
          placeholder={t('homeTariffs.namePlaceholder')}
          onChange={(e) => set({ name: e.target.value })}
          className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm outline-none focus:border-signal"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <MoneyInput label={t('homeTariffs.price')} value={draft.price} onChange={(price) => set({ price })} />
        <MoneyInput
          label={t('homeTariffs.routerFee')}
          value={draft.routerFee}
          onChange={(routerFee) => set({ routerFee })}
        />
        <MoneyInput
          label={t('homeTariffs.setupFee')}
          value={draft.setupFee}
          onChange={(setupFee) => set({ setupFee })}
        />
        <MoneyInput
          label={t('homeTariffs.comboDiscount')}
          value={draft.comboDiscount}
          onChange={(comboDiscount) => set({ comboDiscount })}
        />
      </div>
      <Field label={t('homeTariffs.speed')}>
        <div className="flex flex-wrap gap-1">
          {O.speedsMbit.map((v) => (
            <Chip key={v} active={draft.speedMbit === v} dim={v > line} onClick={() => set({ speedMbit: v })}>
              {v}
            </Chip>
          ))}
          <span className="ml-1 self-center text-xs text-slate-500">Mbit/s</span>
        </div>
      </Field>
      <Field label={t('homeTariffs.extras')}>
        <div className="flex gap-1">
          <Chip active={draft.phone} onClick={() => set({ phone: !draft.phone })}>
            {t('homeTariffs.phone')}
          </Chip>
          <Chip active={draft.tv} onClick={() => set({ tv: !draft.tv })}>
            {t('homeTariffs.tv')}
          </Chip>
        </div>
      </Field>
      <Field label={t('tariffEditor.term')}>
        <div className="flex gap-1">
          {O.termMonths.map((n) => (
            <Chip key={n} active={draft.termMonths === n} onClick={() => set({ termMonths: n })}>
              {n === 1 ? t('tariffs.noTerm') : t('tariffs.term', { n })}
            </Chip>
          ))}
        </div>
      </Field>

      <section className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
        <h4 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">
          {t('homeTariffs.analysis', { line })}
        </h4>
        <Line label={t('homeTariffs.total')} value={formatPrice(total)} />
        <Line label={t('tariffEditor.marketValue')} value={formatPrice(value)} />
        <Line
          label={t('tariffEditor.priceVsMarket')}
          value={
            <span className={priceColor(ratio)}>{Number.isFinite(ratio) ? formatPercent(ratio) : '–'}</span>
          }
        />
        <Line
          label={t('tariffEditor.attraction')}
          value={homeAttraction(draft, index).toFixed(2).replace('.', ',')}
        />
        <Line label={t('tariffEditor.share')} value={formatPercent(preview.shares.get(-1) ?? 0)} />
        <Line
          label={t('homeTariffs.adoption')}
          value={`${formatPercent(without.adoption)} → ${formatPercent(preview.adoption)}`}
        />
        <Line
          label={t('tariffEditor.satisfaction')}
          value={<span className={LEVEL_TEXT[satisfactionLevel(sat.total)]}>{formatPercent(sat.total)}</span>}
        />
        {tips.length > 0 && (
          <ul className="mt-2 space-y-1">
            {tips.map((tip) => (
              <li key={tip} className="flex gap-1.5 text-xs text-amber-200">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0" /> {tip}
              </li>
            ))}
          </ul>
        )}
      </section>
      {errors.length > 0 && (
        <p className="text-xs text-red-300">{errors.map((e) => t(`tariffError.${e}`)).join(' ')}</p>
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:bg-white/10"
        >
          {t('tariffEditor.cancel')}
        </button>
        <button
          type="button"
          disabled={errors.length > 0}
          onClick={save}
          className="rounded-lg bg-signal px-4 py-1.5 text-sm font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
        >
          {tariff ? t('tariffEditor.save') : t('tariffEditor.create')}
        </button>
      </div>
      <p className="text-[11px] text-slate-500">{t('homeTariffs.note')}</p>
    </div>
  )
}

/** Technik zur Leitungsgeschwindigkeit (für die Bewertung im Editor). */
function lineTech(line: number) {
  return (
    (Object.keys(HOME_TECH) as (keyof typeof HOME_TECH)[]).find((k) => HOME_TECH[k].speedMbit >= line) ??
    'fiber'
  )
}

function MoneyInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) {
  const [text, setText] = useState(String(value).replace('.', ','))
  return (
    <Field label={label}>
      <div className="flex items-center gap-1.5">
        <input
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            onChange(e.target.value.trim() === '' ? Number.NaN : Number(e.target.value.replace(',', '.')))
          }}
          className="w-24 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-right text-sm tabular-nums outline-none focus:border-signal"
        />
        <span className="text-sm text-slate-400">€</span>
      </div>
    </Field>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-xs text-slate-400">{label}</div>
      {children}
    </div>
  )
}

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-slate-400">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}

function Chip({
  active,
  dim,
  onClick,
  children,
}: {
  active: boolean
  dim?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-w-9 rounded-md border px-2 py-1 text-xs tabular-nums ${
        active
          ? 'border-signal bg-signal/20 text-signal'
          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
      } ${dim && !active ? 'opacity-50' : ''}`}
    >
      {children}
    </button>
  )
}
