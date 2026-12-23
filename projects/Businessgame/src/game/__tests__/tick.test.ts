import { describe, expect, it } from 'vitest'
import { dayToDate } from '../calendar'
import { BALANCING } from '../data/balancing'
import { createInitialState, type GameState } from '../state'
import { advanceDay, advanceDays as advance } from '../tick'
import { EMPTY_WORLD } from '../world'

const advanceDays = (s: GameState, n: number) => advance(s, n, EMPTY_WORLD)

const cost = BALANCING.monthlyAdministrationCost

describe('Kalender', () => {
  it('Tag 0 ist der 1. Januar des Startjahres', () => {
    expect(dayToDate(0)).toEqual({ year: BALANCING.startYear, month: 1, day: 1 })
  })

  it('Tag 31 ist der 1. Februar', () => {
    expect(dayToDate(31)).toEqual({ year: BALANCING.startYear, month: 2, day: 1 })
  })
})

describe('Spielschleife', () => {
  it('startet mit Startkapital an Tag 0', () => {
    const s = createInitialState(1)
    expect(s.day).toBe(0)
    expect(s.money).toBe(BALANCING.startMoney)
    expect(s.status).toBe('running')
  })

  it('verändert den alten Zustand nicht', () => {
    const s = createInitialState(1)
    advanceDay(s, EMPTY_WORLD)
    expect(s.day).toBe(0)
  })

  it('rechnet am 1. Februar den Januar ab', () => {
    const s = advanceDays(createInitialState(1), 31)
    expect(s.reports).toHaveLength(1)
    expect(s.reports[0]).toMatchObject({ year: BALANCING.startYear, month: 1, expenses: cost, net: -cost })
    expect(s.money).toBe(BALANCING.startMoney - cost)
    expect(s.ledger).toEqual({})
  })

  it('rechnet in einem Jahr zwölfmal ab', () => {
    const s = advanceDays(createInitialState(1), 365)
    expect(s.reports.map((r) => r.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  it('schreibt zu jedem Monatsabschluss eine Nachricht', () => {
    const s = advanceDays(createInitialState(1), 59)
    expect(s.messages.filter((m) => m.key === 'monthClosed')).toHaveLength(2)
    expect(s.messages.map((m) => m.id)).toEqual([1, 2])
  })
})

describe('Insolvenz', () => {
  const broke = (): GameState => ({ ...createInitialState(1), money: 0 })

  it('warnt nach dem ersten Monat im Minus', () => {
    const s = advanceDays(broke(), 31)
    expect(s.monthsInRed).toBe(1)
    expect(s.status).toBe('running')
    expect(s.messages.at(-1)).toMatchObject({ kind: 'warning', key: 'inRed' })
  })

  it('ist nach drei Monaten in Folge im Minus insolvent und stoppt die Zeit', () => {
    const s = advanceDays(broke(), 200)
    expect(s.status).toBe('bankrupt')
    expect(s.reports).toHaveLength(BALANCING.bankruptcyMonthsInRed)
    expect(s.messages.at(-1)?.key).toBe('bankrupt')
    expect(advanceDay(s, EMPTY_WORLD)).toBe(s)
  })

  it('setzt den Zähler zurück, wenn das Konto wieder im Plus ist', () => {
    let s = advanceDays(broke(), 31)
    expect(s.monthsInRed).toBe(1)
    s = advanceDays({ ...s, money: 100_000 }, 28)
    expect(s.monthsInRed).toBe(0)
  })
})
