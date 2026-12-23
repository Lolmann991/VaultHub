import { useState } from 'react'
import { Dices } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { loanOffer } from '../../game/banking/loans'
import { dayToDate } from '../../game/calendar'
import { BALANCING } from '../../game/data/balancing'
import { COMPANY_NAME_MAX_LENGTH, COMPANY_NAME_SUGGESTIONS } from '../../game/data/company'
import { LOANS, SUBSIDIES } from '../../game/data/finance'
import { REGION_SETTINGS, type RegionPhase } from '../../game/data/regions'
import { AUCTION } from '../../game/data/events'
import { PARTNER_SETTINGS, PARTNERS_BY_ID } from '../../game/data/partners'
import { signBlocker } from '../../game/partners'
import { abroadBlocker, abroadQuote } from '../../game/abroad'
import { ABROAD } from '../../game/data/automation'
import type { HomeTech } from '../../game/data/home'
import { areaName } from '../common/areaName'
import { partnerEffectText } from '../common/partnerText'
import { messageText } from '../common/messageText'
import { globeView } from '../../globe/globeView'
import { useGameStore } from '../../store/gameStore'
import { useSaveStore } from '../../store/saveStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useUiStore } from '../../store/uiStore'
import {
  formatDate,
  formatMoney,
  formatMonth,
  formatNumber,
  formatPercent,
  formatRate,
  formatRealTime,
} from '../common/format'
import { LedgerTable } from '../tablet/apps/FinanceApp'
import { InvestorSheet, IpoSheet, VictorySheet } from './EquitySheets'
import { PaperRow, Sheet } from './Sheet'

/** Zeigt das aktuelle Papier-Dokument rechts oben (Begrüßung, Monatsbericht, Insolvenz). */
export function PaperDesk() {
  const doc = useUiStore((s) => s.document)
  if (!doc) return null
  switch (doc.kind) {
    case 'welcome':
      return <WelcomeMemo returnable={doc.returnable ?? false} />
    case 'report':
      return <MonthlyReportSheet index={doc.index} />
    case 'gameOver':
      return <GameOverSheet />
    case 'loanOffer':
      return <LoanContractSheet offer={{ amount: doc.amount, termMonths: doc.termMonths }} />
    case 'loan':
      return <LoanContractSheet loanId={doc.id} />
    case 'grant':
      return <GrantSheet id={doc.id} />
    case 'region':
      return <RegionSheet phase={doc.phase} />
    case 'partner':
      return <PartnerSheet id={doc.id} />
    case 'auction':
      return <AuctionSheet />
    case 'event':
      return <EventSheet id={doc.id} />
    case 'abroad':
      return <AbroadSheet iso={doc.iso} homeTech={doc.homeTech} />
    case 'investor':
      return <InvestorSheet id={doc.id} />
    case 'ipo':
      return <IpoSheet />
    case 'victory':
      return <VictorySheet />
  }
}

function WelcomeMemo({ returnable }: { returnable: boolean }) {
  const { t } = useTranslation()
  const close = useUiStore((s) => s.showDocument)
  const openApp = useUiStore((s) => s.setOpenApp)
  const showToast = useUiStore((s) => s.showToast)
  const latest = useSaveStore((s) => s.saves[0])
  const hasSaves = useSaveStore((s) => s.saves.length > 0)
  const [name, setName] = useState<string>(() => randomSuggestion())
  const start = () => useSaveStore.getState().newGame(name)
  const continueLatest = (id: string) =>
    void useSaveStore
      .getState()
      .load(id)
      .then((r) => !r.ok && showToast('error', t(`saves.error.${r.error}`)))

  const returning = latest !== undefined && !returnable
  const newGameForm = (
    <form
      className={returning ? 'mt-1' : 'mt-3'}
      onSubmit={(e) => {
        e.preventDefault()
        start()
      }}
    >
      <label className="text-xs opacity-75" htmlFor="company-name">
        {t('memo.companyName')}
      </label>
      <div className="mt-0.5 flex gap-1">
        <input
          id="company-name"
          value={name}
          maxLength={COMPANY_NAME_MAX_LENGTH}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 border-b border-ink/40 bg-transparent px-1 py-0.5 font-hand text-base outline-none focus:border-stamp"
        />
        <button
          type="button"
          title={t('memo.suggest')}
          aria-label={t('memo.suggest')}
          onClick={() => setName((n) => randomSuggestion(n))}
          className="rounded px-1.5 hover:bg-ink/10"
        >
          <Dices className="size-4" />
        </button>
      </div>
      {returnable && <p className="mt-1.5 text-xs text-stamp">{t('memo.unsavedWarning')}</p>}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="submit"
          className="rounded border border-ink/30 px-3 py-1 text-sm whitespace-nowrap hover:bg-ink/5"
        >
          {t(returnable || returning ? 'memo.startNew' : 'memo.close')}
        </button>
        {returnable && (
          <button type="button" onClick={() => close(null)} className="text-xs underline opacity-75">
            {t('memo.back')}
          </button>
        )}
      </div>
    </form>
  )

  return (
    <Sheet rotate={-2}>
      <div className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-3 bg-yellow-200/70" />
      <h2 className="mb-2 font-hand text-lg font-bold underline decoration-stamp decoration-2">
        {t('memo.title')}
      </h2>
      {returning ? (
        <>
          <p className="font-hand leading-7">{t('memo.welcomeBack')}</p>
          <button
            type="button"
            onClick={() => continueLatest(latest.id)}
            className="mt-1 rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('memo.continue')}
          </button>
          <p className="mt-1 text-xs leading-5 opacity-75">
            {latest.companyName} · {formatDate(dayToDate(latest.day))}
            <br />
            {t('memo.savedAt', { time: formatRealTime(latest.savedAt) })}
          </p>
          <div className="mt-3 border-t border-dashed border-ink/30 pt-2">
            <p className="font-hand text-sm">{t('memo.orNew')}</p>
            {newGameForm}
          </div>
        </>
      ) : (
        <>
          <div className="font-hand">
            <p className="leading-7">{t('memo.body', { money: formatMoney(BALANCING.startMoney) })}</p>
            {!returnable && <p className="mt-2 leading-7">{t('memo.body2')}</p>}
          </div>
          {newGameForm}
        </>
      )}
      {hasSaves && (
        <button
          type="button"
          onClick={() => openApp('saves')}
          className="mt-2 block text-xs underline opacity-75"
        >
          {t('memo.allSaves')}
        </button>
      )}
      <p className="mt-2 font-hand text-xs opacity-60">{t('memo.hint')}</p>
    </Sheet>
  )
}

/** Zufälliger Firmenname aus den Vorschlägen (nicht derselbe wie bisher). */
function randomSuggestion(current?: string): string {
  const options = COMPANY_NAME_SUGGESTIONS.filter((n) => n !== current)
  return options[Math.floor(Math.random() * options.length)] ?? COMPANY_NAME_SUGGESTIONS[0]
}

function MonthlyReportSheet({ index }: { index: number }) {
  const { t } = useTranslation()
  const report = useGameStore((s) => s.game.reports[index])
  const close = useUiStore((s) => s.showDocument)
  const pauseOnReport = useSettingsStore((s) => s.pauseOnReport)
  const setSettings = useSettingsStore((s) => s.set)
  if (!report) return null
  const red = report.balance < 0

  return (
    <Sheet rotate={1.2} wide>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('app.title')}</div>
          <h2 className="text-lg leading-tight font-bold">{t('report.title')}</h2>
          <div className="text-sm opacity-75">{formatMonth(report.year, report.month)}</div>
        </div>
        <span className={`stamp mt-1 -rotate-12 text-xs ${red ? 'text-stamp' : 'text-emerald-800'}`}>
          {red ? t('report.stampRed') : t('report.stampOk')}
        </span>
      </div>

      <div className="mt-3">
        <LedgerTable ledger={report.ledger} variant="paper" />
      </div>

      <div className="mt-3 flex justify-between border-t-2 border-ink/40 pt-1.5 text-sm font-semibold">
        <span>{t('report.balance')}</span>
        <span className={`tabular-nums ${red ? 'text-stamp' : ''}`}>{formatMoney(report.balance)}</span>
      </div>

      {(
        [
          ['report.customers', report.customers],
          ['report.homeCustomers', report.homeCustomers],
        ] as const
      )
        .filter(([, seg]) => seg.total + seg.lost >= 1)
        .map(([key, seg]) => (
          <div key={key} className="mt-2 text-sm">
            <div className="flex justify-between">
              <span>{t(key)}</span>
              <span className="tabular-nums">
                {formatNumber(seg.total)} (+{formatNumber(seg.gained)} / −{formatNumber(seg.lost)})
              </span>
            </div>
            {seg.satisfaction !== null && (
              <div className="flex justify-between">
                <span>{t('report.satisfaction')}</span>
                <span className="tabular-nums">{formatPercent(seg.satisfaction)}</span>
              </div>
            )}
          </div>
        ))}

      {report.monthsInRed > 0 && (
        <p className="mt-2 font-hand text-sm leading-6 text-stamp">
          {t('report.warning', { months: report.monthsInRed, max: BALANCING.bankruptcyMonthsInRed })}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs opacity-75">
          <input
            type="checkbox"
            checked={pauseOnReport}
            onChange={(e) => setSettings({ pauseOnReport: e.target.checked })}
          />
          {t('report.pauseOnReport')}
        </label>
        <button
          type="button"
          onClick={() => close(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('report.file')}
        </button>
      </div>
    </Sheet>
  )
}

function GameOverSheet() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const showDocument = useUiStore((s) => s.showDocument)
  return (
    <Sheet rotate={-1} wide>
      <h2 className="text-xl font-bold">{t('gameOver.title')}</h2>
      <p className="mt-2 text-sm leading-6">
        {t('gameOver.body', { months: BALANCING.bankruptcyMonthsInRed })}
      </p>
      <p className="mt-2 text-xs opacity-70">
        {t('gameOver.stats', { date: formatDate(dayToDate(game.day)), months: game.reports.length })}
      </p>
      <div className="mt-3 flex items-center justify-between">
        <span className="stamp -rotate-6 text-lg text-stamp">{t('gameOver.stamp')}</span>
        <button
          type="button"
          onClick={() => showDocument({ kind: 'welcome', returnable: false })}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('gameOver.newGame')}
        </button>
      </div>
    </Sheet>
  )
}

/** Kreditvertrag: als Angebot zum Unterschreiben oder als unterschriebener Vertrag eines laufenden Kredits. */
function LoanContractSheet({
  offer,
  loanId,
}: {
  offer?: { amount: number; termMonths: number }
  loanId?: number
}) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const takeLoan = useGameStore((s) => s.takeLoan)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const loan = loanId !== undefined ? game.finance.loans.find((l) => l.id === loanId) : undefined
  const quote = offer ? loanOffer(game, offer.amount, offer.termMonths) : null
  const terms = loan
    ? { amount: loan.amount, termMonths: loan.termMonths, rate: loan.rate, payment: loan.payment }
    : quote?.ok
      ? quote.offer
      : null
  const signed = loan !== undefined

  return (
    <Sheet rotate={-1.4} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('loanPaper.bank')}</div>
      <h2 className="text-lg leading-tight font-bold">{t('loanPaper.title')}</h2>
      <p className="mt-1 text-xs opacity-75">{t('loanPaper.between', { company: game.companyName })}</p>
      {terms ? (
        <div className="mt-2">
          <PaperRow label={t('loanPaper.amount')} value={formatMoney(terms.amount)} />
          <PaperRow label={t('loanPaper.term')} value={t('loanPaper.months', { count: terms.termMonths })} />
          <PaperRow label={t('loanPaper.rate')} value={formatRate(terms.rate)} />
          <PaperRow label={t('loanPaper.payment')} value={formatMoney(terms.payment)} />
          {loan ? (
            <>
              <PaperRow label={t('loanPaper.balance')} value={formatMoney(loan.balance)} />
              <PaperRow label={t('loanPaper.monthsLeft')} value={loan.monthsLeft} />
              <PaperRow label={t('loanPaper.signedOn')} value={formatDate(dayToDate(loan.takenDay))} />
            </>
          ) : (
            quote?.ok && (
              <PaperRow label={t('loanPaper.totalInterest')} value={formatMoney(quote.offer.totalInterest)} />
            )
          )}
          <p className="mt-2 text-xs leading-5 opacity-80">
            {t('loanPaper.clauses', { fee: formatPercent(LOANS.earlyRepaymentFee) })}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-stamp">
          {quote && !quote.ok
            ? t(`loans.error.${quote.error}`, { max: LOANS.maxLoans })
            : t('loanPaper.gone')}
        </p>
      )}

      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="h-7 border-b border-ink/50 font-hand text-xl leading-7">
            {signed ? game.companyName : ''}
          </div>
          <div className="text-[10px] opacity-60">{t('loanPaper.signature')}</div>
        </div>
        {signed && <span className="stamp -rotate-12 text-xs text-emerald-800">{t('loanPaper.stamp')}</span>}
      </div>
      <div className="mt-3 flex items-center justify-end gap-3">
        {offer && quote?.ok && (
          <button
            type="button"
            onClick={() => {
              const r = takeLoan(offer.amount, offer.termMonths)
              if (!r.ok) return showToast('error', t(`loans.error.${r.error}`, { max: LOANS.maxLoans }))
              showToast('success', t('loans.taken', { money: formatMoney(offer.amount) }))
              if (r.id !== undefined) showDocument({ kind: 'loan', id: r.id })
            }}
            className="rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('loanPaper.sign')}
          </button>
        )}
        <button
          type="button"
          onClick={() => showDocument(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {signed ? t('report.file') : t('loanPaper.decline')}
        </button>
      </div>
    </Sheet>
  )
}

/** Förderbescheid: bewilligt (mit Bedingungen) oder abgelehnt. */
function GrantSheet({ id }: { id: number }) {
  const { t } = useTranslation()
  const grant = useGameStore((s) => s.game.finance.grants.find((g) => g.id === id))
  const company = useGameStore((s) => s.game.companyName)
  const city = useGameStore((s) => s.world.cities.find((c) => c.id === grant?.cityId))
  const showDocument = useUiStore((s) => s.showDocument)
  if (!grant) return null
  const spec = SUBSIDIES.programs[grant.program]
  const rejected = grant.status === 'rejected'

  return (
    <Sheet rotate={0.8} wide>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('grantPaper.office')}</div>
          <h2 className="text-lg leading-tight font-bold">{t('grantPaper.title')}</h2>
          <div className="text-sm opacity-75">{formatDate(dayToDate(grant.decisionDay))}</div>
        </div>
        <span className={`stamp mt-1 -rotate-12 text-xs ${rejected ? 'text-stamp' : 'text-emerald-800'}`}>
          {rejected ? t('grantPaper.stampRejected') : t('grantPaper.stampApproved')}
        </span>
      </div>
      <div className="mt-2">
        <PaperRow label={t('grantPaper.applicant')} value={company} />
        <PaperRow label={t('grantPaper.program')} value={t(`subsidy.program.${grant.program}`)} />
        <PaperRow label={t('grantPaper.city')} value={city?.name ?? '?'} />
        {!rejected && (
          <>
            <PaperRow label={t('grantPaper.share')} value={formatPercent(spec.share)} />
            <PaperRow label={t('grantPaper.max')} value={formatMoney(spec.maxPerCity)} />
            {grant.expiresDay !== null && (
              <PaperRow label={t('grantPaper.validUntil')} value={formatDate(dayToDate(grant.expiresDay))} />
            )}
            {grant.status === 'used' && (
              <PaperRow label={t('grantPaper.paid')} value={formatMoney(grant.paid)} />
            )}
          </>
        )}
      </div>
      <p className="mt-2 font-hand text-sm leading-6">
        {rejected
          ? t(`subsidy.rejection.${grant.rejection ?? 'notEligible'}`)
          : t(`grantPaper.condition.${grant.program}`, { city: city?.name ?? '?' })}
      </p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => showDocument(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('report.file')}
        </button>
      </div>
    </Sheet>
  )
}

/** Urkunde zur Freischaltung einer neuen Region. */
function RegionSheet({ phase }: { phase: RegionPhase }) {
  const { t } = useTranslation()
  const company = useGameStore((s) => s.game.companyName)
  const day = useGameStore((s) => s.game.regions.unlockedDay[phase] ?? s.game.day)
  const showDocument = useUiStore((s) => s.showDocument)
  const flyTo = () => {
    globeView.flyTo = REGION_SETTINGS.views[phase]
    showDocument(null)
  }
  return (
    <Sheet rotate={-0.8} wide>
      <div className="text-center">
        <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('regionPaper.office')}</div>
        <h2 className="mt-1 font-hand text-2xl leading-tight font-bold">{t('regionPaper.title')}</h2>
        <div className="mt-1 text-sm opacity-75">{formatDate(dayToDate(day))}</div>
      </div>
      <p className="mt-3 text-sm leading-6">
        {t('regionPaper.body', { company, phase: t(`phase.${phase}`) })}
      </p>
      <p className="mt-2 font-hand text-sm leading-6">{t(`regionPaper.detail.${phase}`)}</p>
      <div className="mt-2 text-right">
        <span className="stamp inline-block -rotate-12 text-xs text-emerald-800">
          {t('regionPaper.stamp')}
        </span>
      </div>
      <div className="mt-3 flex justify-end">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={flyTo}
            className="rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('info.flyTo')}
          </button>
          <button
            type="button"
            onClick={() => showDocument(null)}
            className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
          >
            {t('report.file')}
          </button>
        </div>
      </div>
    </Sheet>
  )
}

/** Partnervertrag: Angebot zum Unterschreiben oder laufender Vertrag. */
function PartnerSheet({ id }: { id: string }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const sign = useGameStore((s) => s.signPartner)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const spec = PARTNERS_BY_ID[id]
  if (!spec) return null
  const contract = game.partners.contracts.find((c) => c.partnerId === id)
  const blocker = contract ? null : signBlocker(game, spec)
  const name = t(`partner.${id}.name`)

  return (
    <Sheet rotate={1.1} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{name}</div>
      <h2 className="text-lg leading-tight font-bold">{t('partnerPaper.title')}</h2>
      <p className="mt-1 text-xs opacity-75">
        {t('partnerPaper.between', { company: game.companyName, partner: name })}
      </p>
      <div className="mt-2">
        <PaperRow label={t('partnerPaper.fee')} value={formatMoney(spec.monthlyFee)} />
        <PaperRow
          label={t('partnerPaper.minTerm')}
          value={t('loanPaper.months', { count: PARTNER_SETTINGS.minMonths })}
        />
        {contract && (
          <PaperRow label={t('abroadPaper.signedOn')} value={formatDate(dayToDate(contract.sinceDay))} />
        )}
      </div>
      <p className="mt-2 text-xs font-semibold">{t('partnerPaper.services')}</p>
      <ul className="list-inside list-disc text-sm">
        {spec.effects.map((e, i) => (
          <li key={i}>{partnerEffectText(t, e)}</li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-5 opacity-80">
        {t('partnerPaper.clauses', { months: PARTNER_SETTINGS.minMonths })}
      </p>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="h-7 border-b border-ink/50 font-hand text-xl leading-7">
            {contract ? game.companyName : ''}
          </div>
          <div className="text-[10px] opacity-60">{t('abroadPaper.signature')}</div>
        </div>
        {contract && (
          <span className="stamp -rotate-12 text-xs text-emerald-800">{t('partnerPaper.stamp')}</span>
        )}
      </div>
      {blocker && (
        <p className="mt-2 text-xs text-stamp">
          {t(`partners.error.${blocker}`, { phase: t(`phase.${spec.minPhase}`) })}
        </p>
      )}
      <div className="mt-3 flex items-center justify-end gap-3">
        {!contract && !blocker && (
          <button
            type="button"
            onClick={() => {
              const r = sign(id)
              if (!r.ok)
                return showToast(
                  'error',
                  t(`partners.error.${r.error}`, { phase: t(`phase.${spec.minPhase}`) }),
                )
              showToast('success', t('partners.signed', { partner: name }))
            }}
            className="rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('loanPaper.sign')}
          </button>
        )}
        <button
          type="button"
          onClick={() => showDocument(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {contract ? t('report.file') : t('loanPaper.decline')}
        </button>
      </div>
    </Sheet>
  )
}

/** Vertrag mit dem Generalunternehmer für den automatischen Ausbau eines Landes. */
function AbroadSheet({ iso, homeTech }: { iso: string; homeTech?: HomeTech }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const start = useGameStore((s) => s.startAbroad)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const contract = game.network.abroad.find((c) => c.iso === iso)
  const offer = contract ? null : abroadQuote(game, world, iso, homeTech)
  if (!contract && !offer?.ok) return null
  const q = offer?.ok ? offer.quote : null
  const blocker = contract ? null : abroadBlocker(game, world, iso)
  const name = areaName(iso)
  const totalDays = contract?.totalDays ?? q!.totalDays
  const generation = contract?.generation ?? q!.generation
  const tech = contract?.homeTech ?? q!.homeTech

  return (
    <Sheet rotate={-0.9} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('abroadPaper.contractor')}</div>
      <h2 className="text-lg leading-tight font-bold">{t('abroadPaper.title', { country: name })}</h2>
      <p className="mt-1 text-xs opacity-75">
        {t('abroadPaper.between', { company: game.companyName, country: name })}
      </p>
      <div className="mt-2">
        {q && <PaperRow label={t('abroadPaper.population')} value={formatNumber(q.population)} />}
        <PaperRow label={t('abroadPaper.network')} value={`${generation} · ${t(`homeTech.${tech}`)}`} />
        <PaperRow label={t('abroadPaper.total')} value={formatMoney(contract?.totalCost ?? q!.totalCost)} />
        <PaperRow
          label={t('abroadPaper.duration')}
          value={t('abroad.months', { count: Math.round(totalDays / (365 / 12)) })}
        />
        <PaperRow label={t('abroadPaper.rate')} value={formatMoney(contract?.monthlyFee ?? q!.monthlyFee)} />
        <PaperRow
          label={t('abroadPaper.operating')}
          value={formatMoney(contract?.operatingFee ?? q!.operatingFee)}
        />
        {q && <PaperRow label={t('abroadPaper.revenue')} value={formatMoney(q.revenue)} />}
        {contract && (
          <PaperRow label={t('abroadPaper.signedOn')} value={formatDate(dayToDate(contract.startDay))} />
        )}
      </div>
      <p className="mt-2 text-xs leading-5 opacity-80">{t('abroadPaper.clauses')}</p>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="h-7 border-b border-ink/50 font-hand text-xl leading-7">
            {contract ? game.companyName : ''}
          </div>
          <div className="text-[10px] opacity-60">{t('abroadPaper.signature')}</div>
        </div>
        {contract && (
          <span className="stamp -rotate-12 text-xs text-emerald-800">
            {contract.doneDay !== null ? t('abroadPaper.stampDone') : t('abroadPaper.stamp')}
          </span>
        )}
      </div>
      {blocker && (
        <p className="mt-2 text-xs text-stamp">{t(`abroad.error.${blocker}`, { max: ABROAD.maxParallel })}</p>
      )}
      <div className="mt-3 flex items-center justify-end gap-3">
        {!contract && !blocker && (
          <button
            type="button"
            onClick={() => {
              const r = start(iso, tech)
              if (!r.ok) return showToast('error', t(`abroad.error.${r.error}`, { max: ABROAD.maxParallel }))
              showToast('success', t('abroad.started', { country: name }))
            }}
            className="rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10"
          >
            {t('loanPaper.sign')}
          </button>
        )}
        <button
          type="button"
          onClick={() => showDocument(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {contract ? t('report.file') : t('loanPaper.decline')}
        </button>
      </div>
    </Sheet>
  )
}

/** Frequenzauktion für 5G: Gebotsstufe wählen. Das Geld wird erst beim Zuschlag fällig. */
function AuctionSheet() {
  const { t } = useTranslation()
  const auction = useGameStore((s) => s.game.events.auction)
  const money = useGameStore((s) => s.game.money)
  const day = useGameStore((s) => s.game.day)
  const company = useGameStore((s) => s.game.companyName)
  const placeBid = useGameStore((s) => s.placeBid)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const [choice, setChoice] = useState<number | null>(auction?.bid ?? 1)
  if (!auction) {
    return (
      <Sheet rotate={-0.6} wide>
        <p className="text-sm">{t('auctionPaper.over')}</p>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => showDocument(null)}
            className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
          >
            {t('report.file')}
          </button>
        </div>
      </Sheet>
    )
  }
  return (
    <Sheet rotate={-0.6} wide>
      <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">{t('auctionPaper.office')}</div>
      <h2 className="text-lg leading-tight font-bold">
        {t('auctionPaper.title', { generation: AUCTION.generation })}
      </h2>
      <div className="text-sm opacity-75">{formatDate(dayToDate(auction.announcedDay))}</div>
      <p className="mt-2 text-sm leading-6">
        {t('auctionPaper.body', {
          company,
          generation: AUCTION.generation,
          date: formatDate(dayToDate(auction.deadlineDay)),
          days: Math.max(0, auction.deadlineDay - day),
        })}
      </p>
      <fieldset className="mt-2 space-y-1">
        <legend className="text-xs font-semibold">{t('auctionPaper.bid')}</legend>
        {AUCTION.bids.map((b, i) => (
          <label
            key={i}
            className={`flex cursor-pointer items-center justify-between gap-2 border-b border-ink/15 py-0.5 text-sm ${money < b.amount ? 'opacity-40' : ''}`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="auction-bid"
                checked={choice === i}
                disabled={money < b.amount}
                onChange={() => setChoice(i)}
              />
              {formatMoney(b.amount)}
            </span>
            <span className="text-xs opacity-75">{t(`auctionPaper.chance.${i}`)}</span>
          </label>
        ))}
      </fieldset>
      <p className="mt-2 font-hand text-sm leading-6">
        {auction.bid !== null
          ? t('auctionPaper.placed', { money: formatMoney(AUCTION.bids[auction.bid]!.amount) })
          : t('auctionPaper.note')}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          disabled={choice === null}
          onClick={() => {
            if (!placeBid(choice)) return showToast('error', t('auctionPaper.error'))
            showToast('success', t('auctionPaper.placedToast'))
            showDocument(null)
          }}
          className="rounded border border-ink/50 bg-ink/5 px-3 py-1 text-sm font-semibold hover:bg-ink/10 disabled:opacity-40"
        >
          {t('auctionPaper.submit')}
        </button>
        <button
          type="button"
          onClick={() => {
            placeBid(null)
            showDocument(null)
          }}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {auction.bid !== null ? t('auctionPaper.withdraw') : t('auctionPaper.skip')}
        </button>
      </div>
    </Sheet>
  )
}

/** Schreiben zu einem Ereignis (Politik, Auktionsergebnis). */
function EventSheet({ id }: { id: number }) {
  const { t } = useTranslation()
  const event = useGameStore((s) => s.game.events.history.find((e) => e.id === id))
  const showDocument = useUiStore((s) => s.showDocument)
  if (!event) return null
  const variant =
    typeof event.params.result === 'string' ? `${event.type}.${event.params.result}` : event.type
  const text = messageText(t, {
    id: 0,
    day: event.day,
    kind: 'info',
    key: `events.${event.type}`,
    params: event.params,
  })
  const positive = event.type === 'subsidyProgram' || event.params.result === 'won'
  return (
    <Sheet rotate={0.6} wide>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10px] tracking-[0.25em] uppercase opacity-60">
            {t(`eventPaper.office.${event.type}`)}
          </div>
          <h2 className="text-lg leading-tight font-bold">{t(`eventPaper.title.${variant}`)}</h2>
          <div className="text-sm opacity-75">{formatDate(dayToDate(event.day))}</div>
        </div>
        <span className={`stamp mt-1 -rotate-12 text-xs ${positive ? 'text-emerald-800' : 'text-stamp'}`}>
          {t(`eventPaper.stamp.${positive ? 'good' : 'notice'}`)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-6">{text}</p>
      <p className="mt-2 font-hand text-sm leading-6">{t(`eventPaper.detail.${variant}`)}</p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={() => showDocument(null)}
          className="rounded border border-ink/30 px-3 py-1 text-sm hover:bg-ink/5"
        >
          {t('report.file')}
        </button>
      </div>
    </Sheet>
  )
}
