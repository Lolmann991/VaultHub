import {
  BadgeEuro,
  Globe2,
  FlaskConical,
  Handshake,
  Mail,
  Megaphone,
  RadioTower,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useGameStore } from '../../store/gameStore'
import { useUiStore, type AppId } from '../../store/uiStore'

interface AppDef {
  id: AppId
  icon: LucideIcon
  /** Meilenstein, in dem die App kommt; fehlt = schon verfügbar */
  milestone?: number
}

/** Reihenfolge und Verfügbarkeit (siehe konzept/02-spielfunktionen.md, Abschnitte 11 und 12). */
const APPS: AppDef[] = [
  { id: 'network', icon: RadioTower },
  { id: 'tariffs', icon: Tags },
  { id: 'finance', icon: BadgeEuro },
  { id: 'customers', icon: Users },
  { id: 'marketing', icon: Megaphone },
  { id: 'research', icon: FlaskConical },
  { id: 'partners', icon: Handshake },
  { id: 'abroad', icon: Globe2 },
  { id: 'messages', icon: Mail },
]

/** App-Leiste unten in der Mitte, wie auf einem Tablet. */
export function AppDock() {
  const { t } = useTranslation()
  const openApp = useUiStore((s) => s.openApp)
  const toggleApp = useUiStore((s) => s.toggleApp)
  const lastRead = useUiStore((s) => s.lastReadMessageId)
  const unread = useGameStore((s) => s.game.messages.filter((m) => m.id > lastRead).length)

  return (
    <div className="tablet pointer-events-auto !rounded-2xl !p-1.5">
      <div className="tablet-screen flex gap-1 !rounded-xl p-1.5">
        {APPS.map(({ id, icon: Icon, milestone }) => {
          const locked = milestone !== undefined
          const active = openApp === id
          return (
            <button
              key={id}
              type="button"
              disabled={locked}
              onClick={() => toggleApp(id)}
              title={locked ? `${t(`apps.${id}`)} – ${t('apps.locked', { milestone })}` : t(`apps.${id}`)}
              aria-label={t(`apps.${id}`)}
              aria-pressed={active}
              className={`relative flex w-14 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] transition ${
                active
                  ? 'bg-signal/20 text-signal'
                  : locked
                    ? 'cursor-not-allowed text-slate-600'
                    : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="size-5" />
              <span className="truncate">{t(`apps.${id}`)}</span>
              {id === 'messages' && unread > 0 && (
                <span className="absolute top-0.5 right-2 min-w-4 rounded-full bg-red-500 px-1 text-[9px] leading-4 font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
