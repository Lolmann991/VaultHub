import { useState, type ReactNode } from 'react'
import { ArrowLeft, Lightbulb } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { MastGeneration } from '../../../game/data/network'
import { START_TARIFF, TARIFF_OPTIONS } from '../../../game/data/tariffs'
import { attraction, marketValue, offerFor } from '../../../game/mobile/pricing'
import { satisfactionOf } from '../../../game/mobile/satisfaction'
import { validateTariff } from '../../../game/mobile/tariffs'
import type { MobileTariff, MobileTariffSpec } from '../../../game/mobile/types'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatPercent, formatPrice } from '../../common/format'
import { LEVEL_TEXT, satisfactionLevel } from '../../common/levels'
import { priceColor, useHomePriceIndex, useNetworkGeneration } from './tariffUi'

/** Formular zum Anlegen/Bearbeiten eines Mobilfunktarifs mit Live-Bewertung. */
export function TariffEditor({ tariff, onClose }: { tariff: MobileTariff | null; onClose: () => void }) {
  const { t } = useTranslation()
  const tariffs = useGameStore((s) => s.game.mobile.tariffs)
  const create = useGameStore((s) => s.createTariff)
  const update = useGameStore((s) => s.updateTariff)
  const showToast = useUiStore((s) => s.showToast)
  const gen = useNetworkGeneration()
  const index = useHomePriceIndex()
  const image = useGameStore((s) => s.game.image)
  const mastGenerations = useGameStore((s) => s.game.network.tech.mastGenerations)
  const [draft, setDraft] = useState<MobileTariffSpec>(() => {
    if (!tariff) return { ...START_TARIFF, name: '', termMonths: 12 }
    const { id: _id, status: _status, ...spec } = tariff
    return spec
  })
  const [priceText, setPriceText] = useState(() => (tariff ? String(tariff.price).replace('.', ',') : '9,99'))
  const set = (patch: Partial<MobileTariffSpec>) => setDraft((d) => ({ ...d, ...patch }))

  const errors = validateTariff(draft)
  const value = marketValue(draft, gen, index)
  const ratio = draft.price / value
  const attr = attraction(draft, gen, index)
  // Bewertung im Vergleich zu den übrigen aktiven Tarifen
  const others = tariffs.filter((x) => x.id !== tariff?.id)
  const preview = offerFor([...others, { ...draft, id: -1, status: 'active' }], gen, index)
  const without = offerFor(others, gen, index)
  const sat = satisfactionOf(draft, gen, index, 1, image)

  const tips: string[] = []
  if (gen === '2G' && draft.dataGb !== 0 && (draft.dataGb === 'unlimited' || draft.dataGb > 1))
    tips.push(t('tariffEditor.tipData2G'))
  if (!mastGenerations.includes(draft.maxGeneration))
    tips.push(t('tariffEditor.tipGeneration', { gen: draft.maxGeneration }))
  if (ratio > 1.3) tips.push(t('tariffEditor.tipExpensive'))
  if (ratio < 0.7) tips.push(t('tariffEditor.tipCheap'))

  const save = () => {
    const r = tariff ? update(tariff.id, draft) : create(draft)
    if (!r.ok) {
      showToast('error', t(`tariffError.${r.errors[0]}`, { max: TARIFF_OPTIONS.maxActive }))
      return
    }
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
        {tariff ? t('tariffEditor.editTitle') : t('tariffEditor.newTitle')}
      </h3>

      <Field label={t('tariffEditor.name')}>
        <input
          value={draft.name}
          maxLength={TARIFF_OPTIONS.maxNameLength}
          placeholder={t('tariffEditor.namePlaceholder')}
          onChange={(e) => set({ name: e.target.value })}
          className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm outline-none focus:border-signal"
        />
      </Field>

      <Field label={t('tariffEditor.kind')}>
        <Segmented
          value={draft.kind}
          options={(['contract', 'prepaid'] as const).map((k) => ({
            value: k,
            label: t(`tariffs.kind.${k}`),
          }))}
          onChange={(kind) =>
            set({ kind, termMonths: kind === 'prepaid' ? 1 : draft.termMonths === 1 ? 12 : draft.termMonths })
          }
        />
      </Field>

      <Field label={draft.kind === 'prepaid' ? t('tariffEditor.pricePrepaid') : t('tariffEditor.price')}>
        <div className="flex items-center gap-2">
          <input
            inputMode="decimal"
            value={priceText}
            onChange={(e) => {
              setPriceText(e.target.value)
              const n = Number(e.target.value.replace(',', '.'))
              set({ price: e.target.value.trim() === '' ? Number.NaN : n })
            }}
            className="w-24 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-right text-sm tabular-nums outline-none focus:border-signal"
          />
          <span className="text-sm text-slate-400">€ / {t('tariffEditor.month')}</span>
          <button
            type="button"
            className="ml-auto text-xs text-signal hover:underline"
            onClick={() => {
              set({ price: value })
              setPriceText(String(value).replace('.', ','))
            }}
          >
            {t('tariffEditor.useMarket', { value: formatPrice(value) })}
          </button>
        </div>
      </Field>

      <Field label={t('tariffEditor.data')}>
        <Segmented
          value={draft.dataGb}
          options={TARIFF_OPTIONS.dataGb.map((v) => ({
            value: v,
            label: v === 'unlimited' ? '∞' : String(v).replace('.', ','),
          }))}
          onChange={(dataGb) => set({ dataGb })}
          suffix="GB"
        />
      </Field>

      <Field label={t('tariffEditor.minutes')}>
        <Segmented
          value={draft.minutes}
          options={TARIFF_OPTIONS.minutes.map((v) => ({
            value: v,
            label: v === 'flat' ? t('tariffEditor.flat') : String(v),
          }))}
          onChange={(minutes) => set({ minutes })}
        />
      </Field>

      <Field label={t('tariffEditor.sms')}>
        <Segmented
          value={draft.sms}
          options={TARIFF_OPTIONS.sms.map((v) => ({
            value: v,
            label: v === 'flat' ? t('tariffEditor.flat') : String(v),
          }))}
          onChange={(sms) => set({ sms })}
        />
      </Field>

      <Field label={t('tariffEditor.generation')}>
        <Segmented<MastGeneration>
          value={draft.maxGeneration}
          options={TARIFF_OPTIONS.generations.map((g) => ({ value: g, label: g }))}
          onChange={(maxGeneration) => set({ maxGeneration })}
        />
      </Field>

      {draft.kind === 'contract' && (
        <Field label={t('tariffEditor.term')}>
          <Segmented
            value={draft.termMonths}
            options={TARIFF_OPTIONS.termMonths.map((n) => ({ value: n, label: t('tariffs.term', { n }) }))}
            onChange={(termMonths) => set({ termMonths })}
          />
        </Field>
      )}

      <section className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
        <h4 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">
          {t('tariffEditor.analysis', { gen })}
        </h4>
        <Line label={t('tariffEditor.marketValue')} value={formatPrice(value)} />
        <Line
          label={t('tariffEditor.priceVsMarket')}
          value={
            <span className={priceColor(ratio)}>{Number.isFinite(ratio) ? formatPercent(ratio) : '–'}</span>
          }
        />
        <div className="flex items-center justify-between gap-3 py-1">
          <span className="text-slate-400">{t('tariffEditor.attraction')}</span>
          <span className="h-2 w-32 overflow-hidden rounded-full bg-white/10">
            <span
              className="block h-full rounded-full bg-signal"
              style={{ width: `${Math.min(100, (attr / 2) * 100)}%` }}
            />
          </span>
        </div>
        <Line label={t('tariffEditor.share')} value={formatPercent(preview.shares.get(-1) ?? 0)} />
        <Line
          label={t('tariffEditor.adoption')}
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
      <p className="text-[11px] text-slate-500">{t('tariffEditor.note')}</p>
    </div>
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

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  suffix,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  suffix?: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={o.value === value}
          className={`min-w-9 rounded-md border px-2 py-1 text-xs tabular-nums ${
            o.value === value
              ? 'border-signal bg-signal/20 text-signal'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
          }`}
        >
          {o.label}
        </button>
      ))}
      {suffix && <span className="ml-1 text-xs text-slate-500">{suffix}</span>}
    </div>
  )
}
