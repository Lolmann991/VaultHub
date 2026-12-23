import { BALANCING } from './data/balancing'
import type { GameState } from './state'

export type MessageKind = 'info' | 'success' | 'warning' | 'danger'

/** Spielnachricht. Text kommt über i18n-Schlüssel, damit Spielstände sprachunabhängig bleiben. */
export interface GameMessage {
  id: number
  day: number
  kind: MessageKind
  /** i18n-Schlüssel unter "messages." */
  key: string
  params?: Record<string, string | number>
}

export function addMessage(
  state: GameState,
  kind: MessageKind,
  key: string,
  params?: Record<string, string | number>,
): GameState {
  const message: GameMessage = { id: state.nextMessageId, day: state.day, kind, key, params }
  return {
    ...state,
    nextMessageId: state.nextMessageId + 1,
    messages: [...state.messages, message].slice(-BALANCING.maxMessages),
  }
}
