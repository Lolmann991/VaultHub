/**
 * Seedbarer Zufallsgenerator (mulberry32).
 * Die Spiellogik nutzt NIE Math.random(), damit Spielverläufe reproduzierbar und testbar sind.
 * Der Zustand ist eine einzelne Zahl und kann direkt im Spielstand gespeichert werden.
 */
export type RngState = number

export function createRng(seed: number): RngState {
  return seed >>> 0
}

/** Liefert eine Zufallszahl in [0, 1) und den neuen Zustand. */
export function nextRandom(state: RngState): [value: number, next: RngState] {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return [value, next]
}
