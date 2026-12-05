import { describe, expect, it } from 'vitest'
import { MAX_SLIDES, pagesForNode } from './slidePages'

describe('pagesForNode (more slides per node)', () => {
  it('adds the pages around a single cited page', () => {
    expect(pagesForNode([10], 27, { text: 'Anything' })).toEqual([9, 10, 11])
  })
  it("adds the Topic 9 slides behind the node's flashcards", () => {
    const pages = pagesForNode([11], 27, { fileName: 'Topic 9_ International Market Research 1.pdf', text: 'Secondary data' })
    expect(pages).toEqual(expect.arrayContaining([11, 12, 13]))
    expect(pages.length).toBeLessThanOrEqual(MAX_SLIDES)
  })
  it('ignores the flashcards for other files', () => {
    expect(pagesForNode([5], 20, { fileName: 'biology.pdf', text: 'Secondary data' })).toEqual([4, 5, 6])
  })
  it('stays inside the file and falls back to the first pages', () => {
    expect(pagesForNode([1], 2, { text: 'x' })).toEqual([1, 2])
    expect(pagesForNode([], 27, { text: 'x' })).toEqual([1, 2, 3, 4])
  })
})
