/**
 * Flashcards for the demo. Written by hand from the "International Market Research, Part 1" lecture
 * (Session 9) — no AI call. `page` is the slide each card comes from.
 */
export interface Flashcard {
  id: string
  front: string
  back: string
  page: number
  /** Words that link the card to map nodes about the same idea. */
  tags: string[]
}

export const DECK_TITLE = 'International Market Research · Part 1'

export const TOPIC9_DECK: Flashcard[] = [
  { id: 'mr-def', page: 5, tags: ['marketing research', 'research process', 'collect', 'decide'],
    front: 'What is marketing research?',
    back: 'A systematic process of collecting, recording and analyzing data to give actionable information for managerial decisions. It reduces uncertainty and guides strategic planning.' },
  { id: 'cross-cultural', page: 6, tags: ['international marketing research', 'cross-cultural', 'foreign markets'],
    front: 'Why must international research information be "cross-cultural"?',
    back: 'It has to capture not just what consumers do but why, within their own social and economic context. Tools that work at home may fail abroad, so instruments are adapted or redesigned.' },
  { id: 'scope-3', page: 7, tags: ['scope', 'breadth', 'country information', 'demand forecasting', 'marketing plan'],
    front: 'Name the three categories of information in international research.',
    back: '1) General country information  2) Future demand forecasting  3) Marketing plan specifics (pricing, distribution, promotion, competition).' },
  { id: 'unisys', page: 8, tags: ['unisys', 'framework', 'variables', 'economic', 'political', 'cultural', 'demographic'],
    front: 'The Unisys framework examines which six environmental dimensions?',
    back: 'Economic, Demographic, Competition, Cultural, Technological and Political. Cost, time and human capital must be weighed alongside each one.' },
  { id: 'process', page: 9, tags: ['research process', 'steps', 'define problem', 'data sources', 'cost benefit'],
    front: 'List the steps of the international research process.',
    back: 'Define the problem → identify data sources → cost vs. benefit → data collection → analyze & interpret → communicate results. A badly defined problem cascades through every step.' },
  { id: 'src', page: 10, tags: ['self-reference criterion', 'src', 'problem definition', 'bias'],
    front: 'What is the Self-Reference Criterion (SRC)?',
    back: "The unconscious habit of judging foreign markets through your own cultural lens. It makes researchers define problems too narrowly and miss variables that matter abroad." },
  { id: 'secondary-country', page: 11, tags: ['secondary data', 'availability', 'developed markets', 'emerging markets'],
    front: 'How does secondary data differ between developed and emerging markets?',
    back: 'Developed markets (e.g. the USA) have rich, regularly updated public data. Emerging markets have gaps and outdated data, so researchers lean more on primary research.' },
  { id: 'secondary-problems', page: 12, tags: ['secondary data', 'availability', 'reliability', 'comparability'],
    front: 'What are the three core problems with secondary data abroad?',
    back: 'Availability (the data may not exist), Reliability (it may be falsified to look good), and Comparability (definitions and units differ between countries).' },
  { id: 'validate', page: 13, tags: ['validating', 'secondary data', 'validation', 'checklist'],
    front: 'Which four questions validate a secondary data source?',
    back: 'Who collected it? For what purpose? With what methodology? Is it internally consistent?' },
  { id: 'primary', page: 14, tags: ['primary data', 'interviews', 'observation', 'surveys'],
    front: 'What is primary data, and how is it collected?',
    back: 'Data collected specifically for the project at hand, through interviews, observation and surveys. Preferred when secondary data is missing, outdated or insufficient.' },
  { id: 'quant-qual', page: 15, tags: ['quantitative', 'qualitative', 'research methods', 'questionnaires'],
    front: 'Quantitative vs. qualitative research: what does each tell you?',
    back: 'Quantitative (structured questionnaires, large samples) measures WHAT consumers do, in numbers. Qualitative (open questions, observation) reveals WHY they do it.' },
  { id: 'primary-problems', page: 17, tags: ['primary data', 'problems', 'willingness', 'government restrictions'],
    front: 'Give three problems in collecting primary data across cultures.',
    back: 'People may not share opinions with strangers, willingness to take part varies (or answers are just socially desirable), and governments may restrict or forbid research.' },
  { id: 'translation', page: 18, tags: ['back translation', 'parallel translation', 'language', 'sampling'],
    front: 'Back translation vs. parallel translation?',
    back: 'Back: translate A→B, then independently back to A and compare. Parallel: several translators produce versions independently and settle differences by discussion.' },
  { id: 'multicultural', page: 19, tags: ['multicultural research', 'equivalent constructs', 'comparability'],
    front: 'What is the central challenge of multicultural research design?',
    back: 'Balancing comparability with cultural relevance: define equivalent constructs, compare contexts, choose methods per culture, then decide which insights can be standardized.' },
  { id: 'internet', page: 20, tags: ['internet', 'online surveys', 'netnography', 'web tracking'],
    front: 'Name four ways the internet supports international research.',
    back: 'Online surveys, buyer panels & online focus groups, web-visitor tracking, and netnography (studying online communities).' },
  { id: 'demand', page: 21, tags: ['market demand', 'estimating', 'analogy method', 'expert opinion'],
    front: 'Two ways to estimate demand in a new foreign market?',
    back: 'Expert opinion & triangulation (combine local experts\' estimates), and the analogy method (assume demand follows a similar market at the same stage). Correlation ≠ causation.' },
  { id: 'analysis', page: 22, tags: ['data analysis', 'problems', 'language', 'face value'],
    front: 'Why can raw international data not be taken at face value?',
    back: 'Language shapes meaning (e.g. "satisfied" may be politeness) and traditions shape answers, so analysts must ask what cultural filters shaped each response.' },
  { id: 'responsibility', page: 24, tags: ['responsibility', 'decentralized', 'headquarters', 'organization'],
    front: 'Who usually conducts international research, and what is the risk?',
    back: 'A decentralized model: local entities do the research while headquarters sets standards and integrates it. The risk is a communication breakdown between them.' },
  { id: 'communicate', page: 25, tags: ['communicating', 'decision makers', 'executives', 'timeliness'],
    front: 'How should research be communicated to decision makers?',
    back: 'On time (late findings are useless), with executives involved from defining the problem, and ideally with executives joining fieldwork to build market intuition.' },
]

/**
 * The deck ordered for a node or box: cards whose tags share words with its text come first,
 * then the rest in slide order. `matched` is how many cards are about it.
 */
export function cardsFor(text: string, deck: Flashcard[] = TOPIC9_DECK): { cards: Flashcard[]; matched: number } {
  const words = new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3))
  const score = (c: Flashcard) => c.tags.join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((w) => words.has(w)).length
  const scored = deck.map((c, i) => ({ c, i, s: score(c) }))
  const hits = scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.i - b.i)
  const rest = scored.filter((x) => x.s === 0)
  return { cards: [...hits, ...rest].map((x) => x.c), matched: hits.length }
}
