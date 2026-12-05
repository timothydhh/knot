import { describe, expect, it } from 'vitest'
import { cardsFor, TOPIC9_DECK } from './deck'

describe('flashcard deck (demo, from the Topic 9 slides)', () => {
  it('has unique ids, both sides filled, and a slide page for every card', () => {
    expect(new Set(TOPIC9_DECK.map((c) => c.id)).size).toBe(TOPIC9_DECK.length)
    for (const c of TOPIC9_DECK) {
      expect(c.front.length).toBeGreaterThan(5)
      expect(c.back.length).toBeGreaterThan(5)
      expect(c.page).toBeGreaterThanOrEqual(1)
      expect(c.page).toBeLessThanOrEqual(27)
    }
  })

  it("puts a node's own cards first and keeps the whole deck", () => {
    const { cards, matched } = cardsFor('Secondary data')
    expect(matched).toBeGreaterThan(0)
    // Cards about secondary data rank above ones that only share the word "data".
    expect(cards.slice(0, 3).map((c) => c.id)).toEqual(['secondary-country', 'secondary-problems', 'validate'])
    expect(cards).toHaveLength(TOPIC9_DECK.length)
  })

  it('shows the deck in slide order when nothing matches', () => {
    const { cards, matched } = cardsFor('Photosynthesis')
    expect(matched).toBe(0)
    expect(cards.map((c) => c.id)).toEqual(TOPIC9_DECK.map((c) => c.id))
  })
})
