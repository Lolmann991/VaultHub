import {
  AlertTriangle,
  CalendarDays,
  Pause,
  Play,
  Save,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../game/calendar'
import { SPEEDS } from '../../game/data/balancing'
import { ledgerTotals } from '../../game/finance'
import { useGameStore } from '../../store/gameStore'
import { useSaveStore } from '../../store/saveStore'
import { useUiStore } from '../../store/uiStore'
import { formatDate, formatMoney, formatMoneySigned } from '../common/format'

/** Obere Leiste im Tablet-Look: Datum, Kontostand, Tempo. */
export function TopBar() {
  const { t } = useTranslation()
  const day = useGameStore((s) => s.game.day)
  const money = useGameStore((s) => s.game.money)
  const monthNet = useGameStore((s) => ledgerTotals(s.game.ledger).operating)
  const monthsInRed = useGameStore((s) => s.game.monthsInRed)
  const running = useGameStore((s) => s.game.status === 'running')
  const speed = useGameStore((s) => s.speed)
  const setSpeed = useGameStore((s) => s.setSpeed)
  const togglePause = useGameStore((s) => s.togglePause)
  // Vor dem ersten Spielstart (Begrüßung) gibt es noch keine Firma
  const companyName = useGameStore((s) => s.game.companyName)
  const started = useSaveStore((s) => s.gameId !== null)
  const savesOpen = useUiStore((s) => s.openApp === 'saves')
  const toggleApp = useUiStore((s) => s.toggleApp)

  return (
    <div className="tablet pointer-events-auto">
      <div className="tablet-screen flex items-center gap-6 px-5 py-2.5">
        <div className="mr-2 max-w-56">
          <div className="truncate text-sm font-bold tracking-wide text-signal">
            {started ? companyName : t('app.title')}
          </div>
          <div className="text-[10px] uppercase tracking-widest text-slate-400">
            {started ? `${t('app.title')} · ${t('app.subtitle')}` : t('app.subtitle')}
          </div>
        </div>

        <div className="flex items-center gap-2" title={t('hud.date')}>
          <CalendarDays className="size-4 text-slate-400" />
          <span className="tabular-nums">{formatDate(dayToDate(day))}</span>
        </div>

        <div className="flex items-center gap-2" title={t('hud.money')}>
          <Wallet className="size-4 text-slate-400" />
          <span className={`tabular-nums font-semibold ${money < 0 ? 'text-red-400' : 'text-emerald-300'}`}>
            {formatMoney(money)}
          </span>
          {monthsInRed > 0 && (
            <span title={t('hud.inRed')}>
              <AlertTriangle className="size-4 animate-pulse text-red-400" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-400" title={t('hud.monthNet')}>
          {monthNet < 0 ? (
            <TrendingDown className="size-4 text-red-300" />
          ) : (
            <TrendingUp className="size-4 text-emerald-300" />
          )}
          <span className="tabular-nums">{formatMoneySigned(monthNet)}</span>
        </div>

        <button
          type="button"
          onClick={() => toggleApp('saves')}
          aria-pressed={savesOpen}
          title={t('saves.button')}
          className={`ml-auto flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs ${
            savesOpen ? 'bg-signal/20 text-signal' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Save className="size-4" />
          {t('apps.saves')}
        </button>

        <div className={`flex items-center gap-1 ${running ? '' : 'pointer-events-none opacity-40'}`}>
          <button
            type="button"
            onClick={togglePause}
            className="rounded-lg p-1.5 hover:bg-white/10"
            aria-label={speed === 0 ? t('hud.play') : t('hud.pause')}
          >
            {speed === 0 ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          {SPEEDS.filter((s) => s > 0).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              aria-label={t('hud.speed', { speed: s })}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                speed === s ? 'bg-signal text-tablet' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
