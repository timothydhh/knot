import { cardsFor } from './deck'

/** At most this many slides open for one node. */
export const MAX_SLIDES = 8

/** The demo deck's lecture (Topic 9: International Market Research, Part 1). */
const isTopic9 = (fileName?: string) => Boolean(fileName && /international market research|topic 9/i.test(fileName))

/**
 * Which pages to open for a node, so a node that cites one slide still shows the slides around it.
 * In order of priority: the cited pages; for the Topic 9 lecture, the slides behind this node's flashcards;
 * then the pages just before and after each cited page. Sorted by page, up to MAX_SLIDES.
 */
export function pagesForNode(cited: number[], total: number, opts: { fileName?: string; text: string }): number[] {
  const inRange = (p: number) => p >= 1 && p <= total
  const picked: number[] = []
  const add = (p: number) => {
    if (inRange(p) && !picked.includes(p) && picked.length < MAX_SLIDES) picked.push(p)
  }
  cited.forEach(add)
  if (isTopic9(opts.fileName)) {
    const { cards, matched } = cardsFor(opts.text)
    cards.slice(0, matched).forEach((c) => add(c.page))
  }
  for (const p of cited) {
    add(p - 1)
    add(p + 1)
  }
  // Nothing to go on: the first few pages.
  if (picked.length === 0) for (let p = 1; p <= Math.min(4, total); p++) add(p)
  return picked.sort((a, b) => a - b)
}
