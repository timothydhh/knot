import { useEffect, useState } from 'react'
import { DECK_TITLE, type Flashcard } from './deck'
import './flashcards.css'

interface Props {
  /** What the cards were opened for (a node or box name). */
  topic: string
  cards: Flashcard[]
  /** How many of `cards` (from the start) are about the topic. */
  matched: number
  onClose: () => void
}

/** A flip-card study session: Space flips, ←/→ move, K = know it, A = study again, Esc closes. */
export function FlashcardDeck({ topic, cards: all, matched, onClose }: Props) {
  const [cards, setCards] = useState(all)
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState<Set<string>>(new Set())
  const [again, setAgain] = useState<Set<string>>(new Set())
  const done = i >= cards.length
  const card = cards[Math.min(i, cards.length - 1)]

  const go = (to: number) => {
    setFlipped(false)
    setI(Math.max(0, Math.min(cards.length, to)))
  }
  const mark = (ok: boolean) => {
    if (!card) return
    const add = (s: Set<string>) => new Set(s).add(card.id)
    const del = (s: Set<string>) => { const n = new Set(s); n.delete(card.id); return n }
    setKnown((s) => (ok ? add(s) : del(s)))
    setAgain((s) => (ok ? del(s) : add(s)))
    go(i + 1)
  }
  const restart = (only?: Set<string>) => {
    setCards(only ? all.filter((c) => only.has(c.id)) : all)
    setKnown(new Set())
    setAgain(new Set())
    setFlipped(false)
    setI(0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose()
      if (done) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped((f) => !f) }
      else if (e.key === 'ArrowRight') go(i + 1)
      else if (e.key === 'ArrowLeft') go(i - 1)
      else if (e.key === 'k' || e.key === 'K') mark(true)
      else if (e.key === 'a' || e.key === 'A') mark(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="fc-overlay" onMouseDown={onClose}>
      <div className="fc-panel" role="dialog" aria-label="Flashcards" onMouseDown={(e) => e.stopPropagation()}>
        <header className="fc-head">
          <div>
            <div className="fc-kicker">Flashcards · {DECK_TITLE}</div>
            <div className="fc-topic">{matched > 0 && i < matched ? `About “${topic}”` : topic}</div>
          </div>
          <button type="button" className="fc-close" aria-label="Close flashcards" onClick={onClose}>×</button>
        </header>

        <div className="fc-progress" aria-hidden>
          <div className="fc-progress-bar" style={{ width: `${(Math.min(i, cards.length) / cards.length) * 100}%` }} />
        </div>

        {done ? (
          <div className="fc-done">
            <div className="fc-done-big">{known.size} / {cards.length}</div>
            <div className="fc-done-sub">cards you know</div>
            <div className="fc-actions">
              {again.size > 0 && <button type="button" className="fc-btn fc-again" onClick={() => restart(again)}>Review {again.size} to study again</button>}
              <button type="button" className="fc-btn" onClick={() => restart()}>Start over</button>
            </div>
          </div>
        ) : (
          <>
            <button type="button" className={`fc-card ${flipped ? 'is-flipped' : ''}`} onClick={() => setFlipped((f) => !f)} aria-label={flipped ? 'Show question' : 'Show answer'}>
              <div className="fc-face fc-front">
                <span className="fc-side">Question</span>
                <span className="fc-text">{card.front}</span>
                <span className="fc-hint">Click or press Space to flip</span>
              </div>
              <div className="fc-face fc-back">
                <span className="fc-side">Answer</span>
                <span className="fc-text fc-answer">{card.back}</span>
                <span className="fc-hint">From slide {card.page}</span>
              </div>
            </button>
            <div className="fc-nav">
              <button type="button" className="fc-arrow" aria-label="Previous card" disabled={i === 0} onClick={() => go(i - 1)}>←</button>
              <span className="fc-count">{i + 1} / {cards.length}</span>
              <button type="button" className="fc-arrow" aria-label="Next card" onClick={() => go(i + 1)}>→</button>
            </div>
            <div className="fc-actions">
              <button type="button" className="fc-btn fc-again" onClick={() => mark(false)}>Study again <kbd>A</kbd></button>
              <button type="button" className="fc-btn fc-know" onClick={() => mark(true)}>I know it <kbd>K</kbd></button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
