import { CircleDashed, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { AREA_BUILD } from '../../../game/data/areaBuild'
import { HOME_DEGREES, HOME_TECH, HOME_TECH_ORDER, type HomeTech } from '../../../game/data/home'
import type { MastGeneration } from '../../../game/data/network'
import { bestHomeTech, type AreaSettings } from '../../../game/network/areaBuild'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatNumber } from '../../common/format'

const chip = (active: boolean) =>
  `flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs disabled:opacity-40 ${
    active
      ? 'border-signal bg-signal/20 text-signal'
      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
  }`

/**
 * Flächenbau: Kreis um den Mauszeiger, darin je Stadt ein Mast, Knoten à 6 Anschlüsse, Rechenzentren nach
 * Auslastung und auf Wunsch Heiminternet nach Voreinstellung. Die Planung steckt in `src/game/network/areaBuild.ts`.
 */
export function AreaTools({ generation }: { generation: MastGeneration }) {
  const { t } = useTranslation()
  const net = useGameStore((s) => s.game.network)
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const active = tool?.kind === 'area'
  const [settings, setSettings] = useState<AreaSettings>(() =>
    tool?.kind === 'area'
      ? tool.settings
      : { radiusKm: 25, generation, home: { technology: bestHomeTech(net), degree: 1 }, upgrade: true },
  )
  // Die gewählte Mast-Generation aus dem Bau-Bereich gilt auch hier
  const current: AreaSettings = { ...settings, generation: settings.generation ? generation : null }

  const update = (patch: Partial<AreaSettings>) => {
    const next = { ...current, ...patch }
    setSettings(next)
    if (active) setTool({ kind: 'area', settings: next })
  }
  const homeTech = current.home?.technology ?? null

  return (
    <section>
      <h3 className="mb-2 text-xs tracking-widest text-slate-500 uppercase">{t('area.title')}</h3>
      <button
        type="button"
        onClick={() => setTool(active ? null : { kind: 'area', settings: current })}
        aria-pressed={active}
        className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
          active ? 'border-signal bg-signal/15' : 'border-white/10 bg-white/5 hover:bg-white/10'
        }`}
      >
        <CircleDashed className={`size-5 ${active ? 'text-signal' : 'text-slate-300'}`} />
        <span>
          <span className="block text-sm">{t('tool.area')}</span>
          <span className="block text-[11px] text-slate-400">{t('area.short')}</span>
        </span>
      </button>

      <Row label={t('area.radius')}>
        {AREA_BUILD.radiiKm.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={current.radiusKm === r}
            onClick={() => update({ radiusKm: r })}
            className={chip(current.radiusKm === r)}
          >
            {r} km
          </button>
        ))}
      </Row>

      <Row label={t('area.masts')}>
        <button
          type="button"
          aria-pressed={current.generation === null}
          onClick={() => update({ generation: null })}
          className={chip(current.generation === null)}
        >
          {t('area.off')}
        </button>
        <button
          type="button"
          aria-pressed={current.generation !== null}
          onClick={() => update({ generation })}
          className={chip(current.generation !== null)}
        >
          {t('area.oneMastPerCity', { generation })}
        </button>
      </Row>

      <Row label={t('area.home')}>
        <button
          type="button"
          aria-pressed={homeTech === null}
          onClick={() => update({ home: null })}
          className={chip(homeTech === null)}
        >
          {t('area.off')}
        </button>
        {HOME_TECH_ORDER.map((tech: HomeTech) => {
          const available = net.tech.homeTechs.includes(tech)
          return (
            <button
              key={tech}
              type="button"
              disabled={!available}
              aria-pressed={homeTech === tech}
              title={t(`homeTech.${tech}`)}
              onClick={() => update({ home: { technology: tech, degree: current.home?.degree ?? 1 } })}
              className={chip(homeTech === tech)}
            >
              {!available && <Lock className="size-3" />}
              {formatNumber(HOME_TECH[tech].speedMbit)} Mbit/s
            </button>
          )
        })}
      </Row>
      {current.home && (
        <Row label={t('area.degree')}>
          {HOME_DEGREES.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={current.home!.degree === d}
              onClick={() => update({ home: { technology: current.home!.technology, degree: d } })}
              className={chip(current.home!.degree === d)}
            >
              {Math.round(d * 100)} %
            </button>
          ))}
        </Row>
      )}
      <Row label={t('area.existing')}>
        <button
          type="button"
          aria-pressed={current.upgrade}
          onClick={() => update({ upgrade: true })}
          className={chip(current.upgrade)}
        >
          {t('area.upgradeOn')}
        </button>
        <button
          type="button"
          aria-pressed={!current.upgrade}
          onClick={() => update({ upgrade: false })}
          className={chip(!current.upgrade)}
        >
          {t('area.upgradeOff')}
        </button>
      </Row>
      <p className="mt-2 text-[11px] text-slate-500">{t('area.help')}</p>
    </section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1" role="group" aria-label={label}>
      <span className="mr-1 w-full text-[11px] text-slate-400">{label}</span>
      {children}
    </div>
  )
}
