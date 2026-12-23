import { useMemo, useState } from 'react'
import { FileSignature, FileText, Globe2, Lock, Pause, Play, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  abroadBlocker,
  abroadCountries,
  abroadQuote,
  abroadUnlocked,
  type AbroadQuote,
} from '../../../game/abroad'
import { dayToDate } from '../../../game/calendar'
import { ABROAD } from '../../../game/data/automation'
import { HOME_TECH_ORDER, type HomeTech } from '../../../game/data/home'
import { phaseIndex } from '../../../game/data/regions'
import { RESEARCH_BY_ID } from '../../../game/data/research'
import type { AbroadCountry } from '../../../game/network/types'
import { researchStatus } from '../../../game/research'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { areaName } from '../../common/areaName'
import { formatDate, formatMoney, formatMoneyCompact, formatNumber, formatPercent } from '../../common/format'
import { Section } from './LoansTab'

type SortKey = 'population' | 'cost' | 'profit' | 'payback'
const SORTS: SortKey[] = ['population', 'cost', 'profit', 'payback']
/** So viele Länder zeigt die Liste auf einmal */
const LIST_LIMIT = 40
const DAYS_PER_MONTH = 365 / 12

/** Ausland-App: Länder für den automatischen Ausbau auswählen, laufende Aufträge verfolgen. */
export function AbroadApp() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  if (!abroadUnlocked(game)) return <Locked />
  const running = game.network.abroad
  const building = running.filter((c) => c.doneDay === null)
  const monthly = running.reduce((s, c) => s + c.monthlyFee * (c.doneDay === null && !c.paused ? 1 : 0), 0)
  const operating = running.reduce((s, c) => s + c.operatingFee * c.progress, 0)

  return (
    <div className="space-y-5">
      <Section title={t('abroad.summary')}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-semibold tabular-nums">
            {building.length} / {ABROAD.maxParallel}
          </span>
          <span className="text-right text-sm text-slate-300 tabular-nums">
            {t('abroad.monthly', { money: formatMoney(Math.round(monthly + operating)) })}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-400">{t('abroad.help')}</p>
      </Section>
      {running.length > 0 && (
        <Section title={t('abroad.running')}>
          <ul className="space-y-2">
            {running.map((c) => (
              <RunningCard key={c.iso} country={c} />
            ))}
          </ul>
        </Section>
      )}
      <CountryList />
    </div>
  )
}

function Locked() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const phaseOk = phaseIndex(game.regions.phase) >= phaseIndex(ABROAD.unlockPhase)
  const spec = RESEARCH_BY_ID.autoAbroad!
  const researched = game.network.tech.features.includes('autoAbroad')
  const status = researchStatus(game.research, spec, game.regions.phase)
  return (
    <div className="space-y-3 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <Lock className="size-4 text-slate-400" /> {t('abroad.locked')}
      </p>
      <ul className="space-y-1">
        <Requirement
          done={phaseOk}
          text={t('abroad.needPhase', { phase: t(`phase.${ABROAD.unlockPhase}`) })}
        />
        <Requirement
          done={researched}
          text={t('abroad.needResearch', { name: t('research.tech.autoAbroad.name') })}
          extra={!researched ? t(`research.status.${status}`) : undefined}
        />
      </ul>
      <p className="text-xs text-slate-400">{t('abroad.lockedHelp')}</p>
    </div>
  )
}

function Requirement({ done, text, extra }: { done: boolean; text: string; extra?: string }) {
  return (
    <li className={`flex items-baseline gap-2 ${done ? 'text-emerald-300' : 'text-slate-300'}`}>
      <span>{done ? '✓' : '•'}</span>
      <span>
        {text}
        {extra && <span className="ml-1 text-xs text-slate-500">({extra})</span>}
      </span>
    </li>
  )
}

function RunningCard({ country: c }: { country: AbroadCountry }) {
  const { t } = useTranslation()
  const day = useGameStore((s) => s.game.day)
  const toggle = useGameStore((s) => s.toggleAbroadPause)
  const showDocument = useUiStore((s) => s.showDocument)
  const showToast = useUiStore((s) => s.showToast)
  const done = c.doneDay !== null
  const monthsLeft = Math.ceil(((1 - c.progress) * c.totalDays) / DAYS_PER_MONTH)
  return (
    <li
      className={`rounded-lg border p-2.5 text-sm ${done ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-white/10 bg-white/5'}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <Globe2 className="size-4 text-teal-300" /> {areaName(c.iso)}
        </span>
        <span className="text-xs text-slate-300">
          {c.generation} · {t(`homeTech.${c.homeTech}`)}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full ${done ? 'bg-emerald-400' : c.paused ? 'bg-slate-400' : 'bg-teal-400'}`}
          style={{ width: `${c.progress * 100}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs text-slate-400 tabular-nums">
        <span>
          {done
            ? t('abroad.doneSince', { date: formatDate(dayToDate(c.doneDay!)) })
            : c.paused
              ? t('abroad.paused', { percent: formatPercent(c.progress) })
              : t('abroad.progress', { percent: formatPercent(c.progress), count: monthsLeft })}
        </span>
        <span>
          {done || c.paused
            ? t('abroad.operating', { money: formatMoney(Math.round(c.operatingFee * c.progress)) })
            : t('abroad.rate', { money: formatMoney(c.monthlyFee) })}
        </span>
      </div>
      <div className="mt-1.5 flex justify-end gap-3 text-xs">
        <button
          type="button"
          onClick={() => showDocument({ kind: 'abroad', iso: c.iso })}
          className="flex items-center gap-1 text-signal hover:underline"
        >
          <FileText className="size-3.5" /> {t('abroad.contract')}
        </button>
        {!done && (
          <button
            type="button"
            onClick={() => {
              const r = toggle(c.iso)
              if (!r.ok) showToast('error', t(`abroad.error.${r.error}`))
            }}
            className="flex items-center gap-1 text-slate-300 hover:text-white"
          >
            {c.paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
            {c.paused ? t('abroad.resume') : t('abroad.pause')}
          </button>
        )}
      </div>
      {day < c.startDay + 1 && (
        <p className="mt-1 text-[11px] text-slate-500">{t('abroad.startsTomorrow')}</p>
      )}
    </li>
  )
}

interface Row {
  iso: string
  name: string
  quote: AbroadQuote
  ownSupply: number
}

function CountryList() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const [sort, setSort] = useState<SortKey>('population')
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const { network, mobile, home, market, image, regions } = game
  const rows = useMemo(() => {
    const g = { ...game, network, mobile, home, market, image, regions }
    const active = new Set(network.abroad.map((c) => c.iso))
    const list: Row[] = []
    for (const c of abroadCountries(g, world)) {
      if (active.has(c.iso)) continue
      const q = abroadQuote(g, world, c.iso)
      if (q.ok) list.push({ iso: c.iso, name: areaName(c.iso), quote: q.quote, ownSupply: c.ownSupply })
    }
    return list
    // Neu rechnen nur, wenn sich Netz, Tarife oder Markt ändern (nicht jeden Tag)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, network.tech, network.abroad, mobile.tariffs, home.tariffs, market, regions.phase])

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase()
    const list = rows.filter((r) => !f || r.name.toLowerCase().includes(f) || r.iso.toLowerCase() === f)
    const payback = (r: Row) => (r.quote.profit > 0 ? r.quote.totalCost / r.quote.profit : Infinity)
    const by: Record<SortKey, (a: Row, b: Row) => number> = {
      population: (a, b) => b.quote.population - a.quote.population,
      cost: (a, b) => a.quote.totalCost - b.quote.totalCost,
      profit: (a, b) => b.quote.profit - a.quote.profit,
      payback: (a, b) => payback(a) - payback(b),
    }
    return list.sort(by[sort])
  }, [rows, filter, sort])

  return (
    <Section title={t('abroad.countries', { count: rows.length })}>
      <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1">
        <Search className="size-3.5 text-slate-400" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('abroad.search')}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 text-slate-400">{t('abroad.sortBy')}</span>
        {SORTS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSort(k)}
            aria-pressed={sort === k}
            className={`rounded-md border px-2 py-0.5 ${sort === k ? 'border-signal bg-signal/15 text-signal' : 'border-white/10 text-slate-300 hover:bg-white/10'}`}
          >
            {t(`abroad.sort.${k}`)}
          </button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto_auto_auto] gap-x-3 border-b border-white/10 pb-1 text-[11px] text-slate-500">
        <span>{t('abroad.col.country')}</span>
        <span className="text-right">{t('abroad.col.population')}</span>
        <span className="text-right">{t('abroad.col.cost')}</span>
        <span className="text-right">{t('abroad.col.profit')}</span>
      </div>
      <ul>
        {shown.slice(0, LIST_LIMIT).map((r) => (
          <CountryRow
            key={r.iso}
            row={r}
            open={open === r.iso}
            onToggle={() => setOpen(open === r.iso ? null : r.iso)}
          />
        ))}
      </ul>
      {shown.length > LIST_LIMIT && (
        <p className="mt-1 text-[11px] text-slate-500">
          {t('abroad.more', { count: shown.length - LIST_LIMIT })}
        </p>
      )}
      {shown.length === 0 && <p className="mt-2 text-sm text-slate-400">{t('abroad.noMatch')}</p>}
    </Section>
  )
}

function CountryRow({ row, open, onToggle }: { row: Row; open: boolean; onToggle: () => void }) {
  const game = useGameStore((s) => s.game)
  const world = useGameStore((s) => s.world)
  const showDocument = useUiStore((s) => s.showDocument)
  const [tech, setTech] = useState<HomeTech>(row.quote.homeTech)
  const q = row.quote
  return (
    <li className="border-b border-white/5">
      <button
        type="button"
        onClick={onToggle}
        className={`grid w-full grid-cols-[1fr_auto_auto_auto] gap-x-3 py-1 text-left text-sm tabular-nums hover:bg-white/5 ${open ? 'bg-white/5' : ''}`}
      >
        <span className="truncate">{row.name}</span>
        <span className="text-right text-slate-300">{formatNumber(q.population)}</span>
        <span className="text-right text-slate-300">{formatMoneyCompact(q.totalCost)}</span>
        <span className={`text-right ${q.profit > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
          {formatMoneyCompact(q.profit)}
        </span>
      </button>
      {open && (
        <CountryDetail
          row={row}
          tech={tech}
          onTech={setTech}
          quote={(() => {
            const r = abroadQuote(game, world, row.iso, tech)
            return r.ok ? r.quote : q
          })()}
          blocker={abroadBlocker(game, world, row.iso)}
          onContract={() => showDocument({ kind: 'abroad', iso: row.iso, homeTech: tech })}
        />
      )}
    </li>
  )
}

function CountryDetail({
  row,
  tech,
  onTech,
  quote,
  blocker,
  onContract,
}: {
  row: Row
  tech: HomeTech
  onTech: (t: HomeTech) => void
  quote: AbroadQuote
  blocker: ReturnType<typeof abroadBlocker>
  onContract: () => void
}) {
  const { t } = useTranslation()
  const techs = useGameStore((s) => s.game.network.tech.homeTechs)
  const months = Math.round(quote.totalDays / DAYS_PER_MONTH)
  return (
    <div className="space-y-1.5 px-1 pt-1 pb-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-slate-400">{t('abroad.homeTech')}</span>
        {HOME_TECH_ORDER.filter((x) => techs.includes(x)).map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => onTech(x)}
            aria-pressed={tech === x}
            className={`rounded-md border px-2 py-0.5 ${tech === x ? 'border-signal bg-signal/15 text-signal' : 'border-white/10 text-slate-300 hover:bg-white/10'}`}
          >
            {t(`homeTech.${x}`)}
          </button>
        ))}
        <span className="ml-auto text-slate-400">
          {t('abroad.mobileGen', { generation: quote.generation })}
        </span>
      </div>
      <DetailRow label={t('abroad.d.cost')} value={formatMoney(quote.totalCost)} />
      <DetailRow label={t('abroad.d.duration')} value={t('abroad.months', { count: months })} />
      <DetailRow label={t('abroad.d.rate')} value={formatMoney(quote.monthlyFee)} />
      <DetailRow label={t('abroad.d.operating')} value={formatMoney(quote.operatingFee)} />
      <DetailRow label={t('abroad.d.revenue')} value={formatMoney(quote.revenue)} />
      {row.ownSupply > 0.005 && (
        <DetailRow label={t('abroad.d.ownSupply')} value={formatPercent(row.ownSupply)} />
      )}
      <p className="text-[11px] text-slate-500">{t('abroad.estimateHint')}</p>
      <div className="flex items-center justify-between gap-2">
        <span className="text-amber-200">
          {blocker && t(`abroad.error.${blocker}`, { max: ABROAD.maxParallel })}
        </span>
        <button
          type="button"
          disabled={blocker !== null}
          onClick={onContract}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-signal px-3 py-1 font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
        >
          <FileSignature className="size-3.5" /> {t('abroad.viewContract')}
        </button>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-white/5 py-0.5">
      <span className="text-slate-400">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
