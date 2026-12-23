import { useState, type ReactNode } from 'react'
import { FileSignature, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { creditLine, loanOffer, repaymentQuote } from '../../../game/banking/loans'
import type { Loan } from '../../../game/banking/types'
import { LOAN_TERMS, LOANS, type LoanTerm } from '../../../game/data/finance'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatMoney, formatMoneyCompact, formatRate } from '../../common/format'
import { InfoRow } from '../InfoRow'

/** Finanz-App, Reiter „Kredite“: Kreditrahmen, laufende Kredite mit Sondertilgung, neuer Kredit. */
export function LoansTab() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const line = creditLine(game)
  const loans = game.finance.loans

  return (
    <div className="space-y-5">
      <Section title={t('loans.creditLine')}>
        <InfoRow label={t('loans.companyValue')} value={formatMoney(line.companyValue)} />
        <InfoRow label={t('loans.averageIncome')} value={formatMoney(line.averageIncome)} />
        <InfoRow label={t('loans.limit')} value={formatMoney(line.limit)} />
        <InfoRow label={t('loans.debt')} value={formatMoney(line.debt)} />
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-amber-300"
            style={{ width: `${Math.min(100, (line.debt / Math.max(1, line.limit)) * 100)}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {t('loans.available', { money: formatMoney(line.available) })} · {t('loans.limitHelp')}
        </p>
      </Section>

      <Section title={t('loans.active')}>
        {loans.length === 0 ? (
          <p className="text-sm text-slate-400">{t('loans.none')}</p>
        ) : (
          <ul className="space-y-2">
            {loans.map((l) => (
              <LoanRow key={l.id} loan={l} />
            ))}
          </ul>
        )}
      </Section>

      <NewLoan available={line.available} count={loans.length} />
    </div>
  )
}

function LoanRow({ loan }: { loan: Loan }) {
  const { t } = useTranslation()
  const money = useGameStore((s) => s.game.money)
  const repay = useGameStore((s) => s.repayLoan)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const steps = [...LOANS.repaymentSteps.filter((a) => a < loan.balance), loan.balance]

  return (
    <li className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">
          {formatMoney(loan.amount)} · {formatRate(loan.rate)}
        </span>
        <button
          type="button"
          onClick={() => showDocument({ kind: 'loan', id: loan.id })}
          className="flex items-center gap-1 text-xs text-signal hover:underline"
        >
          <FileText className="size-3.5" /> {t('loans.contract')}
        </button>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-emerald-400"
          style={{ width: `${(1 - loan.balance / loan.amount) * 100}%` }}
        />
      </div>
      <div className="mt-1 text-xs text-slate-400 tabular-nums">
        {t('loans.rowInfo', {
          balance: formatMoney(loan.balance),
          payment: formatMoney(loan.payment),
          months: loan.monthsLeft,
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-slate-400">{t('loans.repay')}</span>
        {steps.map((amount, i) => {
          const q = repaymentQuote(loan, amount)
          const last = i === steps.length - 1
          return (
            <button
              key={amount}
              type="button"
              disabled={money < q.principal + q.fee}
              title={t('loans.repayFee', { fee: formatMoney(q.fee) })}
              onClick={() => {
                const r = repay(loan.id, amount)
                if (!r.ok) showToast('error', t(`loans.error.${r.error}`))
                else
                  showToast(
                    'success',
                    t(last ? 'loans.repaidAll' : 'loans.repaid', { money: formatMoney(q.principal) }),
                  )
              }}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              {last
                ? t('loans.repayRest', { money: formatMoneyCompact(amount) })
                : formatMoneyCompact(amount)}
            </button>
          )
        })}
      </div>
    </li>
  )
}

function NewLoan({ available, count }: { available: number; count: number }) {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const showDocument = useUiStore((s) => s.showDocument)
  const [amount, setAmount] = useState<number | null>(null)
  const [term, setTerm] = useState<LoanTerm>(60)
  const max = Math.floor(available / 10_000) * 10_000
  const amounts: number[] = LOANS.amounts.filter((a) => a <= available)
  if (max >= LOANS.minAmount && !amounts.includes(max)) amounts.push(max)
  const chosen = amount !== null && amount <= available ? amount : null
  const offer = chosen !== null ? loanOffer(game, chosen, term) : null

  if (count >= LOANS.maxLoans) {
    return (
      <Section title={t('loans.new')}>
        <p className="text-sm text-slate-400">{t('loans.error.tooMany', { max: LOANS.maxLoans })}</p>
      </Section>
    )
  }

  return (
    <Section title={t('loans.new')}>
      {amounts.length === 0 ? (
        <p className="text-sm text-slate-400">{t('loans.error.limit')}</p>
      ) : (
        <>
          <div className="mb-1 text-[11px] text-slate-400">{t('loans.amount')}</div>
          <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label={t('loans.amount')}>
            {amounts.map((a) => (
              <Chip key={a} active={chosen === a} onClick={() => setAmount(a)}>
                {a === max && !(LOANS.amounts as readonly number[]).includes(a)
                  ? t('loans.max', { money: formatMoneyCompact(a) })
                  : formatMoneyCompact(a)}
              </Chip>
            ))}
          </div>
          <div className="mb-1 text-[11px] text-slate-400">{t('loans.term')}</div>
          <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label={t('loans.term')}>
            {LOAN_TERMS.map((m) => (
              <Chip key={m} active={term === m} onClick={() => setTerm(m)}>
                {t('loans.years', { count: m / 12 })} · {formatRate(LOANS.baseRate[m])}
              </Chip>
            ))}
          </div>
          {offer?.ok ? (
            <div className="rounded-lg border border-signal/30 bg-signal/10 p-2.5 text-xs">
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                <Stat label={t('loans.rate')} value={formatRate(offer.offer.rate)} />
                <Stat label={t('loans.payment')} value={formatMoney(offer.offer.payment)} />
                <Stat label={t('loans.totalInterest')} value={formatMoney(offer.offer.totalInterest)} />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-slate-400">{t('loans.rateHelp')}</span>
                <button
                  type="button"
                  onClick={() =>
                    showDocument({ kind: 'loanOffer', amount: offer.offer.amount, termMonths: term })
                  }
                  className="flex shrink-0 items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110"
                >
                  <FileSignature className="size-3.5" /> {t('loans.viewContract')}
                </button>
              </div>
            </div>
          ) : offer ? (
            <p className="text-xs text-amber-300">
              {t(`loans.error.${offer.error}`, { max: LOANS.maxLoans })}
            </p>
          ) : (
            <p className="text-xs text-slate-400">{t('loans.chooseAmount')}</p>
          )}
        </>
      )}
    </Section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] text-slate-400">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  )
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-md border px-2 py-1 text-xs tabular-nums ${
        active
          ? 'border-signal bg-signal/20 text-signal'
          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
      }`}
    >
      {children}
    </button>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">{title}</h3>
      {children}
    </section>
  )
}
