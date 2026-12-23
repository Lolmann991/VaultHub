import { useEffect } from 'react'
import { BALANCING } from '../game/data/balancing'
import { useGameStore } from './gameStore'
import { useUiStore } from './uiStore'

/** Höchstens so viele Tage werden pro Frame nachgeholt (z. B. nach einem Ruckler). */
const MAX_DAYS_PER_FRAME = 4

/**
 * Treibt die Spielzeit an (requestAnimationFrame mit Zeit-Akkumulator).
 * Läuft außerhalb der Spiellogik, damit diese rein und testbar bleibt.
 * In einem Hintergrund-Tab pausiert der Browser requestAnimationFrame – die Zeit läuft dann nicht weiter.
 */
export function useGameLoop(): void {
  const speed = useGameStore((s) => s.speed)
  // Ohne Weltdaten (Städte) läuft die Zeit noch nicht
  const ready = useGameStore((s) => s.world.cities.length > 0)

  useEffect(() => {
    if (speed === 0 || !ready) return
    const msPerDay = BALANCING.msPerDayAtSpeed1 / speed
    let frame = 0
    let last = performance.now()
    let acc = 0
    const loop = (now: number) => {
      acc += Math.min(now - last, msPerDay * MAX_DAYS_PER_FRAME)
      last = now
      const days = Math.floor(acc / msPerDay)
      if (days > 0) {
        acc -= days * msPerDay
        useGameStore.getState().advance(days)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [speed, ready])
}

/** Leertaste = Pause/Weiter, Tasten 1–4 = Tempo, Esc = Bauwerkzeug abbrechen. */
export function useGameHotkeys(): void {
  const togglePause = useGameStore((s) => s.togglePause)
  const setSpeed = useGameStore((s) => s.setSpeed)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape') {
        useUiStore.getState().setTool(null)
      } else if (e.code === 'Space') {
        e.preventDefault()
        togglePause()
      } else if (e.key === '1') setSpeed(1)
      else if (e.key === '2') setSpeed(2)
      else if (e.key === '3') setSpeed(4)
      else if (e.key === '4') setSpeed(8)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePause, setSpeed])
}
