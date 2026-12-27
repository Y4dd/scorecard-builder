import { NEAR } from '../logic/compare.ts'
import { FEWEST_MEASURES, MOST_MEASURES, SMALL_WEIGHT } from '../logic/measures.ts'
import { FAR } from '../logic/people.ts'
import { footerCopy } from './app.ts'
import { score, weight } from './compare.ts'

// Every finding here comes from docs/evidence.md, in no stronger words than there, and only from
// sources it marks "checked". src/copy/sources.test.ts holds the list below to that file.

/** Name and year as docs/evidence.md has them, the address, and whether only its summary was read. */
export type Source = readonly [name: string, address: string, read?: 'summary']

export const sources = {
  shaw: ['Shaw, Wild & Colquitt 2003', 'https://doi.org/10.1037/0021-9010.88.3.444', 'summary'],
  greenberg: ['Greenberg 1990', 'https://doi.org/10.1037/0021-9010.75.5.561', 'summary'],
  schaubroeck: [
    'Schaubroeck, May & Brown 1994',
    'https://doi.org/10.1037/0021-9010.79.3.455',
    'summary',
  ],
  sandvik: ['Sandvik et al. 2021', 'https://doi.org/10.1287/mnsc.2020.3895', 'summary'],
  hong: ['Hong et al. 2018', 'https://doi.org/10.1111/iere.12278'],
  freeman: ['Freeman, Huang & Li 2021', 'https://docs.iza.org/dp14125.pdf'],
  jenkins: ['Jenkins et al. 1998', 'https://doi.org/10.1037/0021-9010.83.5.777', 'summary'],
  garbers: ['Garbers & Konradt 2014', 'https://doi.org/10.1111/joop.12039', 'summary'],
  kim: ['Kim, Gerhart & Fang 2022', 'https://doi.org/10.1037/apl0000851', 'summary'],
  abernathy2002: ['Abernathy 2002', 'https://doi.org/10.1037/h0099954', 'summary'],
  abernathy2012: [
    'Abernathy 2012',
    'https://aubreydaniels.com/blog/the-ten-commandments-of-performance-measurement',
  ],
  sturman: [
    'Sturman, Cheramie & Cashen 2005',
    'https://doi.org/10.1037/0021-9010.90.2.269',
    'summary',
  ],
  barnett: ['Barnett et al. 2005', 'https://doi.org/10.1093/ije/dyh299', 'summary'],
  dulebohn: ['Dulebohn & Martocchio 1998', 'https://doi.org/10.1177/014920639802400401', 'summary'],
  sweins: ['Sweins & Kalmi 2008', 'https://doi.org/10.1111/j.1748-8583.2008.00074.x', 'summary'],
  day: ['Day 2011', 'https://doi.org/10.1108/01425451111153862', 'summary'],
  larkin: ['Larkin 2014', 'https://doi.org/10.1086/673371', 'summary'],
  kuhn: ['Kuhn & Yu 2025', 'https://doi.org/10.1287/mnsc.2023.01661', 'summary'],
  bateman: ['Bateman & Ludwig 2004', 'https://doi.org/10.1300/j075v23n01_03'],
  lee: ['Lee, Locke & Phan 1997', 'https://doi.org/10.1177/014920639702300403', 'summary'],
  schweitzer: ['Schweitzer, Ordóñez & Douma 2004', 'https://doi.org/10.2307/20159591'],
  griffith: ['Griffith & Neely 2009', 'https://doi.org/10.1086/596324'],
  ittner: ['Ittner, Larcker & Meyer 2003', 'https://doi.org/10.2308/accr.2003.78.3.725', 'summary'],
  dahl: ['Dahl & Pierce 2020', 'https://doi.org/10.5465/amd.2018.0007'],
  hekman: ['Hekman et al. 2010', 'https://doi.org/10.5465/amj.2010.49388763'],
  christ: ['Christ et al. 2016', 'https://doi.org/10.1016/j.aos.2016.03.003', 'summary'],
  dewi: ['Dewi & Nusraningrum 2020', 'https://doi.org/10.22441/ihasj.2020.v3i1.05'],
} as const satisfies Record<string, Source>

export type SourceId = keyof typeof sources

/** Copies that cost nothing, where docs/evidence.md lists one, and what each is. */
export const freeCopies: Partial<Record<SourceId, readonly [address: string, what: string]>> = {
  hong: ['https://hdl.handle.net/10419/89661', 'free copy of the 2013 working paper'],
  bateman: ['https://doi.org/10.71889/5fylantbak.30806861', 'free copy'],
  schweitzer: [
    'https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Goal-Setting_1.pdf',
    'free copy',
  ],
  griffith: ['https://discovery.ucl.ac.uk/id/eprint/16498/1/16498.pdf', 'free copy'],
  dahl: ['https://vbn.aau.dk/ws/files/338215745/AMD_2018_0007.final.pdf', 'free copy'],
  hekman: [
    'https://leeds-faculty.colorado.edu/dahe7472/AMJ%20Best%20Paper%20Finalist%202011.pdf',
    'free copy',
  ],
}

export interface Point {
  title: string
  text: string
  support?: string
  /** Lists of sources, each with what kind they are when that isn't plain. */
  sources: readonly (readonly [kind: string, ids: readonly SourceId[]])[]
}

const limits: Point[] = [
  {
    title: 'The direct evidence for scorecard pay is thin and mixed',
    text: 'No study checked for this tool tests a plan like the one modeled here, which pays each person by a formula on their own scorecard. The closest scored whole branches of one distribution firm: sales rose, costs rose at least as much, and trading profit didn’t rise overall. At one financial firm, managers weighted the scorecard by judgment. There were complaints of favoritism, and the firm replaced it with a formula on revenue alone.',
    sources: [['', ['griffith', 'ittner']]],
  },
  {
    title: 'Use of some medicines rose after firms adopted performance pay',
    text: 'Across 1,309 Danish firms, use of antidepressant and anti-anxiety drugs rose 4% to 6% after firms adopted performance pay. The authors say this isn’t shown to be causal.',
    sources: [['', ['dahl']]],
  },
  {
    title: 'Gaming a commission plan can be costly',
    text: 'At one software vendor, salespeople timed deals and gave discounts to benefit from an accelerating commission. That cost 6% to 8% of revenue.',
    sources: [['', ['larkin']]],
  },
]

const rules: Point[] = [
  {
    title: 'Everyone who would lose money gets a reason',
    text: 'Explaining a pay loss tends to soften how people react to it. The studies tested people explaining a decision, not a line of text beside a number, so use the reason to help you explain.',
    support: 'strong.',
    sources: [['', ['shaw', 'greenberg', 'schaubroeck']]],
  },
  {
    title: 'High total scores with lower pay are marked',
    text: 'In one sales call center, a change that cut pay raised quitting among the most productive people, and much less among the rest.',
    support: 'one firm.',
    sources: [['', ['sandvik']]],
  },
  {
    title: 'A plan that pays only for how much gets done shows a warning',
    text: 'Paying for one thing can pull effort away from what isn’t paid. It doesn’t always happen: reviews of many studies, which cover incentives in general, don’t show them lowering quality on average.',
    support: 'mixed.',
    sources: [
      ['', ['hong', 'freeman']],
      ['Weighing against it:', ['jenkins', 'garbers', 'kim']],
      ['Advice from practice, not studies:', ['abernathy2002', 'abernathy2012']],
    ],
  },
  {
    title: 'The comparison replays a past period and isn’t a forecast',
    text: 'One period is a noisy guide to someone’s usual results, and unusually high or low results tend to be followed by more ordinary ones. People can also work differently once the plan changes.',
    support: 'strong.',
    sources: [['', ['sturman', 'barnett', 'freeman']]],
  },
  {
    title: 'Every payout opens to its working',
    text: 'People who understand a pay plan, or feel pay is well explained, tend to judge it fairer and to be more satisfied. These are surveys, so they can’t show that one causes the other.',
    support: 'moderate, surveys only.',
    sources: [['', ['dulebohn', 'sweins', 'day']]],
  },
  {
    title: 'Near-misses are marked',
    text: 'Where pay steps up at a line, results tend to bunch at it. Plans where pay isn’t a straight line cost one firm 6% to 8% of revenue through gaming, and paid off for another. That is a reason to show the line, not to call it bad.',
    support: 'contested.',
    sources: [
      ['', ['larkin', 'freeman', 'kuhn', 'bateman']],
      ['Experiments:', ['lee', 'schweitzer']],
    ],
  },
]

/** Also on the Measures screen. The questions are those in docs/evidence.md, word for word. */
const checklist: Point[] = [
  {
    title: 'Can the person control this result?',
    text: 'One practitioner’s advice is to measure only what the person largely controls.',
    sources: [['Advice from practice, not a study:', ['abernathy2012']]],
  },
  {
    title: 'Could someone raise the number without doing better work?',
    text: 'At one software vendor, salespeople timed deals and gave discounts to benefit from an accelerating commission. At one insurer, agents signed up more unsuitable customers after the sales thresholds and the bonuses for meeting them went up.',
    sources: [['', ['larkin', 'freeman']]],
  },
  {
    title: 'Do part-time staff and people on leave have the same chance to score?',
    text: 'This is a point of fairness, not a research finding. One practitioner advises giving everyone an equal chance to earn the maximum, without naming these groups.',
    sources: [['Advice from practice, not a study:', ['abernathy2012']]],
  },
  {
    title: 'If it is a customer rating, could it be biased by gender or race?',
    text: 'In a US medical group, a staged bookstore video and golf clubs, customers tended to rate women and nonwhite staff, or the places they worked, lower.',
    sources: [['', ['hekman']]],
  },
  {
    title: 'Could this measure get feedback instead of pay?',
    text: 'In two experiments, paying for one part of a task and giving feedback on the other could beat paying for both. The summary doesn’t say how feedback does with no pay at all.',
    sources: [['', ['christ']]],
  },
]

export const sourcesCopy = {
  title: footerCopy.sources,
  back: footerCopy.back,
  intro: [
    'What this tool does, the research behind it, and what that research can’t tell you. Nothing here shows that a scorecard or a bonus will improve your team’s results.',
    'Where a source says “summary only”, only its published summary was read. For the others, the main results and conclusions were read too.',
  ],
  limits: 'Before you rely on this',
  rules: 'What the tool does, and why',
  checklist: 'Questions to ask about each measure',
  points: { limits, rules, checklist },
  support: 'Support:',
  summaryOnly: '(summary only)',
  /** Only a screen reader reads it, after a free copy's own words: alone, they don't say of what. */
  copyOf: (name: string) => ` of ${name}`,
  scoring: 'Where the scoring comes from',
  matrix: {
    text: 'The scoring is adapted from the objective matrix, a way to measure productivity. As one factory study describes it, the matrix gives the current average 3 points out of 10. Here the baseline scores 0. So if you enter the team’s usual result as the baseline, usual work earns nothing on that measure.',
    sources: [['', ['dewi']]],
  } satisfies Omit<Point, 'title'>,
  choices: 'This tool’s own choices',
  choicesHint: 'These are conventions, not science.',
  choicesList: [
    `A scorecard has ${FEWEST_MEASURES} to ${MOST_MEASURES} measures. With fewer or more, the Measures screen shows a note, and it works all the same.`,
    `A weight above 0% and under ${weight(SMALL_WEIGHT)} gets a note on the Measures screen.`,
    'A new plan starts without a minimum score.',
    'A result at the baseline scores 0, and so does one short of it.',
    'A score is capped at 120, unless you change the measure’s cap.',
    'Scores rise in a straight line from the baseline, through 100 at the goal, to the cap.',
    `A near-miss is ${score(NEAR)} score points or less short of a threshold or a minimum.`,
    'A high total score is one in the top quarter of the team, rounded up.',
    `A result more than ${score(FAR)} score points from the baseline, on either side and before any cap, gets a question on the People screen, in case it is a slip.`,
  ],
}
