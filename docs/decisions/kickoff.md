# Kickoff decisions (2026-12-25)

What was decided between the original specification and the first plan. **Where this file and the specification differ, this file wins.** The science behind the design rules is in [`../evidence.md`](../evidence.md).

## Changes to the specification

| Topic | Decision |
|---|---|
| Build order | The Compare screen on the sample comes before the data-entry screens, because the user ranked "result on opening" first |
| Weights | Moving a what-if slider rescales the other weights in proportion, so the total stays 100. The weight shown is exactly the weight used; P0-T1 settles the precision |
| Rounding | The total is rounded to 4 decimals as well as each score, and payouts use that total. With 120 tickets, 60% and a 4.2 rating, the total must be 50 and pay $250, not 49.99999 and $0. This replaces "calculate payouts from the unrounded total" |
| Direction | Derived from baseline and goal (goal above baseline means higher is better), because the specification's two formulas are the same one. The Measures screen says the direction in words |
| Minimum score | Optional, and off for new plans. The sample keeps 50 |
| Plan types | A third type, **actual payouts**: one dollar amount per person for last period, typed in or imported |
| Several plans | A scenario holds any number of plans; two menus pick the pair to compare |
| Incomplete people | Anyone missing a result is left out of both plans, and the screen says so. A blank actual payout also leaves the person out of comparisons with that plan |
| Validation | A measure's cap is at least 100. A plan's minimum can't be above its cap |
| Cost figures | Beside "if last quarter repeated", show the cost if everyone reaches their goals and the maximum cost. Not shown for actual payouts, which have no rule to apply |
| Near-misses | Anyone 5 score points or less below a threshold or minimum is marked with what they missed. A threshold is converted to the score it would earn: 110 tickets scores 75, so 108, which scores 70, is 5 points short |
| High scorers who lose | Flagged when the total is in the top quarter of the team, rounded up |
| Volume warning | Each measure can be marked "counts volume". A plan that pays only on such measures shows a warning |
| Baselines | Each records its source and number of periods, shown with the team's lowest, middle and highest result. A result below baseline still scores 0 but is flagged |
| Saved work | One working scenario in the browser, plus file export and import, in place of the Home list. The sample opens when nothing is saved; viewing it never touches saved work, and "Make this mine" asks before replacing any |
| Hide names | A switch shows "Person 1", "Person 2" in entry order, on screen and in the printout. The exported file keeps the names |
| CSV import | Replaces the team after a preview that says how many people will be replaced. Error rows use spreadsheet numbering, so the header is row 1. An optional `actual_payout` column joins the three fixed ones; no measure may use a fixed column's name |
| Notice | Also says that a formula bonus for hourly staff can change overtime pay, so the total cost may be understated. A cost caveat, not legal advice ([29 CFR 778.208](https://www.law.cornell.edu/cfr/text/29/778.208), [DOL Fact Sheet 56C](https://www.dol.gov/agencies/whd/fact-sheets/56c-bonuses)) |
| Feedback | A visible, plain link out that carries nothing from the scenario |
| Releases | Pushes deploy nothing. The live demo changes only when the user approves a release |

Still scope from the specification, though not hard rules: invented people only in the demo, no AI-generated text in version 1, and no trademarked plan names.

## The sample, with names reassigned
In the specification, all five people who lose have names commonly read as women's, and none of the three who gain do. The figures are unchanged and the names are moved. This table replaces the specification's as the test fixture. Everyone's bonus opportunity is $500.

| Person | Tickets closed | Solved first time (%) | Customer rating | Total score | Plan A | Plan B |
|---|---|---|---|---|---|---|
| Tom Walsh | 130 | 62 | 4.1 | 56.0 | $500.00 | $280.00 |
| Priya Nair | 100 | 82 | 4.7 | 88.0 | $0.00 | $440.00 |
| Mei Tan | 115 | 75 | 4.4 | 77.5 | $500.00 | $387.50 |
| Sam Okafor | 95 | 70 | 4.3 | 45.0 | $0.00 | $0.00 |
| Jordan Blake | 122 | 58 | 3.9 | 42.0 | $500.00 | $0.00 |
| Luis Ortega | 108 | 79 | 4.5 | 81.5 | $0.00 | $407.50 |
| Eva Lind | 85 | 85 | 4.8 | 77.0 | $0.00 | $385.00 |
| Dana Reyes | 118 | 66 | 4.2 | 57.0 | $500.00 | $285.00 |
| Alex Kim | 90 | 61 | 4.0 | 11.5 | $0.00 | $0.00 |
| Noor Hassan | 112 | 81 | 4.6 | 93.5 | $500.00 | $467.50 |

- Plan A costs $2,500.00 and Plan B $2,652.50. Three gain, five lose, two are unchanged.
- Largest gain: Priya Nair, +$440.00. Largest loss: Jordan Blake, −$500.00.
- Everyone at goal: $5,000.00 under either plan. Maximum: Plan A $5,000.00, Plan B $6,000.00.
- Without the minimum, Plan B costs $3,145.00; five gain and five lose.
- Near-misses: Sam Okafor, 5 points under Plan B's minimum ($0 instead of $225); Luis Ortega, 2 tickets under Plan A's threshold ($0 instead of $500).
- High scorer who loses: Noor Hassan, the top total, −$32.50.

In the specification's acceptance tests, test 1 is now Tom Walsh and test 2 is Priya Nair.

## Research
- **Prior art: build.** No tool examined shows each person's gain or loss between two bonus plans. The free calculators found cover one employee, one role or a headcount; QuotaPath starts at $525 a month and is framed around sales commissions. G2, Capterra and Etsy blocked the search, so something smaller may have been missed. There is no direct evidence of demand.
- **Libraries:** licenses were read from each library's LICENSE file, and the full set was installed and smoke-tested in Edge. Choices and reasons are in [`../architecture.md`](../architecture.md).
- **License exceptions to the permissive rule:** the Firefox and WebKit builds Playwright downloads contain MPL and LGPL code. They are test tools and never ship. Avoided under the rule: Vite 8 (needs lightningcss, MPL-2.0), axe-core (MPL-2.0) and the Preact Vite preset (caniuse-lite, CC-BY-4.0).
- **Settled by vendor docs:**
  - Safari deletes a site's script-written storage after [seven days of browser use without interaction](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), so the app prompts for a file export.
  - localStorage holds [5 MiB per origin](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), and an account's Pages projects [share one origin](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy), so the storage key is prefixed.
  - [GitHub logs visitors' IP addresses](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), so the app says "nothing you enter leaves this device", never "no one can see you visited".
- **Numbers:** in a throwaway trial, ordinary floating-point maths missed the exact cent on 2,349 of 1,000,000 payouts, and hand calculations from weights shown to one decimal missed 82% of $500 payouts by up to 59 cents after three slider moves. P0-T1 repeats this properly.

## Independent review
A second model reviewed the decisions. Taken: the replay label and cost range, the names, the optional minimum, actual payouts, the validation rules, the overtime caveat, hide names, gated releases, one scenario, the feedback link and testing with managers right after Compare. Not taken: calling Plan B's $2,652.50 a floor, since results could also fall; and a checklist item on feedback frequency, since the studies disagree.

## Critique of the first draft plan
**Taken:** the precision shown in the working is now part of P0-T1, because 16.67 on screen gives $280.005 by hand; the working is tested after slider moves (P1-T7); tasks that build at once no longer share files; the Safari question moved from P0-T5 to P0-T3; timing tests are loose; the user's own cold read is taste, and the managers' test is the must-pass; the scoring model's origins got an evidence entry.
**Dismissed:** the claim that the five evidence rules and the stack were never shown to the user. Both were, on 2026-12-25, without an objection. They are still listed for approval, because they weren't put as questions.
