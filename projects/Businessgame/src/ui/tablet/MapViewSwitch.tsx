import { Gauge, House, Radio, Smile, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { MAP_VIEWS, useUiStore, type MapView } from '../../store/uiStore'
import { HOME_TECH_ORDER } from '../../game/data/home'
import { HOME_BUILDING_HEX, HOME_TECH_HEX, LEVEL_HEX, type Level } from '../common/levels'

const ICONS: Record<MapView, LucideIcon> = {
  coverage: Radio,
  internet: House,
  satisfaction: Smile,
  load: Gauge,
}
const LEVELS: Level[] = ['good', 'ok', 'bad']

/** Umschalter für die Globus-Ansicht mit Legende. */
export function MapViewSwitch() {
  const { t } = useTranslation()
  const view = useUiStore((s) => s.mapView)
  const setView = useUiStore((s) => s.setMapView)
  return (
    <div className="tablet pointer-events-auto ml-auto w-fit !rounded-2xl !p-1.5 text-xs">
      <div className="tablet-screen !rounded-xl p-1">
        <div className="flex flex-wrap justify-end gap-1" role="group" aria-label={t('mapView.title')}>
          {MAP_VIEWS.map((v) => {
            const Icon = ICONS[v]
            const active = v === view
            return (
              <button
                key={v}
                type="button"
                aria-pressed={active}
                onClick={() => setView(v)}
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 ${
                  active ? 'bg-signal/20 text-signal' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="size-3.5" />
                {t(`mapView.${v}`)}
              </button>
            )
          })}
        </div>
        {view === 'internet' && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 pt-1.5 pb-0.5 text-[11px] text-slate-400">
            {HOME_TECH_ORDER.map((tech) => (
              <span key={tech} className="flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: HOME_TECH_HEX[tech] }} />
                {t(`homeTech.${tech}`)}
              </span>
            ))}
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: HOME_BUILDING_HEX }} />
              {t('mapView.legend.building')}
            </span>
          </div>
        )}
        {(view === 'satisfaction' || view === 'load') && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-2 pt-1.5 pb-0.5 text-[11px] text-slate-400">
            {LEVELS.map((l) => (
              <span key={l} className="flex items-center gap-1">
                <span className="size-2 rounded-full" style={{ background: LEVEL_HEX[l] }} />
                {t(`mapView.legend.${view}.${l}`)}
              </span>
            ))}
            <span className="flex items-center gap-1">
              <span className="size-2 rounded-full bg-slate-500" />
              {t('mapView.legend.none')}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
