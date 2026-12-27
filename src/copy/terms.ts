/** What each term on the screens means, shown when someone asks. A limit that is this tool's own choice
 * says so on the sources page (src/copy/sources.ts). */
export const termCopy = {
  goal: 'Each measure has a goal: the result that scores 100. A better result scores more, up to a cap.',
  baseline:
    'Each measure has a baseline: the result that scores 0. A result at the baseline, or short of it, earns nothing on that measure. It is where earning starts, not necessarily the team’s usual result.',
  weight:
    'How much a measure counts toward the total score. The weights always add up to 100%, so when one goes up, the others go down.',
  totalScore:
    'Each result’s score times its measure’s weight, added up. It is 100 when every result is exactly at its goal, and 0 when none is better than its baseline.',
  cap: 'The most that counts. A score stops at its measure’s cap, and what a plan pays stops at the plan’s cap.',
  minimum: 'The lowest total score a plan pays for. Below it, the plan pays nothing.',
}

export type TermId = keyof typeof termCopy

/** A text with terms in it: each term as its id, then the word as it is written there. */
export type Words = readonly (string | readonly [TermId, string])[]

/** The same text where nothing can be opened. */
export const plain = (words: Words) =>
  words.map((part) => (typeof part === 'string' ? part : part[1])).join('')
