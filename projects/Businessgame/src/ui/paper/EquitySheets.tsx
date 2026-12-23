import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../game/calendar'
import { EQUITY, INVESTORS_BY_ID } from '../../game/data/equity'
import { VICTORY } from '../../game/data/victory'
import { companyValue, investorQuote, ipoQuote, ownShare } from '../../game/equity'
import { gameStats } from '../../game/victory'
import { useGameStore } from '../../store/gameStore'
import { currentPlaySeconds } from '../../store/saveStore'
import { useUiStore } from '../../store/uiStore'
import { equityErrorText } from '../common/equityText'
import { formatDate, formatMoney, formatNumber, formatPercent, formatPrice } from '../common/format'
import { PaperRow, Sheet } from './Sheet'

const BUTTON_MAIN =
  'rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10 disabled:opacity-40'
const BUTTON = 'rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5'

/** Beteiligungsvertrag mit einem Investor: Angebot oder abgeschlossener Vertrag. */
export function InvestorSheet({ id }: { id: string }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const accept = useGameStore((s) => s.acceptInvestor)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const spec = INVESTORS_BY_ID[id]
  if (!spec) return null
  const holding = game.equity.holders.find((h) => h.investorId === id)
  const offer = holding ? null : investorQuote(game, id)
  const name = t(`investor.${id}.name`)
  const error = offer && !offer.ok ? offer.error : null

  return (
    <Sheet rotate={0.9} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{name}</div>
      <h2 className="text-lg leading-tight font-bold">{t('investorPaper.title')}</h2>
      <p className="mt-1 text-xs opacity-75">
        {t('investorPaper.between', { company: game.companyName, investor: name })}
      </p>
      <p className="mt-1 font-hand text-sm leading-5">{t(`investor.${id}.pitch`)}</p>
      <div className="mt-2">
        <PaperRow label={t('investorPaper.stake')} value={formatPercent(spec.stake)} />
        {holding ? (
          <>
            <PaperRow label={t('investorPaper.paid')} value={formatMoney(holding.paid)} />
            <PaperRow label={t('investorPaper.shares')} value={formatNumber(holding.shares)} />
            <PaperRow label={t('abroadPaper.signedOn')} value={formatDate(dayToDate(holding.day))} />
          </>
        ) : offer?.ok ? (
          <>
            <PaperRow label={t('investorPaper.value')} value={formatMoney(companyValue(game).value)} />
            <PaperRow label={t('investorPaper.discount')} value={formatPercent(1 - spec.discount)} />
            <PaperRow label={t('investorPaper.amount')} value={formatMoney(offer.quote.net)} />
            <PaperRow label={t('investorPaper.ownAfter')} value={formatPercent(offer.quote.ownShareAfter)} />
          </>
        ) : (
          <PaperRow label={t('investorPaper.minValue')} value={formatMoney(spec.minValue)} />
        )}
      </div>
      <p className="mt-2 text-xs leading-5 opacity-80">
        {t('investorPaper.clauses', { payout: formatPercent(EQUITY.payoutRatio) })}
      </p>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="h-7 border-b border-ink/50 font-hand text-xl leading-7">
            {holding ? game.companyName : ''}
          </div>
          <div className="text-[10px] opacity-60">{t('investorPaper.signature')}</div>
        </div>
        {holding && (
          <span className="stamp -rotate-12 text-xs text-emerald-800">{t('investorPaper.stamp')}</span>
        )}
      </div>
      {error && (
        <p className="mt-2 text-xs text-stamp">
          {equityErrorText(t, error, game.day, game.equity.lastRoundDay, spec.minValue)}
        </p>
      )}
      <div className="mt-3 flex items-center justify-end gap-3">
        {offer?.ok && (
          <button
            type="button"
            className={BUTTON_MAIN}
            onClick={() => {
              const r = accept(id)
              if (!r.ok)
                return showToast(
                  'error',
                  equityErrorText(t, r.error, game.day, game.equity.lastRoundDay, spec.minValue),
                )
              showToast('success', t('stock.investorSigned', { investor: name }))
            }}
          >
            {t('loanPaper.sign')}
          </button>
        )}
        <button type="button" onClick={() => showDocument(null)} className={BUTTON}>
          {holding ? t('report.file') : t('loanPaper.decline')}
        </button>
      </div>
    </Sheet>
  )
}

/** Börsengang: Angebot des Bankenkonsortiums mit wählbarem Anteil neuer Aktien. */
export function IpoSheet() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const goPublic = useGameStore((s) => s.goPublic)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const [stake, setStake] = useState<number>(EQUITY.ipoStakes[0])
  const e = game.equity
  const q = e.listed ? null : ipoQuote(game, stake)

  return (
    <Sheet rotate={-0.7} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('ipoPaper.bank')}</div>
      <h2 className="text-lg leading-tight font-bold">{t('ipoPaper.title')}</h2>
      <p className="mt-1 text-xs opacity-75">{t('ipoPaper.intro', { company: game.companyName })}</p>
      {e.listed ? (
        <div className="mt-2">
          <PaperRow label={t('ipoPaper.listedOn')} value={formatDate(dayToDate(e.ipoDay ?? game.day))} />
          <PaperRow label={t('ipoPaper.firstPrice')} value={formatPrice(e.priceHistory[0]?.price ?? 0)} />
        </div>
      ) : (
        <>
          <div className="mt-2 text-xs font-semibold">{t('ipoPaper.chooseStake')}</div>
          <div className="mt-1 flex gap-1">
            {EQUITY.ipoStakes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStake(s)}
                aria-pressed={s === stake}
                className={`flex-1 rounded border px-2 py-0.5 text-sm ${
                  s === stake ? 'border-ink/60 bg-ink/10 font-semibold' : 'border-ink/25 hover:bg-ink/5'
                }`}
              >
                {formatPercent(s)}
              </button>
            ))}
          </div>
          <div className="mt-2">
            <PaperRow label={t('investorPaper.value')} value={formatMoney(companyValue(game).value)} />
            {q?.ok && (
              <>
                <PaperRow label={t('ipoPaper.price')} value={formatPrice(q.quote.price)} />
                <PaperRow label={t('ipoPaper.shares')} value={formatNumber(q.quote.shares)} />
                <PaperRow label={t('ipoPaper.gross')} value={formatMoney(q.quote.gross)} />
                <PaperRow label={t('ipoPaper.fee')} value={formatMoney(-q.quote.fee)} />
                <PaperRow label={t('investorPaper.amount')} value={formatMoney(q.quote.net)} />
                <PaperRow label={t('investorPaper.ownAfter')} value={formatPercent(q.quote.ownShareAfter)} />
              </>
            )}
          </div>
        </>
      )}
      <p className="mt-2 text-xs leading-5 opacity-80">
        {t('ipoPaper.clauses', { payout: formatPercent(EQUITY.payoutRatio) })}
      </p>
      {q && !q.ok && (
        <p className="mt-2 text-xs text-stamp">{equityErrorText(t, q.error, game.day, e.lastRoundDay)}</p>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        {e.listed ? (
          <span className="stamp -rotate-6 text-xs text-emerald-800">{t('ipoPaper.stamp')}</span>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {q?.ok && (
            <button
              type="button"
              className={BUTTON_MAIN}
              onClick={() => {
                const r = goPublic(stake)
                if (!r.ok) return showToast('error', equityErrorText(t, r.error, game.day, e.lastRoundDay))
                showToast('success', t('stock.ipoDone'))
              }}
            >
              {t('ipoPaper.go')}
            </button>
          )}
          <button type="button" onClick={() => showDocument(null)} className={BUTTON}>
            {e.listed ? t('report.file') : t('loanPaper.decline')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}

/** Siegesurkunde: die ganze Welt ist versorgt. Danach geht das Spiel weiter. */
export function VictorySheet() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const setSpeed = useGameStore((s) => s.setSpeed)
  const showDocument = useUiStore((s) => s.showDocument)
  const v = game.victory
  const stats = v?.stats ?? gameStats(game)
  const seconds = currentPlaySeconds()

  return (
    <Sheet rotate={-0.5} wide>
      <div className="text-center">
        <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('victoryPaper.office')}</div>
        <h2 className="mt-1 font-hand text-3xl leading-tight font-bold">{t('victoryPaper.title')}</h2>
        <div className="mt-1 text-sm opacity-75">{formatDate(dayToDate(v?.day ?? game.day))}</div>
      </div>
      <p className="mt-3 text-sm leading-6">
        {t('victoryPaper.body', {
          company: game.companyName,
          supply: formatPercent(VICTORY.supplyShare),
          surface: formatPercent(VICTORY.surfaceShare),
        })}
      </p>
      <div className="mt-2">
        <PaperRow
          label={t('victoryPaper.gameTime')}
          value={t('victoryPaper.span', {
            from: formatDate(dayToDate(0)),
            to: formatDate(dayToDate(stats.days)),
          })}
        />
        <PaperRow
          label={t('victoryPaper.realTime')}
          value={t('victoryPaper.hours', {
            hours: Math.floor(seconds / 3600),
            minutes: Math.floor(seconds / 60) % 60,
          })}
        />
        <PaperRow label={t('victoryPaper.revenue')} value={formatMoney(stats.revenue)} />
        <PaperRow label={t('victoryPaper.mobile')} value={formatNumber(stats.mobileCustomers)} />
        <PaperRow label={t('victoryPaper.home')} value={formatNumber(stats.homeCustomers)} />
        <PaperRow label={t('victoryPaper.masts')} value={formatNumber(stats.masts)} />
        <PaperRow label={t('victoryPaper.dataCenters')} value={formatNumber(stats.dataCenters)} />
        <PaperRow label={t('victoryPaper.cables')} value={`${formatNumber(stats.cableKm)} km`} />
        <PaperRow label={t('victoryPaper.satellites')} value={formatNumber(stats.satellites)} />
        <PaperRow label={t('victoryPaper.countries')} value={formatNumber(stats.countries)} />
        <PaperRow label={t('victoryPaper.ownShare')} value={formatPercent(ownShare(game.equity))} />
      </div>
      <p className="mt-2 font-hand text-sm leading-6">{t('victoryPaper.endless')}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className="stamp -rotate-12 text-sm text-emerald-800">{t('victoryPaper.stamp')}</span>
        <button
          type="button"
          onClick={() => {
            showDocument(null)
            setSpeed(1)
          }}
          className={BUTTON_MAIN}
        >
          {t('victoryPaper.continue')}
        </button>
      </div>
    </Sheet>
  )
}
