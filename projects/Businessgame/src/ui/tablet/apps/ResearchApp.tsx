import { useState, type ReactNode } from 'react'
import {
  ArrowUp,
  Bot,
  Cable,
  CheckCircle2,
  Clock,
  FlaskConical,
  Gauge,
  Lock,
  Plus,
  RadioTower,
  Satellite,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../../game/calendar'
import {
  RESEARCH_BRANCHES,
  RESEARCH_BY_ID,
  RESEARCH_SETTINGS,
  type ResearchBranch,
  type ResearchEffect,
  type ResearchSpec,
} from '../../../game/data/research'
import {
  daysUntilDone,
  missingRequirements,
  remainingCost,
  researchOfBranch,
  researchStatus,
  type ResearchState,
  type ResearchStatus,
} from '../../../game/research'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatDate, formatMoney, formatMoneyCompact, formatPercent } from '../../common/format'

const BRANCH_ICONS: Record<ResearchBranch, LucideIcon> = {
  mobile: RadioTower,
  fixed: Cable,
  efficiency: Gauge,
  satellite: Satellite,
  automation: Bot,
}

const STATUS_STYLE: Record<ResearchStatus, string> = {
  done: 'border-emerald-400/40 bg-emerald-400/10',
  active: 'border-signal bg-signal/15',
  queued: 'border-sky-400/40 bg-sky-400/10',
  available: 'border-white/15 bg-white/5 hover:bg-white/10',
  locked: 'border-white/5 bg-white/[0.02] opacity-60',
  comingLater: 'border-white/5 bg-white/[0.02] opacity-40',
  region: 'border-white/5 bg-white/[0.02] opacity-50',
}

/** Forschungs-App: Budget, laufendes Projekt, Warteschlange und Technologiebaum. */
export function ResearchApp() {
  const { t } = useTranslation()
  const research = useGameStore((s) => s.game.research)
  const day = useGameStore((s) => s.game.day)
  const setBudget = useGameStore((s) => s.setResearchBudget)
  const [selected, setSelected] = useState<string | null>(null)
  const active = research.queue[0] ? RESEARCH_BY_ID[research.queue[0]] : undefined
  const eta = (id: string) => {
    const d = daysUntilDone(research, id)
    return d === null ? null : formatDate(dayToDate(day + d))
  }

  return (
    <div className="space-y-5">
      <Section title={t('research.budget')}>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('research.budget')}>
          {RESEARCH_SETTINGS.budgets.map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={research.budget === b}
              onClick={() => setBudget(b)}
              className={`rounded-md border px-2.5 py-1 text-xs tabular-nums ${
                research.budget === b
                  ? 'border-signal bg-signal/20 text-signal'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {b === 0 ? t('research.budgetOff') : formatMoneyCompact(b)}
            </button>
          ))}
          <span className="ml-1 self-center text-xs text-slate-500">{t('research.perMonth')}</span>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">
          {t('research.spent', { money: formatMoney(research.spent) })} · {t('research.budgetHelp')}
        </p>
      </Section>

      <Section title={t('research.current')}>
        {active ? (
          <div className="rounded-xl border border-signal/40 bg-signal/10 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">{t(`research.tech.${active.id}.name`)}</span>
              <span className="text-xs text-slate-400 tabular-nums">
                {formatMoney(active.cost - remainingCost(research, active))} / {formatMoney(active.cost)}
              </span>
            </div>
            <ProgressBar value={1 - remainingCost(research, active) / active.cost} />
            <p className="mt-1 text-xs text-slate-400">
              {research.budget > 0 ? (
                t('research.eta', { date: eta(active.id) })
              ) : (
                <span className="text-amber-300">{t('research.noBudget')}</span>
              )}
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-400">{t('research.idle')}</p>
        )}
        {research.queue.length > 1 && (
          <ol className="mt-2 space-y-1">
            {research.queue.slice(1).map((id, i) => (
              <QueueRow key={id} id={id} position={i + 2} eta={eta(id)} research={research} />
            ))}
          </ol>
        )}
        {active && (
          <p className="mt-1.5 text-[11px] text-slate-500">
            {t('research.queueInfo', { count: research.queue.length, max: RESEARCH_SETTINGS.maxQueue })}
          </p>
        )}
      </Section>

      <Section title={t('research.tree')}>
        <div className="space-y-3">
          {RESEARCH_BRANCHES.map((branch) => (
            <BranchRow
              key={branch}
              branch={branch}
              research={research}
              selected={selected}
              onSelect={(id) => setSelected((s) => (s === id ? null : id))}
              eta={eta}
            />
          ))}
        </div>
      </Section>
    </div>
  )
}

function QueueRow({
  id,
  position,
  eta,
  research,
}: {
  id: string
  position: number
  eta: string | null
  research: ResearchState
}) {
  const { t } = useTranslation()
  const prioritize = useGameStore((s) => s.prioritizeResearch)
  const unqueue = useGameStore((s) => s.unqueueResearch)
  const canPrioritize = missingRequirements(research, RESEARCH_BY_ID[id]!, []).length === 0
  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1 text-sm">
      <span>
        <span className="mr-1.5 text-slate-500 tabular-nums">{position}.</span>
        {t(`research.tech.${id}.name`)}
        {eta && (
          <span className="ml-2 text-[11px] text-slate-500">{t('research.etaShort', { date: eta })}</span>
        )}
      </span>
      <span className="flex gap-1">
        {canPrioritize && (
          <IconButton label={t('research.prioritize')} onClick={() => prioritize(id)}>
            <ArrowUp className="size-3.5" />
          </IconButton>
        )}
        <IconButton label={t('research.unqueue')} onClick={() => unqueue(id)}>
          <X className="size-3.5" />
        </IconButton>
      </span>
    </li>
  )
}

function BranchRow({
  branch,
  research,
  selected,
  onSelect,
  eta,
}: {
  branch: ResearchBranch
  research: ResearchState
  selected: string | null
  onSelect: (id: string) => void
  eta: (id: string) => string | null
}) {
  const { t } = useTranslation()
  const Icon = BRANCH_ICONS[branch]
  const items = researchOfBranch(branch)
  const tiers = [...new Set(items.map((r) => r.tier))]
  const selectedSpec = selected ? items.find((r) => r.id === selected) : undefined
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 p-2">
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
        <Icon className="size-3.5" /> {t(`research.branch.${branch}`)}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {tiers.map((tier) => (
          <div key={tier} className="flex flex-col gap-1.5">
            {items
              .filter((r) => r.tier === tier)
              .map((r) => (
                <TechCard
                  key={r.id}
                  spec={r}
                  research={research}
                  selected={selected === r.id}
                  onClick={() => onSelect(r.id)}
                />
              ))}
          </div>
        ))}
      </div>
      {selectedSpec && <TechDetail spec={selectedSpec} research={research} eta={eta(selectedSpec.id)} />}
    </div>
  )
}

function TechCard({
  spec,
  research,
  selected,
  onClick,
}: {
  spec: ResearchSpec
  research: ResearchState
  selected: boolean
  onClick: () => void
}) {
  const { t } = useTranslation()
  const phase = useGameStore((s) => s.game.regions.phase)
  const status = researchStatus(research, spec, phase)
  const invested = spec.cost - remainingCost(research, spec)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={selected}
      className={`rounded-lg border px-2 py-1.5 text-left transition ${STATUS_STYLE[status]} ${
        selected ? 'ring-1 ring-signal' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-1">
        <span className="text-xs leading-tight font-semibold">{t(`research.tech.${spec.id}.name`)}</span>
        <StatusIcon status={status} />
      </div>
      <div className="mt-0.5 text-[10px] leading-tight text-slate-400">{effectSummary(t, spec.effects)}</div>
      <div className="mt-1 text-[10px] text-slate-500 tabular-nums">
        {status === 'done'
          ? t('research.status.done')
          : status === 'comingLater'
            ? t('research.comingIn', { milestone: spec.comingIn })
            : status === 'region'
              ? t('research.fromPhase', { phase: t(`phase.${spec.minPhase ?? 'europa'}`) })
              : formatMoneyCompact(spec.cost)}
      </div>
      {invested > 0 && status !== 'done' && <ProgressBar value={invested / spec.cost} />}
    </button>
  )
}

function TechDetail({
  spec,
  research,
  eta,
}: {
  spec: ResearchSpec
  research: ResearchState
  eta: string | null
}) {
  const { t } = useTranslation()
  const queue = useGameStore((s) => s.queueResearch)
  const unqueue = useGameStore((s) => s.unqueueResearch)
  const showToast = useUiStore((s) => s.showToast)
  const phase = useGameStore((s) => s.game.regions.phase)
  const status = researchStatus(research, spec, phase)
  const missing = missingRequirements(research, spec)
  return (
    <div className="mt-2 rounded-lg border border-white/10 bg-white/5 p-2.5 text-sm">
      <div className="font-semibold">{t(`research.tech.${spec.id}.name`)}</div>
      <p className="mt-0.5 text-xs text-slate-300">{t(`research.tech.${spec.id}.desc`)}</p>
      <ul className="mt-1.5 list-inside list-disc text-xs text-emerald-200">
        {spec.effects.map((e, i) => (
          <li key={i}>{effectText(t, e)}</li>
        ))}
      </ul>
      {spec.requires.length > 0 && (
        <p className="mt-1.5 text-xs text-slate-400">
          {t('research.requires')}{' '}
          {spec.requires.map((id, i) => (
            <span key={id} className={research.done.includes(id) ? 'text-emerald-300' : 'text-amber-200'}>
              {i > 0 && ', '}
              {t(`research.tech.${id}.name`)}
            </span>
          ))}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-400 tabular-nums">
          {formatMoney(spec.cost)}
          {remainingCost(research, spec) < spec.cost &&
            status !== 'done' &&
            ` · ${t('research.invested', { percent: formatPercent(1 - remainingCost(research, spec) / spec.cost) })}`}
          {eta && ` · ${t('research.etaShort', { date: eta })}`}
        </span>
        {status === 'done' ? (
          <span className="text-emerald-300">{t('research.status.done')}</span>
        ) : status === 'comingLater' ? (
          <span className="text-slate-400">{t('research.comingIn', { milestone: spec.comingIn })}</span>
        ) : status === 'region' ? (
          <span className="text-slate-400">
            {t('research.fromPhase', { phase: t(`phase.${spec.minPhase ?? 'europa'}`) })}
          </span>
        ) : status === 'active' || status === 'queued' ? (
          <button type="button" onClick={() => unqueue(spec.id)} className="text-slate-300 underline">
            {t('research.unqueue')}
          </button>
        ) : (
          <button
            type="button"
            disabled={missing.length > 0}
            title={missing.length ? t('research.needsFirst') : undefined}
            onClick={() => {
              const r = queue(spec.id)
              if (!r.ok)
                showToast('error', t(`research.error.${r.error}`, { max: RESEARCH_SETTINGS.maxQueue }))
            }}
            className="flex items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
          >
            <Plus className="size-3.5" /> {t('research.queue')}
          </button>
        )}
      </div>
    </div>
  )
}

function StatusIcon({ status }: { status: ResearchStatus }) {
  const { t } = useTranslation()
  const label = t(`research.status.${status}`)
  const icon =
    status === 'done' ? (
      <CheckCircle2 className="size-3.5 text-emerald-400" />
    ) : status === 'active' ? (
      <FlaskConical className="size-3.5 text-signal" />
    ) : status === 'queued' ? (
      <Clock className="size-3.5 text-sky-300" />
    ) : status === 'locked' || status === 'comingLater' || status === 'region' ? (
      <Lock className="size-3.5 text-slate-500" />
    ) : null
  return icon ? (
    <span title={label} aria-label={label} className="shrink-0">
      {icon}
    </span>
  ) : null
}

/** Wirkung als Text, z. B. „Masten mit 4G“ oder „Kabel 25 % günstiger“. */
function effectText(t: TFunction, e: ResearchEffect): string {
  const pct = (f: number) => formatPercent(Math.abs(f - 1))
  switch (e.kind) {
    case 'mastGeneration':
      return t('research.effect.mastGeneration', { generation: e.generation })
    case 'homeTech':
      return t('research.effect.homeTech', { tech: t(`homeTech.${e.tech}`) })
    case 'dataCenterLevel':
      return t('research.effect.dataCenterLevel', { level: e.level })
    case 'feature':
      return t(`research.effect.feature.${e.feature}`)
    case 'satellite':
      return t('research.effect.satellite', { model: t(`satellite.model.${e.model}`) })
    default:
      return t(`research.effect.${e.kind}`, { percent: pct(e.factor) })
  }
}

function effectSummary(t: TFunction, effects: readonly ResearchEffect[]): string {
  return effects.map((e) => effectText(t, e)).join(', ')
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full bg-signal" style={{ width: `${Math.min(100, value * 100)}%` }} />
    </div>
  )
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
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
