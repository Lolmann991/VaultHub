import type { ReactNode } from 'react'
import { Bot } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { upgradeBacklog } from '../../../game/automation'
import { AUTO_UPGRADE } from '../../../game/data/automation'
import { HOME_TECH_ORDER } from '../../../game/data/home'
import { MAST_GENERATIONS, MASTS } from '../../../game/data/network'
import { useGameStore } from '../../../store/gameStore'
import { formatMoney, formatMoneyCompact, formatNumber } from '../../common/format'

/** Upgrade-Automatik im Netzausbau: Monatsbudget und Ziel-Technik für Masten und Ortsnetze. */
export function UpgradeAutomation() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const set = useGameStore((s) => s.setUpgradeSettings)
  const a = game.automation
  const tech = game.network.tech
  const backlog = upgradeBacklog(game)
  const on = a.upgrade.budget > 0

  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-1.5 text-xs tracking-widest text-slate-500 uppercase">
        <Bot className="size-3.5" /> {t('autoUpgrade.title')}
      </h3>
      <ChipRow label={t('autoUpgrade.budget')}>
        {AUTO_UPGRADE.budgets.map((b) => (
          <Chip key={b} active={a.upgrade.budget === b} onClick={() => set({ budget: b })}>
            {b === 0
              ? t('autoUpgrade.off')
              : b < 1_000_000
                ? t('autoUpgrade.thousand', { value: b / 1000 })
                : formatMoneyCompact(b)}
          </Chip>
        ))}
      </ChipRow>
      <ChipRow label={t('autoUpgrade.masts')}>
        <Chip active={a.upgrade.mastTarget === null} onClick={() => set({ mastTarget: null })}>
          {t('autoUpgrade.none')}
        </Chip>
        {MAST_GENERATIONS.slice(1).map((g) => (
          <Chip
            key={g}
            active={a.upgrade.mastTarget === g}
            disabled={!tech.mastGenerations.includes(g)}
            onClick={() => set({ mastTarget: g })}
            title={t('autoUpgrade.mastHint', { generation: g, radius: MASTS[g].radiusKm })}
          >
            {t('autoUpgrade.upTo', { target: g })}
          </Chip>
        ))}
      </ChipRow>
      <ChipRow label={t('autoUpgrade.homes')}>
        <Chip active={a.upgrade.homeTarget === null} onClick={() => set({ homeTarget: null })}>
          {t('autoUpgrade.none')}
        </Chip>
        {HOME_TECH_ORDER.slice(1).map((x) => (
          <Chip
            key={x}
            active={a.upgrade.homeTarget === x}
            disabled={!tech.homeTechs.includes(x)}
            onClick={() => set({ homeTarget: x })}
          >
            {t('autoUpgrade.upTo', { target: t(`homeTech.${x}`) })}
          </Chip>
        ))}
      </ChipRow>
      <div className="mt-1.5 space-y-0.5 text-xs text-slate-300 tabular-nums">
        <Line
          label={t('autoUpgrade.spent')}
          value={on ? `${formatMoney(Math.round(a.upgradeSpent))} / ${formatMoney(a.upgrade.budget)}` : '–'}
        />
        <Line
          label={t('autoUpgrade.thisMonth')}
          value={t('autoUpgrade.counts', { masts: a.upgradedMasts, homes: a.upgradedHomes })}
        />
        <Line
          label={t('autoUpgrade.backlog')}
          value={`${t('autoUpgrade.counts', { masts: formatNumber(backlog.masts), homes: formatNumber(backlog.homes) })} · ${formatMoneyCompact(backlog.cost)}`}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">
        {t('autoUpgrade.help', {
          fee: formatMoney(AUTO_UPGRADE.monthlyFee),
          reserve: formatMoney(AUTO_UPGRADE.reserve),
        })}
      </p>
    </section>
  )
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
      <span className="w-20 shrink-0 text-slate-400">{label}</span>
      {children}
    </div>
  )
}

function Chip({
  active,
  disabled,
  onClick,
  title,
  children,
}: {
  active: boolean
  disabled?: boolean
  onClick: () => void
  title?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`rounded-md border px-2 py-0.5 disabled:opacity-35 ${active ? 'border-signal bg-signal/15 text-signal' : 'border-white/10 text-slate-300 hover:bg-white/10'}`}
    >
      {children}
    </button>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-400">{label}</span>
      <span>{value}</span>
    </div>
  )
}
