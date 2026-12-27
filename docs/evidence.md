# Evidence

What the app may say about pay and performance science, and where each claim comes from. The app states a finding only if its source is marked **checked** below, and in no stronger words than its row here.

**Status (P0-T8, 2026-12-26):** every source is **checked** or **dropped**. How the check was done, what the behavior-management literature adds, and what changed are in [`decisions/phase-0.md`](decisions/phase-0.md).

- **checked, paper:** the paper or article is free. Its abstract, main results and conclusions were read, not every page.
- **checked, abstract:** only the abstract was read, at the publisher, PubMed, a university library, RePEc, or as the publisher deposited it with Crossref. Say no more than the abstract says.
- **dropped:** not read at a proper source, so the app can't use it. It doesn't mean the study is wrong.

Years are the journal issue's, as Crossref gives them. "OBM" is Organizational Behavior Management.

## Rules the design follows

| Rule | What the app does | What the evidence allows it to say | Sources | Support |
|---|---|---|---|---|
| R1. Explain losses | Everyone who would lose money gets a reason, and high scorers who would lose are flagged | Explaining a pay loss tends to soften how people react to it. In one sales firm, more of the best performers quit after a change that cut pay | Shaw 2003, Greenberg 1990, Schaubroeck 1994; Sandvik 2021 for the flag | Strong for explaining; one firm for the flag |
| R2. Warn when only volume is paid | A plan or scorecard made only of volume measures shows a warning | Paying for one thing can pull effort away from what isn't paid. It doesn't always happen: reviews of many studies, which cover incentives in general and not only pay for volume, don't show them lowering quality on average | Hong 2018, Freeman 2021; weighing against it: Jenkins 1998, Garbers 2014, Kim 2022. Practitioner advice: Abernathy 2002 and 2012 | Mixed |
| R3. A replay, not a forecast | Compare says it replays past results; each baseline shows its source and number of periods | One period is a noisy guide to someone's usual results, and unusually high or low results tend to be followed by more ordinary ones. People can also work differently once the plan changes | Sturman 2005, Barnett 2005; Freeman 2021 for the last point | Strong |
| R4. Show the working | Every payout opens to its calculation | People who understand a pay plan, or feel pay is well explained, tend to judge it fairer and to be more satisfied. These surveys can't show that one causes the other | Dulebohn 1998, Sweins 2008, Day 2011 | Moderate, surveys only |
| R5. No hidden cliffs | The minimum score is optional and near-misses are marked | Where pay steps up at a line, results tend to bunch at it. Pay that isn't a straight line cost one firm 6% to 8% of revenue through gaming, and paid off for another | Larkin 2014, Freeman 2021, Kuhn 2025; experiments Lee 1997, Schweitzer 2004; Bateman 2004 | Contested: it supports showing the line, not calling it bad |

## Sources

| Source | Status | What it found, and its limits |
|---|---|---|
| Shaw, Wild & Colquitt 2003, [10.1037/0021-9010.88.3.444](https://doi.org/10.1037/0021-9010.88.3.444) | checked, abstract | Review of 54 samples: explanations had strong effects on fairness judgments and on how people responded, more so after bad outcomes. Excuses helped more than justifications |
| Greenberg 1990, [10.1037/0021-9010.75.5.561](https://doi.org/10.1037/0021-9010.75.5.561) | checked, abstract | Manufacturing plants during a temporary 15% pay cut: theft rose, but less where the reason was explained thoroughly and with care |
| Schaubroeck, May & Brown 1994, [10.1037/0021-9010.79.3.455](https://doi.org/10.1037/0021-9010.79.3.455) | checked, abstract | Randomized field experiment, 173 salaried staff in a pay freeze: an explanation softened the effect of hardship on attitudes, intentions to quit and fairness judgments |
| Sandvik et al. 2021, [10.1287/mnsc.2020.3895](https://doi.org/10.1287/mnsc.2020.3895) | checked, abstract | One sales call center: a change that cut take-home pay by 7% for the average affected worker raised quitting among the most productive, and much less among the rest. Performance barely changed among those who stayed |
| Hong et al. 2018, [10.1111/iere.12278](https://doi.org/10.1111/iere.12278), [free copy](https://hdl.handle.net/10419/89661) of the 2013 working paper | checked, paper | Field experiment with 126 workers in five Chinese firms: a bonus for quantity raised output and also the rate of defects. The rise in defects was significant only for workers whose base pay was a flat rate |
| Freeman, Huang & Li 2021, [IZA paper 14125](https://docs.iza.org/dp14125.pdf), also [10.3386/w25507](https://doi.org/10.3386/w25507) (first issued 2019) | checked, paper | Working paper on one Chinese insurer that raised its sales thresholds and the lump-sum bonuses for meeting them. Life insurance commission rose about 39% to 54%, depending on how new the agent was. Agents also sold less of what wasn't covered, signed up more unsuitable customers, and bunched just above the thresholds. By the authors' rough estimate the gains far outweighed those costs, and turnover fell |
| Jenkins et al. 1998, [10.1037/0021-9010.83.5.777](https://doi.org/10.1037/0021-9010.83.5.777) | checked, abstract | Review of 39 studies: incentives were related to quantity (corrected correlation .34) and not to quality |
| Garbers & Konradt 2014, [10.1111/joop.12039](https://doi.org/10.1111/joop.12039) | checked, abstract | Review of 146 studies: individual incentives (116 of the studies) helped on average, and more on what the authors call "qualitative" performance measures (0.39) than on quantitative ones (0.28) |
| Kim, Gerhart & Fang 2022, [10.1037/apl0000851](https://doi.org/10.1037/apl0000851) | checked, abstract | Review: incentives helped in interesting and in dull tasks, and that held at different incentive strengths. They helped less when performance was measured as quality |
| Bateman & Ludwig 2004, [10.1300/j075v23n01_03](https://doi.org/10.1300/j075v23n01_03), [free copy](https://doi.org/10.71889/5fylantbak.30806861) | checked, paper | OBM. Warehouse staff were paid per case picked and fined for errors. When they could win the fines back by meeting a weekly error goal, with feedback, errors fell from 3.16 to 2.54 per 1,000 cases for 23 people (the abstract calls this 10%; its own figures give about 20%). Errors also averaged about 13% lower at a comparison warehouse without the program (6.49 to 5.62), and there was no significance test, so the program can't be credited with the whole drop. Those near the goal improved most, those already under it didn't improve, and some far from it never reached it. Goals, feedback and money changed together |
| Abernathy 2002, [10.1037/h0099954](https://doi.org/10.1037/h0099954) | checked, abstract | OBM practitioner article: single-measure pay (commission, piece rate) and group plans (profit sharing) each have built-in problems, and a performance matrix is his answer. Not a study |
| Abernathy 2012, [The Ten Commandments of Performance Measurement](https://aubreydaniels.com/blog/the-ten-commandments-of-performance-measurement) | checked, paper | OBM practitioner advice: an excerpt from his book *Pay for Profit*, posted by a consulting firm. Measure only what the person largely controls, never only quantity or only quality, and give everyone an equal chance to earn the maximum. It also advises frequent feedback, at least monthly. Advice, not a study |
| Sturman, Cheramie & Cashen 2005, [10.1037/0021-9010.90.2.269](https://doi.org/10.1037/0021-9010.90.2.269) | checked, abstract | Review: test-retest reliability of performance measures ran from .83 down to .50, lowest for objective measures in complex jobs. The link between two measurements weakens as time passes |
| Barnett et al. 2005, [10.1093/ije/dyh299](https://doi.org/10.1093/ije/dyh299) | checked, abstract | Statistics paper: unusually high or low measurements tend to be followed by ones closer to the average, which can look like real change |
| Dulebohn & Martocchio 1998, [10.1177/014920639802400401](https://doi.org/10.1177/014920639802400401) | checked, abstract | Survey of 368 employees at one plant with group incentive pay: understanding the plan went with judging both the process and the payout fair |
| Sweins & Kalmi 2008, [10.1111/j.1748-8583.2008.00074.x](https://doi.org/10.1111/j.1748-8583.2008.00074.x) | checked, abstract | Survey of about 750 people in 30 Finnish firms with profit sharing: better communication went with knowing the plan better, and that with satisfaction and commitment |
| Day 2011, [10.1108/01425451111153862](https://doi.org/10.1108/01425451111153862) | checked, abstract | Survey of 384 employees of one US university: how well pay was communicated went with satisfaction with pay, partly through fairness |
| Larkin 2014, [10.1086/673371](https://doi.org/10.1086/673371) | checked, abstract | One software vendor with an accelerating commission, not a fixed bonus: salespeople timed deals and discounted to benefit, which cost 6% to 8% of revenue |
| Kuhn & Yu 2025, [10.1287/mnsc.2023.01661](https://doi.org/10.1287/mnsc.2023.01661) | checked, abstract | 103 small retail teams: daily sales bunched at the point where the commission rate stepped up. The authors think teams used the line as a shared goal |
| Lee, Locke & Phan 1997, [10.1177/014920639702300403](https://doi.org/10.1177/014920639702300403) | checked, abstract | Experiment: under a bonus, people did worse with a hard goal than with a medium one; under a piece rate it was the opposite |
| Schweitzer, Ordóñez & Douma 2004, [10.2307/20159591](https://doi.org/10.2307/20159591), [free copy](https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Goal-Setting_1.pdf) | checked, paper | Lab study, 154 students: those given a goal overstated their results more than those told to do their best, whether or not money was paid for meeting it, and most often when they had just missed it. Paying added no significant amount on top of the goal itself |
| Griffith & Neely 2009, [10.1086/596324](https://doi.org/10.1086/596324), [free copy](https://discovery.ucl.ac.uk/id/eprint/16498/1/16498.pdf) | checked, paper | One distribution firm, 156 branches moved from a profit bonus to points on 16 scorecard measures, scored by branch. Sales rose, costs rose at least as much, and trading profit didn't rise overall. Branches with experienced managers did better |
| Ittner, Larcker & Meyer 2003, [10.2308/accr.2003.78.3.725](https://doi.org/10.2308/accr.2003.78.3.725) | checked, abstract | One financial firm where managers weighted the scorecard by judgment: complaints of favoritism and uncertainty, and the firm replaced it with a formula on revenue alone |
| Dahl & Pierce 2020, [10.5465/amd.2018.0007](https://doi.org/10.5465/amd.2018.0007), [free copy](https://vbn.aau.dk/ws/files/338215745/AMD_2018_0007.final.pdf) (online 2019) | checked, paper | 1,309 Danish firms, 318,717 employees: use of antidepressant and anti-anxiety drugs rose 4% to 6% after firms adopted performance pay, most among older and low-performing staff. The authors say this isn't shown to be causal |
| Hekman et al. 2010, [10.5465/amj.2010.49388763](https://doi.org/10.5465/amj.2010.49388763), [free copy](https://leeds-faculty.colorado.edu/dahe7472/AMJ%20Best%20Paper%20Finalist%202011.pdf) | checked, paper | Three samples (a US medical group, a staged bookstore video, golf clubs): customers tended to rate women and nonwhite staff, or the places they worked, lower. In the medical group this held after objective performance was taken into account, but only 13 of its 113 doctors were nonwhite. In the video study the nonwhite employee wasn't rated lower, only the store |
| Christ et al. 2016, [10.1016/j.aos.2016.03.003](https://doi.org/10.1016/j.aos.2016.03.003), [library record](https://scholarsarchive.byu.edu/facpub/8211/) | checked, abstract | Two experiments: paying for one part of a task and giving feedback on the other could beat paying for both. The abstract doesn't report feedback with no pay at all |
| Abernathy 2015, [Business, Blind Men, and Elephants](https://www.aubreydaniels.com/sites/default/files/pdf/articles/IntegratedPerformanceMeasurement_2015.pdf) | checked, paper | OBM practitioner article: he chose Felix and Riggs' performance matrix, which weights each measure, puts it on a common scale and adds up |
| Snyder, undated, [Creating a Profit-Focused Workplace](https://aubreydaniels.com/media-center/creating-profit-focused-workplace) | checked, paper | Company article: Abernathy attached incentive pay to each matrix, so that a person's payout depended on their score and on the company's profit. Its "33 percent" average improvement comes with no method: don't use it |
| Dewi & Nusraningrum 2020, [10.22441/ihasj.2020.v3i1.05](https://doi.org/10.22441/ihasj.2020.v3i1.05) | checked, paper | A factory study that sets out the objective matrix step by step and credits it to Riggs, 1983. A secondary source, and it doesn't mention pay |
| Felix & Riggs 1983, "Productivity measurement by objectives", [10.1002/npr.4040020407](https://doi.org/10.1002/npr.4040020407) | dropped | The original article. Crossref confirms it exists; neither text nor abstract could be read. Name the authors only through Abernathy 2015 |
| Griffin et al. 2019, [10.1080/01608061.2019.1632241](https://doi.org/10.1080/01608061.2019.1632241) | dropped | OBM. Read only as OpenAlex's copy of the abstract: scorecard feedback modestly helped staff in two clinics, and a lottery tied to it may have helped more. Not a test of scorecard pay |
| Bucklin & Dickinson 2001, [10.1300/j075v21n03_03](https://doi.org/10.1300/j075v21n03_03) | dropped | OBM review. Read only as OpenAlex's copy of the abstract |
| Kang, Oah & Dickinson 2005, [10.1300/j075v23n04_02](https://doi.org/10.1300/j075v23n04_02) | dropped | OBM lab study. Read only as OpenAlex's copy of the abstract |
| Johnson, Dickinson & Huitema 2008, [10.1002/piq.20003](https://doi.org/10.1002/piq.20003) | dropped | Lab study. Read only as OpenAlex's copy of the abstract, which compares feedback with none, not how often it is given |
| Abernathy 2014, "Beyond the Skinner Box", [10.1080/01608061.2014.973631](https://doi.org/10.1080/01608061.2014.973631) | dropped | OBM practitioner article. Read only as OpenAlex's copy of the abstract, and not needed: Abernathy 2015 covers the point |
| Abernathy's twelve-organization study (book chapter, about 2000) | dropped | No readable copy found, and reference lists disagree on its title and year |

## Where the scoring model comes from
The app's scoring is **adapted from the objective matrix**. It isn't "the standard OBM method", and the app shouldn't say so.

- **Origin:** productivity measurement, not OBM. Dewi 2020 describes an objective matrix and credits it to Riggs, 1983. Abernathy 2015 took his "performance matrix" from Felix and Riggs, used it in OBM consulting and tied pay to it (Snyder). That these are one method is this file's reading: both weight each measure on a common scale and add up, and both name Riggs, but neither source mentions the other's name for it.
- **How the matrix scores:** the worst recent result is 0, the current average is 3 and the target is 10, with straight lines between. Each score is multiplied by its weight and the results are added up. This rests on Dewi 2020 alone, a secondary source; Abernathy 2015 gives no scale.
- **Where this app differs:** the baseline scores 0, not 3 out of 10, a result below it scores nothing, a score can pass 100, and the payout doesn't depend on the company's profit. These are the app's own conventions. If a manager enters the team's usual result as the baseline, usual work earns nothing on that measure.

Don't use Abernathy's trademarked plan names.

**How much is OBM:** the matrix's use for pay, the checklist's "can they control it" question, practitioner advice behind R2, and one field study (Bateman 2004). The five rules rest mainly on wider industrial-organizational psychology, management and economics studies.

## What the measure checklist asks
- Can the person control this result? Practitioner advice: Abernathy 2012.
- Could someone raise the number without doing better work? Larkin 2014, Freeman 2021.
- Do part-time staff and people on leave have the same chance to score? A fairness point from the kickoff review, not a research finding. Abernathy 2012 advises an equal chance for everyone, without naming these groups.
- If it is a customer rating, could it be biased by gender or race? Hekman 2010.
- Could this measure get feedback instead of pay? Christ 2016.

## Limits the app must disclose
- The direct evidence for scorecard pay is thin and mixed. No checked study tests a plan like this one, which pays each person by a formula on their own scorecard. The closest, Griffith & Neely 2009, scored whole branches and found no overall rise in trading profit. In Ittner 2003 a scorecard weighted by judgment was abandoned.
- Use of antidepressant and anti-anxiety drugs rose after firms adopted performance pay, not shown to be causal. Dahl & Pierce 2020.
- Gaming a commission plan was costly for one software vendor. Larkin 2014.

## This tool's conventions, not science
Two to five measures; the warning under 10 weight points; the baseline scoring 0, and nothing below it; the cap of 120; straight-line scoring; the minimum score being off for new plans; near-misses at 5 score points; "high scorer" as the top quarter of the team; a question about a result more than 200 score points from the baseline, on either side and before any cap. The app labels these as its own choices.

## Don't use
- **Any claim about how often to give feedback.** No checked study supports one; Abernathy 2012 only advises it.
- **"Bigger bonuses work better."** No checked source supports it. In Kim 2022 the benefit held at different incentive strengths.
- **"Minimums and thresholds are bad" or "lead to cheating".** Freeman 2021 is a threshold bonus that paid off. Schweitzer 2004 is a lab study in which an unpaid goal led to much the same overstating as a paid one.
- **"Giving a reason stops people from leaving."** The studies behind R1 tested people explaining a decision, not a line of text beside a number.
