import { describe, expect, it } from 'vitest'
import { createRng, nextRandom } from '../rng'

describe('rng', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    let a = createRng(42)
    let b = createRng(42)
    for (let i = 0; i < 100; i++) {
      const [va, na] = nextRandom(a)
      const [vb, nb] = nextRandom(b)
      expect(va).toBe(vb)
      a = na
      b = nb
    }
  })

  it('liefert Werte in [0, 1)', () => {
    let s = createRng(7)
    for (let i = 0; i < 1000; i++) {
      const [v, n] = nextRandom(s)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
      s = n
    }
  })

  it('liefert bei anderem Seed eine andere Folge', () => {
    expect(nextRandom(createRng(1))[0]).not.toBe(nextRandom(createRng(2))[0])
  })
})
