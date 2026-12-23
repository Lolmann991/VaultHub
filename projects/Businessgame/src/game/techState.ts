import { techForState } from './network/tech'
import { recomputeNetwork } from './network/topology'
import type { GameState } from './state'
import type { GameWorld } from './world'

/**
 * Leitet den Technikstand neu ab (Forschung, Partner, Lizenzen, laufende Ereignisse) und rechnet das Netz
 * nach. Aufrufen, wenn sich eines davon ändert.
 */
export function refreshTech(state: GameState, world: GameWorld): GameState {
  return { ...state, network: recomputeNetwork({ ...state.network, tech: techForState(state) }, world) }
}
