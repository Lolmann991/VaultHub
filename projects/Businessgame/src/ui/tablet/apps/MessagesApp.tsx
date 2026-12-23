import { useEffect } from 'react'
import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../../game/calendar'
import type { MessageKind } from '../../../game/messages'
import { useGameStore } from '../../../store/gameStore'
import { useUiStore } from '../../../store/uiStore'
import { formatShortDate } from '../../common/format'
import { messageText } from '../../common/messageText'

const ICON: Record<MessageKind, { icon: typeof Info; className: string }> = {
  info: { icon: Info, className: 'text-sky-300' },
  success: { icon: CheckCircle2, className: 'text-emerald-300' },
  warning: { icon: AlertTriangle, className: 'text-amber-300' },
  danger: { icon: OctagonAlert, className: 'text-red-400' },
}

/** Nachrichten-App: alle Meldungen, neueste oben. Öffnen markiert alles als gelesen. */
export function MessagesApp() {
  const { t } = useTranslation()
  const messages = useGameStore((s) => s.game.messages)
  const markRead = useUiStore((s) => s.markMessagesRead)
  const lastId = messages.at(-1)?.id ?? 0

  useEffect(() => {
    markRead(lastId)
  }, [lastId, markRead])

  if (messages.length === 0) return <p className="text-sm text-slate-400">{t('messagesApp.empty')}</p>

  return (
    <ul className="space-y-1.5">
      {[...messages].reverse().map((m) => {
        const { icon: Icon, className } = ICON[m.kind]
        return (
          <li key={m.id} className="flex gap-2.5 rounded-lg bg-white/5 px-3 py-2 text-sm">
            <Icon className={`mt-0.5 size-4 shrink-0 ${className}`} />
            <div>
              <div className="text-[10px] text-slate-500">{formatShortDate(dayToDate(m.day))}</div>
              <div>{messageText(t, m)}</div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
