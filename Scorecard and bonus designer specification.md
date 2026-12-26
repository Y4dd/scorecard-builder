# Scorecard and bonus designer: specification

Dec 23, 2026

A browser tool that builds a weighted scorecard for a team and compares what different bonus plans would pay each person, before anyone’s pay changes. Version 1 is a static site with no server and no AI-generated content. It models pay plans; it does not decide them.

## Goals and users

**Goals**

- A manager can build a scorecard and compare two pay plans in under thirty minutes.
- Every payout can be traced to the measures, weights and results behind it.
- Changing a weight shows its effect on every person’s pay immediately.
- The numbers are exact: totals match a hand calculation to the cent.

**Non-goals**

- It does not run payroll, approve bonuses or give legal or tax guidance.
- It does not choose the measures. The user brings them.
- It does not store anything on a server or generate text with AI in version 1.

**Users**

- **Team manager (primary).** Owns a team whose bonus rests on one number and wants to see the alternatives.
- **HR or compensation lead.** Checks cost and fairness before a plan changes.
- **Consultant.** Uses it with a client to design a plan and show its effects.

**User stories**

1. As a manager, I define a few measures with a baseline and a goal so performance is scored on a common scale.
2. As a manager, I weight the measures so the scorecard reflects what matters most.
3. As a manager, I import last quarter’s results so the comparison uses real history.
4. As a manager, I describe the current plan and a scorecard plan so I can compare them side by side.
5. As an HR lead, I see the total cost of each plan and who gains or loses, so I can judge the change.
6. As a consultant, I move a weight and watch payouts change, so the client sees what each choice rewards.
7. As a manager, I export a one-page comparison to take to a decision meeting.

## Screens and flow

The flow runs Measures, People and data, Scores, Plans, Compare. Each saved set of measures, people, results and plans is a scenario.

**1. Home**

- A list of scenarios with name and date. Buttons: New scenario, Import, Load sample scenario.

**2. Measures**

- A table with one row per measure: name, unit, direction (higher or lower is better), baseline, goal, weight and cap.
- A running total of weights, shown in red until it equals 100.
- Warnings: fewer than two or more than five measures; any weight under 10; goal equal to baseline, which blocks saving.

**3. People and data**

- A table of people: name, role and bonus opportunity in dollars.
- A results grid for the chosen period: one row per person, one column per measure.
- CSV import with a preview. Rows with errors are listed by row number and nothing is imported until all rows are valid.

**4. Scores**

- One row per person: the score on each measure and the weighted total. Sortable by any column.
- Clicking a person shows the calculation for each measure.
- People with a missing result are marked Incomplete and left out of totals.

**5. Plans**

- Add a plan of one of two types.
- **Single threshold:** pick a measure, a threshold and a fixed payout.
- **Scorecard:** set a minimum qualifying score and a cap as a percentage of the bonus opportunity.

**6. Compare**

- A table with one row per person: payout under each plan and the difference.
- A bar chart of payout per person under each plan, sorted by the difference.
- Summary figures: total cost of each plan, number of people who gain, number who lose, largest gain and largest loss.
- A what-if panel with one slider per weight. Changes update the page live and are discarded unless the user presses Apply.

**7. Summary**

- A print view that fits one page: the measures and weights, the two plans, the summary figures and the per-person table.

## Data model

Money is held in whole cents. Everything belongs to a scenario, which is what the user saves, exports and compares.

```ts
type Direction = 'higher' | 'lower';

interface Measure {
  id: string;
  name: string;
  unit: string;             // e.g. 'tickets', '%', 'rating'
  direction: Direction;
  baseline: number;         // scores 0
  goal: number;             // scores 100
  weight: number;           // all weights total 100
  cap: number;              // highest score allowed, default 120
}

interface Performer {
  id: string;
  name: string;
  role: string;
  bonusOpportunityCents: number;
}

interface Result {
  performerId: string;
  measureId: string;
  period: string;           // e.g. '2026-Q4'
  value: number;
}

type Plan =
  | { id: string; name: string; type: 'threshold';
      measureId: string; threshold: number; payoutCents: number }
  | { id: string; name: string; type: 'scorecard';
      minScore: number; capPercent: number };

interface Scenario {
  id: string;
  name: string;
  period: string;
  measures: Measure[];
  performers: Performer[];
  results: Result[];
  plans: Plan[];
  updatedAt: string;
}

interface PersonScore {
  performerId: string;
  measureScores: Record<string, number>; // keyed by measure id
  total: number | null;     // null when a result is missing
}

interface Payout {
  performerId: string;
  planId: string;
  cents: number;
}
```

Store all scenarios in `localStorage` under one key with a schema version number.

## Scoring and payout rules

All logic lives in pure functions with no access to the screen or storage.

**Measure score**

- Higher is better: raw = (actual − baseline) ÷ (goal − baseline) × 100.
- Lower is better: raw = (baseline − actual) ÷ (baseline − goal) × 100.
- Score = raw, limited to between 0 and the measure’s cap. A result below baseline scores 0, never a negative number.
- Round each score to four decimal places before using it, to keep floating-point noise out of the totals.

**Total score**

- Total = sum of (measure score × weight) ÷ 100.
- A person with any missing result has no total and is left out of plan totals.
- Show totals to one decimal place. Calculate payouts from the unrounded total.

**Payouts**

- **Single threshold:** pays the fixed amount when the named measure reaches the threshold (at or above for higher-is-better, at or below for lower-is-better). Otherwise pays nothing.
- **Scorecard:** pays nothing when the total is below the minimum score. Otherwise pays bonus opportunity × the smaller of the total and the cap percent ÷ 100, rounded to the nearest cent.

**Comparison figures**

- Total cost of a plan = sum of its payouts.
- A person gains when their payout under the second plan is higher than under the first, and loses when it is lower.

**Worked example**

The measures, each with a cap of 120:

| Measure | Baseline | Goal | Weight |
| --- | --- | --- | --- |
| Tickets closed | 80 | 120 | 40 |
| Solved first time (%) | 60 | 80 | 30 |
| Customer rating | 4.0 | 4.6 | 30 |

Two agents, each with a bonus opportunity of $500. Plan A pays $500 for 110 or more tickets closed. Plan B is a scorecard plan with a minimum score of 50 and a cap of 120%.

|  | Agent A | Agent B |
| --- | --- | --- |
| Tickets closed | 130, scores 120 (capped from 125) | 100, scores 50 |
| Solved first time | 62%, scores 10 | 82%, scores 110 |
| Customer rating | 4.1, scores 16.67 | 4.7, scores 116.67 |
| Total score | 48 + 3 + 5 = 56.0 | 20 + 33 + 35 = 88.0 |
| Plan A payout | $500 | $0 |
| Plan B payout | $280 | $440 |

Plan A pays only the agent with high volume and weak quality. Plan B reverses that. These two agents are the first two test cases.

## Sample scenario and import format

Every name and figure below is invented. The sample is a ten-person customer support team for one quarter, using the three measures and two plans from the worked example. Each person’s bonus opportunity is $500.

| Person | Tickets closed | Solved first time (%) | Customer rating | Total score | Plan A | Plan B |
| --- | --- | --- | --- | --- | --- | --- |
| Dana Reyes | 130 | 62 | 4.1 | 56.0 | $500.00 | $280.00 |
| Sam Okafor | 100 | 82 | 4.7 | 88.0 | $0.00 | $440.00 |
| Priya Nair | 115 | 75 | 4.4 | 77.5 | $500.00 | $387.50 |
| Luis Ortega | 95 | 70 | 4.3 | 45.0 | $0.00 | $0.00 |
| Mei Tan | 122 | 58 | 3.9 | 42.0 | $500.00 | $0.00 |
| Jordan Blake | 108 | 79 | 4.5 | 81.5 | $0.00 | $407.50 |
| Alex Kim | 85 | 85 | 4.8 | 77.0 | $0.00 | $385.00 |
| Noor Hassan | 118 | 66 | 4.2 | 57.0 | $500.00 | $285.00 |
| Tom Walsh | 90 | 61 | 4.0 | 11.5 | $0.00 | $0.00 |
| Eva Lind | 112 | 81 | 4.6 | 93.5 | $500.00 | $467.50 |

**Expected comparison figures**

- Plan A costs $2,500.00 and Plan B costs $2,652.50.
- Moving from Plan A to Plan B, three people gain, five lose and two are unchanged.
- The largest gain is Sam Okafor at +$440.00. The largest loss is Mei Tan at −$500.00.

These figures were checked by calculation. Use the table as the fixture for the comparison tests.

**CSV import**

One row per person. The first three columns are fixed; every other column must match a measure name, ignoring letter case.

```csv
name,role,bonus_opportunity,Tickets closed,Solved first time,Customer rating
Dana Reyes,Support agent,500,130,62,4.1
Sam Okafor,Support agent,500,100,82,4.7
```

Reject the whole file, naming the row and column, when:

- a column does not match any measure, or a measure has no column;
- a value is not a number, or the bonus opportunity is negative;
- a name is empty or repeats.

A blank result is allowed. That person is imported and marked Incomplete.

## Build plan

**File layout**

```text
src/
  data/        sampleScenario.ts
  logic/       score.ts, payout.ts, compare.ts, validate.ts
  logic/__tests__/
  store/       persistence.ts, importExport.ts, csv.ts
  screens/     Home, Measures, PeopleData, Scores, Plans, Compare, Summary
  components/  editable table, weight slider, payout chart
```

Use one charting library for the payout chart, for example Recharts.

**Phases**

| Phase | Build | Done when |
| --- | --- | --- |
| 1 | Types and all logic, with no screens | Every acceptance test below passes |
| 2 | Measures screen with validation | The three sample measures can be entered; saving is blocked until weights total 100 |
| 3 | People and data screen with CSV import | The sample CSV imports; a bad file is rejected with the row named |
| 4 | Scores and Plans screens | The sample totals match the table in this document |
| 5 | Compare screen with chart and what-if sliders | The comparison figures match; moving a slider updates every payout at once |
| 6 | Summary print view, sample loader, README and deployment | The summary prints on one page; the live demo opens on the sample scenario |

**Acceptance tests**

| # | Setup | Expected |
| --- | --- | --- |
| 1 | Dana Reyes in the sample | Scores 120, 10 and 16.67; total 56.0; Plan A $500.00; Plan B $280.00 |
| 2 | Sam Okafor in the sample | Total 88.0; Plan A $0.00; Plan B $440.00 |
| 3 | The whole sample | Plan A $2,500.00; Plan B $2,652.50; three gain, five lose, two unchanged |
| 4 | Lower-is-better measure: baseline 10, goal 6, actual 7 | Score 75 |
| 5 | A result below baseline | Score 0, not negative |
| 6 | Total score 45 with a minimum of 50 | Scorecard payout $0.00 |
| 7 | Total score 130 with a plan cap of 120% | Pays 120% of the bonus opportunity |
| 8 | Weights total 90 | Saving blocked with a message showing the total |
| 9 | Goal equal to baseline | Validation error on that measure |
| 10 | A CSV with a non-numeric value in row 3 | Import rejected, naming row 3 and the column |
| 11 | A person with one blank result | Marked Incomplete and left out of plan totals |
| 12 | A what-if slider moved, then the page left without Apply | Saved weights unchanged |

## Risks and later versions

**Risks**

- **It touches people’s pay.** State on every comparison that the tool models options and that the decision, and any legal review, belongs to the organization.
- **Pay data is sensitive.** Version 1 keeps everything on the user’s own device. The public demo uses invented people only.
- **A scorecard can still reward the wrong thing.** The tool cannot judge whether a measure is under the person’s control or can be gamed. Add a short checklist on the Measures screen and leave the judgment to the user.
- **Naming.** Use plain descriptive names for plan types. Do not use any consultancy’s trademarked plan names.
- **Rounding disputes.** Payouts must match a hand calculation to the cent. The worked example and the sample table are the proof; keep them in the tests.

**Later versions**

- Several periods, with a trend per person and per measure.
- Team-level measures shared by everyone on the team.
- A funding multiplier that scales all payouts by a company or unit result.
- Steps or bands in place of a straight-line scale between baseline and goal.
- Export of approved payouts in a format a payroll system can read.
