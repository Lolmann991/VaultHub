import { describe, expect, it } from 'vitest'
import { book, canAfford, ledgerTotals, spend } from '../finance'
import { addMessage } from '../messages'
import { BALANCING } from '../data/balancing'
import { createInitialState } from '../state'

describe('Buchhaltung', () => {
  it('bucht Einnahmen und Ausgaben auf Konto und Kategorie', () => {
    let s = createInitialState(1)
    s = book(s, 'mobileTariffs', 2_000)
    s = book(s, 'construction', -500)
    s = book(s, 'construction', -250)
    expect(s.money).toBe(BALANCING.startMoney + 1_250)
    expect(s.ledger).toEqual({ mobileTariffs: 2_000, construction: -750 })
  })

  it('summiert Einnahmen, Ausgaben und Saldo', () => {
    expect(ledgerTotals({ mobileTariffs: 2_000, homeTariffs: 500, construction: -750 })).toEqual({
      income: 2_500,
      expenses: 750,
      operating: 1_750,
      financing: 0,
      net: 1_750,
    })
  })

  it('Kredite zählen als Finanzierung, nicht als Einnahme oder Ausgabe', () => {
    expect(ledgerTotals({ mobileTariffs: 1_000, interest: -200, loans: 50_000 })).toEqual({
      income: 1_000,
      expenses: 200,
      operating: 800,
      financing: 50_000,
      net: 50_800,
    })
  })

  it('spend bezahlt nur, wenn das Geld reicht', () => {
    const s = { ...createInitialState(1), money: 1_000 }
    expect(canAfford(s, 1_000)).toBe(true)
    expect(spend(s, 'construction', 1_001)).toBeNull()
    expect(spend(s, 'construction', 400)?.money).toBe(600)
  })

  it('spend lehnt negative Kosten ab', () => {
    expect(() => spend(createInitialState(1), 'construction', -1)).toThrow()
  })
})

describe('Nachrichten', () => {
  it('begrenzt die Anzahl gespeicherter Nachrichten', () => {
    let s = createInitialState(1)
    for (let i = 0; i < BALANCING.maxMessages + 10; i++) s = addMessage(s, 'info', 'test')
    expect(s.messages).toHaveLength(BALANCING.maxMessages)
    expect(s.messages[0]?.id).toBe(11)
  })
})
