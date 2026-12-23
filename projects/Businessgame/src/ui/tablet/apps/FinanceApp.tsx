import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { totalDebt } from '../../../game/banking/loans'
import { BALANCING } from '../../../game/data/balancing'
import { FINANCING_CATEGORIES, LEDGER_CATEGORIES, ledgerTotals, type Ledger } from '../../../game/finance'
import type { MonthlyReport } from '../../../game/state'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import {
  formatMoney,
  formatMoneyCompact,
  formatMoneySigned,
  formatMonth,
  formatMonthShort,
} from '../../common/format'
import { LoansTab } from './LoansTab'
import { StockTab } from './StockTab'
import { SubsidiesTab } from './SubsidiesTab'

const TABS = ['overview', 'loans', 'subsidies', 'stock'] as const
type FinanceTab = (typeof TABS)[number]

/** Finanz-App mit Reitern: Übersicht, Kredite, Förderung, Börse. */
export function FinanceApp() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<FinanceTab>('overview')
  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-xl bg-black/20 p-1" role="tablist">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs ${
              tab === id ? 'bg-signal/20 text-signal' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            {t(`finance.tab.${id}`)}
          </button>
        ))}
      </div>
      {tab === 'overview' ? (
        <Overview />
      ) : tab === 'loans' ? (
        <LoansTab />
      ) : tab === 'subsidies' ? (
        <SubsidiesTab />
      ) : (
        <StockTab />
      )}
    </div>
  )
}

/** Übersicht: Kontostand, laufender Monat nach Kategorien, Verlauf, Monatsberichte. */
function Overview() {
  const { t } = useTranslation()
  const money = useGameStore((s) => s.game.money)
  const ledger = useGameStore((s) => s.game.ledger)
  const reports = useGameStore((s) => s.game.reports)
  const monthsInRed = useGameStore((s) => s.game.monthsInRed)
  const debt = useGameStore((s) => totalDebt(s.game))
  const showDocument = useUiStore((s) => s.showDocument)

  return (
    <div className="space-y-5">
      <section>
        <div className="text-xs text-slate-400">{t('finance.balance')}</div>
        <div
          className={`text-3xl font-semibold tabular-nums ${money < 0 ? 'text-red-400' : 'text-emerald-300'}`}
        >
          {formatMoney(money)}
        </div>
        {monthsInRed > 0 && (
          <div className="mt-1 text-xs text-red-400">
            {t('finance.redWarning', { months: monthsInRed, max: BALANCING.bankruptcyMonthsInRed })}
          </div>
        )}
        {debt > 0 && (
          <div className="mt-1 text-xs text-slate-400">{t('finance.debt', { money: formatMoney(debt) })}</div>
        )}
      </section>

      <section>
        <h3 className="mb-1 text-xs tracking-widest text-slate-500 uppercase">{t('finance.currentMonth')}</h3>
        <LedgerTable ledger={ledger} />
      </section>

      <section>
        <h3 className="mb-2 text-xs tracking-widest text-slate-500 uppercase">{t('finance.history')}</h3>
        {reports.length === 0 ? (
          <p className="text-sm text-slate-400">{t('finance.noHistory')}</p>
        ) : (
          <HistoryChart reports={reports.slice(-12)} />
        )}
      </section>

      {reports.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs tracking-widest text-slate-500 uppercase">{t('finance.reports')}</h3>
          <ul className="divide-y divide-white/5 text-sm">
            {reports
              .map((r, i) => ({ r, i }))
              .reverse()
              .slice(0, 12)
              .map(({ r, i }) => (
                <li key={i} className="flex items-center justify-between py-1.5">
                  <span>{formatMonth(r.year, r.month)}</span>
                  <span className={`tabular-nums ${r.net < 0 ? 'text-red-300' : 'text-emerald-300'}`}>
                    {formatMoneySigned(r.net)}
                  </span>
                  <button
                    type="button"
                    className="text-xs text-signal hover:underline"
                    onClick={() => showDocument({ kind: 'report', index: i })}
                  >
                    {t('finance.open')}
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Tabelle aller Kategorien mit Buchungen, Einnahmen zuerst. */
export function LedgerTable({
  ledger,
  variant = 'tablet',
}: {
  ledger: Ledger
  variant?: 'tablet' | 'paper'
}) {
  const { t } = useTranslation()
  const byValue = (a: string, b: string) => (ledger[b as never] ?? 0) - (ledger[a as never] ?? 0)
  const rows = LEDGER_CATEGORIES.filter((c) => ledger[c] && !FINANCING_CATEGORIES.includes(c)).sort(byValue)
  const financing = LEDGER_CATEGORIES.filter((c) => ledger[c] && FINANCING_CATEGORIES.includes(c))
  const totals = ledgerTotals(ledger)
  const line = variant === 'paper' ? 'border-ink/15' : 'border-white/5'
  const pos = variant === 'paper' ? 'text-emerald-800' : 'text-emerald-300'
  const neg = variant === 'paper' ? 'text-stamp' : 'text-red-300'

  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.length + financing.length === 0 && (
          <tr>
            <td className="py-1 opacity-60">{t('report.noEntries')}</td>
          </tr>
        )}
        {rows.map((c) => (
          <tr key={c} className={`border-b ${line}`}>
            <td className="py-1">{t(`category.${c}`)}</td>
            <td className={`py-1 text-right tabular-nums ${(ledger[c] ?? 0) < 0 ? neg : pos}`}>
              {formatMoneySigned(ledger[c] ?? 0)}
            </td>
          </tr>
        ))}
        {financing.length > 0 && (
          <>
            <tr className={`border-b ${line} italic`}>
              <td className="py-1">{t('report.operating')}</td>
              <td className={`py-1 text-right tabular-nums ${totals.operating < 0 ? neg : pos}`}>
                {formatMoneySigned(totals.operating)}
              </td>
            </tr>
            {financing.map((c) => (
              <tr key={c} className={`border-b ${line}`}>
                <td className="py-1">{t(`category.${c}`)}</td>
                <td className="py-1 text-right tabular-nums opacity-80">
                  {formatMoneySigned(ledger[c] ?? 0)}
                </td>
              </tr>
            ))}
          </>
        )}
        <tr className="font-semibold">
          <td className="pt-1.5">{t('report.net')}</td>
          <td className={`pt-1.5 text-right tabular-nums ${totals.net < 0 ? neg : pos}`}>
            {formatMoneySigned(totals.net)}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

/** Balken für Einnahmen/Ausgaben je Monat, Linie für den Kontostand. Reines SVG, ohne Bibliothek. */
function HistoryChart({ reports }: { reports: MonthlyReport[] }) {
  const { t } = useTranslation()
  const W = 440
  const H = 150
  const PAD = { top: 8, right: 8, bottom: 18, left: 8 }
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const slot = innerW / 12
  const bar = Math.min(12, slot / 3)

  const maxFlow = Math.max(1, ...reports.flatMap((r) => [r.income, r.expenses]))
  const balances = reports.map((r) => r.balance)
  const minB = Math.min(0, ...balances)
  const maxB = Math.max(1, ...balances)
  const yFlow = (v: number) => PAD.top + innerH - (v / maxFlow) * innerH
  const yBal = (v: number) => PAD.top + innerH - ((v - minB) / (maxB - minB || 1)) * innerH
  const x = (i: number) => PAD.left + slot * i + slot / 2

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('finance.history')}>
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke="#334155" />
        {reports.map((r, i) => (
          <g key={i}>
            <rect
              x={x(i) - bar - 1}
              y={yFlow(r.income)}
              width={bar}
              height={PAD.top + innerH - yFlow(r.income)}
              fill="#34d399"
              rx={1.5}
            >
              <title>{`${formatMonth(r.year, r.month)} – ${t('report.income')}: ${formatMoney(r.income)}`}</title>
            </rect>
            <rect
              x={x(i) + 1}
              y={yFlow(r.expenses)}
              width={bar}
              height={PAD.top + innerH - yFlow(r.expenses)}
              fill="#f87171"
              rx={1.5}
            >
              <title>{`${formatMonth(r.year, r.month)} – ${t('report.expenses')}: ${formatMoney(r.expenses)}`}</title>
            </rect>
            <text x={x(i)} y={H - 4} textAnchor="middle" fontSize="9" fill="#94a3b8">
              {formatMonthShort(r.year, r.month)}
            </text>
          </g>
        ))}
        <polyline
          fill="none"
          stroke="#38bdf8"
          strokeWidth={2}
          strokeLinejoin="round"
          points={reports.map((r, i) => `${x(i)},${yBal(r.balance)}`).join(' ')}
        />
        {reports.map((r, i) => (
          <circle key={i} cx={x(i)} cy={yBal(r.balance)} r={2.5} fill="#38bdf8">
            <title>{`${formatMonth(r.year, r.month)} – ${t('finance.legendBalance')}: ${formatMoney(r.balance)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-1 flex gap-4 text-[11px] text-slate-400">
        <Legend color="#34d399" label={t('finance.legendIncome')} />
        <Legend color="#f87171" label={t('finance.legendExpenses')} />
        <Legend
          color="#38bdf8"
          label={`${t('finance.legendBalance')} (${formatMoneyCompact(balances.at(-1) ?? 0)})`}
        />
      </div>
    </div>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block size-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  )
}
