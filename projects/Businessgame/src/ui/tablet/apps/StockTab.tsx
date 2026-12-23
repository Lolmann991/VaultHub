import type { ReactNode } from 'react'
import { FileSignature, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EQUITY, INVESTORS } from '../../../game/data/equity'
import { phaseIndex } from '../../../game/data/regions'
import {
  buybackQuote,
  companyValue,
  fairPrice,
  floatShares,
  increaseQuote,
  investorQuote,
  ownShare,
  sharePrice,
} from '../../../game/equity'
import { dayToDate } from '../../../game/calendar'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { equityErrorText } from '../../common/equityText'
import {
  formatMoney,
  formatMoneyCompact,
  formatMonthShort,
  formatMonth,
  formatPercent,
  formatPrice,
} from '../../common/format'
import { InfoRow } from '../InfoRow'

const OWNER_COLORS = { own: '#38bdf8', investors: '#fbbf24', float: '#a78bfa' } as const

/** Finanz-App, Reiter „Börse“: Firmenwert, Eigentümer, Investoren, Börsengang, Kurs, Kapitalmaßnahmen. */
export function StockTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const v = companyValue(game)
  const e = game.equity

  return (
    <div className="space-y-5">
      <Section title={t('stock.value')}>
        <div className="text-2xl font-semibold text-emerald-300 tabular-nums">{formatMoney(v.value)}</div>
        <InfoRow
          label={t('stock.assets', { factor: formatPercent(EQUITY.assetFactor) })}
          value={formatMoney(v.assets)}
        />
        <InfoRow
          label={t('stock.profit', { months: EQUITY.profitMonths })}
          value={formatMoney(Math.max(0, v.profit))}
        />
        <InfoRow label={t('stock.cash')} value={formatMoney(v.cash)} />
        <InfoRow label={t('stock.debt')} value={formatMoney(v.debt > 0 ? -v.debt : 0)} />
        <InfoRow
          label={e.listed ? t('stock.price') : t('stock.fairPrice')}
          value={formatPrice(e.listed ? sharePrice(game) : fairPrice(game))}
        />
        <p className="mt-1 text-xs text-slate-400">{t('stock.valueHelp')}</p>
      </Section>

      <Owners />

      {e.listed ? <Listed /> : <Private />}

      <p className="text-xs text-slate-400">
        {t('stock.dividendHelp', { payout: formatPercent(EQUITY.payoutRatio) })}
        {e.dividendsPaid > 0 && ` ${t('stock.dividendsPaid', { money: formatMoney(e.dividendsPaid) })}`}
      </p>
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

/** Eigentümer als geteilter Balken mit Legende (Spieler, Investoren, Streubesitz). */
function Owners() {
  const { t } = useTranslation()
  const e = useGameStore((s) => s.game.equity)
  const showDocument = useUiStore((s) => s.showDocument)
  const parts = [
    { id: 'own' as const, share: ownShare(e) },
    { id: 'investors' as const, share: e.holders.reduce((s, h) => s + h.shares, 0) / e.totalShares },
    { id: 'float' as const, share: floatShares(e) / e.totalShares },
  ].filter((p) => p.share > 0)

  return (
    <Section title={t('stock.owners')}>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded" role="img" aria-label={t('stock.owners')}>
        {parts.map((p) => (
          <div
            key={p.id}
            className="h-full first:rounded-l last:rounded-r"
            style={{ width: `${p.share * 100}%`, background: OWNER_COLORS[p.id] }}
            title={`${t(`stock.owner.${p.id}`)}: ${formatPercent(p.share)}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
        {parts.map((p) => (
          <span key={p.id} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: OWNER_COLORS[p.id] }} />
            {t(`stock.owner.${p.id}`)} {formatPercent(p.share)}
          </span>
        ))}
      </div>
      {e.holders.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {e.holders.map((h) => (
            <li key={h.investorId} className="flex items-center justify-between gap-2">
              <span>
                {t(`investor.${h.investorId}.name`)}{' '}
                <span className="text-slate-400">{formatPercent(h.shares / e.totalShares)}</span>
              </span>
              <button
                type="button"
                onClick={() => showDocument({ kind: 'investor', id: h.investorId })}
                className="flex items-center gap-1 text-xs text-signal hover:underline"
              >
                <FileText className="size-3.5" /> {t('loans.contract')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/** Vor dem Börsengang: Angebote der Investoren und Voraussetzungen für den Börsengang. */
function Private() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const showDocument = useUiStore((s) => s.showDocument)
  const value = companyValue(game).value
  const phaseOk = phaseIndex(game.regions.phase) >= phaseIndex(EQUITY.ipoMinPhase)
  const valueOk = value >= EQUITY.ipoMinValue
  const open = INVESTORS.filter((i) => !game.equity.holders.some((h) => h.investorId === i.id))

  return (
    <>
      <Section title={t('stock.investors')}>
        {open.length === 0 ? (
          <p className="text-sm text-slate-400">{t('stock.noInvestors')}</p>
        ) : (
          <ul className="space-y-2">
            {open.map((spec) => {
              const q = investorQuote(game, spec.id)
              return (
                <li key={spec.id} className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{t(`investor.${spec.id}.name`)}</span>
                    <span className="text-xs text-slate-400">
                      {t('stock.stakeFor', { stake: formatPercent(spec.stake) })}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {q.ok
                      ? t('stock.offer', { money: formatMoney(q.quote.net) })
                      : equityErrorText(t, q.error, game.day, game.equity.lastRoundDay, spec.minValue)}
                  </div>
                  {q.ok && (
                    <button
                      type="button"
                      onClick={() => showDocument({ kind: 'investor', id: spec.id })}
                      className="mt-1.5 flex items-center gap-1 text-xs text-signal hover:underline"
                    >
                      <FileSignature className="size-3.5" /> {t('stock.viewOffer')}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      <Section title={t('stock.ipo')}>
        <p className="text-sm text-slate-300">{t('stock.ipoHelp')}</p>
        <ul className="mt-1.5 space-y-0.5 text-xs">
          <Check ok={phaseOk} text={t('stock.ipoPhase', { phase: t(`phase.${EQUITY.ipoMinPhase}`) })} />
          <Check ok={valueOk} text={t('stock.ipoValue', { money: formatMoneyCompact(EQUITY.ipoMinValue) })} />
        </ul>
        <button
          type="button"
          disabled={!phaseOk || !valueOk}
          onClick={() => showDocument({ kind: 'ipo' })}
          className="mt-2 flex items-center gap-1.5 rounded-lg bg-signal/20 px-3 py-1.5 text-sm text-signal hover:bg-signal/30 disabled:opacity-40"
        >
          <FileSignature className="size-4" /> {t('stock.ipoOpen')}
        </button>
      </Section>
    </>
  )
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return <li className={ok ? 'text-emerald-300' : 'text-slate-400'}>{`${ok ? '✓' : '○'} ${text}`}</li>
}

/** Nach dem Börsengang: Kursverlauf, Kapitalerhöhung, Aktienrückkauf. */
function Listed() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const increase = useGameStore((s) => s.capitalIncrease)
  const buyback = useGameStore((s) => s.buyback)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const e = game.equity
  const error = (err: string) => equityErrorText(t, err, game.day, e.lastRoundDay)

  return (
    <>
      <Section title={t('stock.chart')}>
        {e.priceHistory.length < 2 ? (
          <p className="text-sm text-slate-400">{t('stock.chartEmpty')}</p>
        ) : (
          <PriceChart history={e.priceHistory} />
        )}
        <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
          <span>{t('stock.sentiment', { value: formatPercent(e.sentiment - 1) })}</span>
          <button
            type="button"
            onClick={() => showDocument({ kind: 'ipo' })}
            className="flex items-center gap-1 text-signal hover:underline"
          >
            <FileText className="size-3.5" /> {t('stock.ipoPaper')}
          </button>
        </div>
      </Section>

      <Section title={t('stock.increase')}>
        <p className="text-xs text-slate-400">{t('stock.increaseHelp')}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {EQUITY.increaseStakes.map((s) => {
            const q = increaseQuote(game, s)
            return (
              <button
                key={s}
                type="button"
                disabled={!q.ok}
                title={q.ok ? undefined : error(q.error)}
                onClick={() => {
                  const r = increase(s)
                  if (!r.ok) return showToast('error', error(r.error))
                  showToast('success', t('stock.increased'))
                }}
                className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs hover:bg-white/10 disabled:opacity-40"
              >
                {t('stock.increaseButton', {
                  stake: formatPercent(s),
                  money: q.ok ? formatMoneyCompact(q.quote.net) : '–',
                })}
              </button>
            )
          })}
        </div>
        {(() => {
          const q = increaseQuote(game, EQUITY.increaseStakes[0])
          return q.ok ? null : <p className="mt-1 text-xs text-amber-300">{error(q.error)}</p>
        })()}
      </Section>

      <Section title={t('stock.buyback')}>
        <p className="text-xs text-slate-400">{t('stock.buybackHelp')}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {EQUITY.buybackStakes.map((s) => {
            const q = buybackQuote(game, s)
            return (
              <button
                key={s}
                type="button"
                disabled={!q.ok}
                title={q.ok ? undefined : error(q.error)}
                onClick={() => {
                  const r = buyback(s)
                  if (!r.ok) return showToast('error', error(r.error))
                  showToast('success', t('stock.boughtBack'))
                }}
                className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs hover:bg-white/10 disabled:opacity-40"
              >
                {t('stock.buybackButton', {
                  stake: formatPercent(s),
                  money: q.ok ? formatMoneyCompact(q.quote.cost) : '–',
                })}
              </button>
            )
          })}
        </div>
      </Section>
    </>
  )
}

/** Kursverlauf als Linie (eine Reihe, keine Legende), Monatspunkte mit Tooltip. Reines SVG. */
function PriceChart({ history }: { history: { day: number; price: number }[] }) {
  const { t } = useTranslation()
  const W = 440
  const H = 140
  const PAD = { top: 10, right: 44, bottom: 18, left: 6 }
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const prices = history.map((p) => p.price)
  const min = Math.min(...prices) * 0.95
  const max = Math.max(...prices) * 1.05
  const x = (i: number) =>
    PAD.left + (history.length === 1 ? innerW / 2 : (i / (history.length - 1)) * innerW)
  const y = (v: number) => PAD.top + innerH - ((v - min) / (max - min || 1)) * innerH
  const last = history.at(-1)!
  const labelEvery = Math.max(1, Math.ceil(history.length / 6))
  const ticks = [min, (min + max) / 2, max]

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('stock.chart')}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#1e293b" />
          <text x={W - PAD.right + 4} y={y(v) + 3} fontSize="9" fill="#94a3b8">
            {formatPrice(v)}
          </text>
        </g>
      ))}
      <polyline
        fill="none"
        stroke="#38bdf8"
        strokeWidth={2}
        strokeLinejoin="round"
        points={history.map((p, i) => `${x(i)},${y(p.price)}`).join(' ')}
      />
      {history.map((p, i) => {
        const d = dayToDate(p.day)
        return (
          <g key={p.day}>
            {i % labelEvery === 0 && (
              <text x={x(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="#94a3b8">
                {formatMonthShort(d.year, d.month)}
              </text>
            )}
            {/* größere unsichtbare Trefferfläche für den Tooltip */}
            <circle cx={x(i)} cy={y(p.price)} r={8} fill="transparent">
              <title>{`${formatMonth(d.year, d.month)}: ${formatPrice(p.price)}`}</title>
            </circle>
          </g>
        )
      })}
      <circle
        cx={x(history.length - 1)}
        cy={y(last.price)}
        r={4}
        fill="#38bdf8"
        stroke="#0f172a"
        strokeWidth={2}
      />
    </svg>
  )
}
