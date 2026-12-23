import { useTranslation } from 'react-i18next'
import { SATISFACTION } from '../../../game/data/customers'
import { problemsOf, type Satisfaction, type SatisfactionFactor } from '../../../game/customers/satisfaction'
import { formatPercent } from '../../common/format'
import { factorLevel, LEVEL_BG, LEVEL_TEXT, satisfactionLevel, utilizationLevel } from '../../common/levels'

/** Gründe für Unzufriedenheit als kleine Hinweise („Zu teuer“, „Netz überlastet“ …). */
export function ProblemTags({ satisfaction }: { satisfaction: Satisfaction }) {
  const { t } = useTranslation()
  const problems = problemsOf(satisfaction)
  if (problems.length === 0) return <span className="text-xs text-emerald-300">{t('problem.none')}</span>
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {problems.map((p) => (
        <span key={p} className="rounded bg-red-400/15 px-1.5 py-0.5 text-[11px] text-red-200">
          {t(`problem.${p}`)}
        </span>
      ))}
    </span>
  )
}

/** Zufriedenheit in % mit Ampelfarbe. */
export function SatisfactionValue({ value }: { value: number }) {
  return <span className={LEVEL_TEXT[satisfactionLevel(value)]}>{formatPercent(value)}</span>
}

/** Auslastung in % mit Ampelfarbe. */
export function UtilizationValue({ value }: { value: number }) {
  return (
    <span className={LEVEL_TEXT[utilizationLevel(value)]}>
      {Number.isFinite(value) ? formatPercent(value) : '–'}
    </span>
  )
}

/** Balken für eine Teilnote (0–1). */
export function ScoreBar({
  factor,
  label,
  value,
}: {
  factor: SatisfactionFactor
  label: string
  value: number
}) {
  const level = factorLevel(value, SATISFACTION.problemBelow[factor])
  return (
    <div className="flex items-center gap-3 py-1 text-sm">
      <span className="w-36 shrink-0 text-slate-400">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
        <span
          className={`block h-full rounded-full ${LEVEL_BG[level]}`}
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </span>
      <span className="w-10 text-right tabular-nums">{formatPercent(value)}</span>
    </div>
  )
}
