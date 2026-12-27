# Phase 2: Your own team

**Status:** see `PLAN.md`. **Depends on:** Phase 1 (the logic, the Compare screen, what the managers' test showed). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
A manager enters or imports their own team and compares their current plan with a scorecard in under thirty minutes, without losing work. This serves priority 4.

## Settled at the start (2026-12-26)
- **Order:** the user's goal "finish the entire plan" starts this phase before the managers' test (P1-T8). If that test misses, its fix comes first.
- **Saving is automatic.** There is no Save button. A change is saved as soon as the whole scenario is valid. Until then nothing is written, the last valid version stays saved, and the page says what is missing ("Not saved yet: the weights total 90%. They must total 100%."). Compare always shows the saved version.
- **The sample is for looking.** While it shows, the page has one button to use your own team ("Make this mine") and no edit screens. Your own team gets the links Compare, Measures, People and Plans. The sample can be looked at again at any time, and that never touches saved work.
- **"Make this mine" copies the sample,** its people included, as a filled-in example to replace. It no longer calls itself invented. An empty start would need rules for a scenario without measures, and the copy shows what goes where.
- **IDs** come from `crypto.randomUUID()` in the screens, never from a name, so renaming breaks nothing.
- **One owner per shared file, so tasks can build at once.** T1 finishes `src/logic/validate.ts` and its words for the whole phase. T3 designs the fields every screen uses. Each screen has its own component, copy and CSS file. Only one task at a time changes `src/types.ts`, and a change to the saved format needs a migration.
- **Fits:** two to thirty people and one to five measures at a laptop's width, without the page scrolling sideways. On a phone the edit screens must be readable and must not break, no more.

## In scope
Saving one working scenario, file export and import, and the Measures, People and data, and Plans screens. The Compare screen for any team, not only the sample.

## Out of scope
The Scores screen, printing beyond keeping Compare's page working, several saved scenarios, several periods, and team-level measures.

---

## Tasks

**Order:** T1 first. Then T2, T3 and T7 at once. Then T4 and T6 at once. T5 starts with its parser at any time, and its screen follows T4. T8 last. Check budget: 25 of 45 minutes.

### P2-T1: Saving one scenario safely [built 2026-12-26, manual check pending]
**Depends on:** P1-T1. **Model:** Opus.

Land it in two pushes, the store first.

**The store** (`src/store/`, no screen code):
- One localStorage key with the project's prefix, because all the account's Pages sites share one store. The value is the scenario as JSON.
- Reading goes: JSON, migration by `schemaVersion`, Valibot for the shape, then `validate()`. The same function reads an imported file (T2). A version newer than the app knows is refused, not guessed at.
- Data that can't be read is first copied unchanged to a second prefixed key with the time in it, and only then may anything be written. The page says so, and offers it as a download.
- A save that fails (full, blocked, or no storage at all) shows an error that stays until a save works, and the app goes on in memory.
- Two tabs: a tab never overwrites a version it hasn't seen. When another tab has saved, a tab with nothing unsaved shows the new version, and one with unsaved changes asks which to keep.

**Validation, for the whole phase:** `validate()` also refuses a compared plan that doesn't exist, the same plan twice, two results for one person and measure, results for unknown people or measures, repeated ids, a negative minimum, and names that are empty or repeat (ignoring letter case and outer spaces) among measures, among people and among plans. A measure can't take a fixed CSV column's name (`name`, `role`, `bonus_opportunity`, `actual_payout`). A negative cap gives one message, not two. Every problem says which field it belongs to, so a screen can show it there.

**The shell:** the header band holds the app's name and the links between screens, by hash as today, with the current one marked for everyone. "Make this mine" asks before it replaces a saved team. With an own team, one line under the header gives the team's name (editable), whether it is saved, "Look at the sample", and an empty place for T2's file buttons. The sample's first screen keeps its height: the header band doesn't grow. Leaving the page with something unsaved asks first. Mount an empty screen, copy file and CSS file for Measures, People and Plans, and empty components for T2's file buttons and T5's import, so nobody else edits `src/main.tsx`. Each screen gets the scenario and one function that takes the changed scenario. Compare stays mounted behind the others.

**Acceptance.** Automated: every refusal above has a unit test; through the simulated input, a saved team survives a reload; full and blocked storage each show the error and lose nothing on screen; unreadable data and a newer version are kept byte for byte; two tabs never lose a save silently; viewing the sample leaves the stored text unchanged; "Make this mine" asks when a team is saved. Manual (the user): taste, are "Make this mine" and the saved line clear, 3 minutes.

**Built, how a screen uses it:** `src/screens/props.ts` is the contract. A screen gets `scenario`, `problems`, `onChange(next)` and the ref for its heading.
- **To change the team,** pass `onChange` the whole scenario with the change in it. It saves itself as soon as it is valid. For text that isn't a number yet, put `NaN` in the scenario and keep the text in the field: then nothing is saved and the line under the header says why.
- **To show an error in place,** find it in `problems`: each names its `field` and the `measure`, `performer` or `plan` it belongs to (compare ids), and `problemText` words it. Everyone who shares a name has a problem, because any of them can be the one just typed.
- **To remove something,** take what refers to it out in the same change. A result left behind for a removed person or measure is a problem.
- **T2:** `FileButtons` gets the team's last valid version, whether the sample shows, and `onOpen`. `readScenario(text)` gives a scenario or the reason it can't be used, `download(name, text)` hands out a file, `PREFIX` starts every storage key, and `Question` asks before a replacement.
- **T3:** the fields are yours to restyle. The team's name uses `input[type="text"]` in `src/styles.css`, and `Question` is in `src/components/`.
- **T5:** `ImportCsv` gets what a screen gets. `csvColumns` and `nameKey` in `src/logic/validate.ts` are the fixed columns and what makes two names the same.
- **T7:** `Compare` gets the last valid version, and `own` with `problems` and `onChange`. `own` is missing on the sample. While `problems` isn't empty, the other screens hold changes that Compare's version lacks, so Apply has to wait. When the team's own weights change, only `Weights` starts again (its `key`), so an Apply button outside it keeps the focus, and opened people stay open.

**Built, decisions:** opening the page writes nothing: data that can't be read stays where it is until the first valid save, and is copied aside right before that. The copy is offered on every visit until it is deleted, which asks first, because a copy that nobody can reach is as good as lost. An empty team name is refused too, because it is a heading and T2 names files after it. A blank period isn't, because Compare says "this period" then. Spaces that don't show don't make two names different, as in the CSV reader. A figure for the number of periods must be a whole number of 1 or more, or blank. When something else empties the storage, the team stays on the page as not saved. The sample has an address of its own, `#sample`, so Back and a reload keep to it, and the screens' addresses show the sample while there is no team. The copy of the sample is called "My team" and forgets where its baselines came from, and its name gets the focus as the first thing to change. While another tab's version waits for an answer, the two buttons are in the line, not in a window, so nothing typed is interrupted. Known limits: two tabs saving at the very same moment could still overwrite each other, and Compare's words still fit only teams like the sample (T7).

### P2-T2: Export, import and the backup prompt [done 2026-12-26]
**Depends on:** P2-T1. **Model:** Opus.

"Download a copy" writes the saved scenario as a JSON file named after the team and the date. "Open a file" reads one through T1's reading function, shows what is in it (team, people, measures, plans), and asks before it replaces a saved team. A file that can't be used changes nothing and says why, naming what is wrong in words a manager understands. Both also work when the browser's storage doesn't. Viewing the sample, "Open a file" is available too.

The backup prompt: the line under the header says that the team is only in this browser, and when a copy was last downloaded or that it changed since. It says that Safari deletes it after seven days of use without a visit (source in `docs/decisions/kickoff.md`). It is a line, never a pop-up, and it doesn't come back at every change. The last download is kept under its own prefixed key, not in the scenario.

**Acceptance.** Automated: a scenario exported and opened again is identical, in three engines; the file keeps the names while they are hidden; broken JSON, another program's JSON, a newer version and a scenario `validate()` refuses each change nothing and give a message; replacing asks first; exporting makes no network request. Manual (the user): none.

**Built:** `src/components/FileButtons.tsx` with its words in `src/copy/fileButtons.ts`, the record of the last copy in `src/store/saved.ts`, and `e2e/files.spec.ts`.
- **The file** is the scenario as it is saved, named "North desk 2026-12-26 15.04.32.json". The time is in the name because a second download under the same name showed no new file in the Safari trial (P0-T3). While a change can't be saved yet, the copy has the last version that could.
- **Opening always shows what is in the file first,** as counts and the time of its last change, also when nothing is replaced. With a team, the question gives both times, because an older copy of the same team is the likeliest thing to replace newer work with. While something isn't saved yet, it says that no copy has that. It counts people instead of naming them, so nothing hidden shows. A file that can't be used says why in the same kind of window, because the header has no room for it. That reason can name a person, as the line under the header does.
- **An opened team starts at its own weights and at the top of Compare.** Otherwise moves made for the last team stayed when both had the same measures and weights.
- **The reminder is a line that is always there,** beside the file buttons, so there is nothing to dismiss. A file that was opened counts as a copy too. It compares versions by `updatedAt`, so a change that is undone still counts as a change. When the browser doesn't have this version of the team, it says "only on this page" and leaves Safari out.
- **`FileButtons` gets `saved` and `store`,** not the team alone, for that last case. `store.replace` forgets the last copy, because it puts another team in place.
- **Known limits:** a page isn't told whether a download was kept, so a canceled one counts. After choosing "This tab's" while that version still has a problem, the reminder can name the other tab's last copy, but it never claims a copy that isn't there. On a phone the sample's header takes two lines, 30 pixels more.

### P2-T3: The Measures screen and checklist [built 2026-12-26, manual check pending]
**Depends on:** P2-T1. **Model:** Opus.

**First, the fields.** Design text fields, number and money cells, errors beside a field, adding and removing a row, and the question asked before something is deleted, with the `impeccable` skill and by `DESIGN.md`'s rules (white means yours, no red). Put them in `src/components/` and describe them in `DESIGN.md`, because T4 and T6 build on them. A number field keeps what was typed until it is a number, shows its error beside it, and is never silently rounded. Push this part as soon as it is approved.

**Then the screen:** one row per measure with name, unit, baseline, goal, weight, cap and "counts volume". It states the direction in words ("Higher is better"), and the running total of weights with what is missing or over. For each measure it shows where the baseline came from and over how many periods, beside the team's lowest, middle and highest result and how many people are below the baseline. Adding a measure gives it 0%. Removing one says how many results go with it, and is refused, naming the plan, while a threshold plan uses it. Notes that don't block: fewer than two or more than five measures, and a weight above 0% and under 10%. They are labeled as this tool's conventions. The checklist asks the five questions in `docs/evidence.md`, "What the measure checklist asks", with their sources, and claims no more than that file allows. It is for reading, and stores nothing. Update the Sources page: its sentence that three rules aren't in the tool yet, and the checklist's sources.

**Acceptance.** Automated: the sample's three measures can be typed in from nothing but one renamed row; weights totaling 90% aren't saved and the total is named; a goal equal to the baseline is marked at that measure; a lower-is-better measure says so and scores right on Compare; everything works by keyboard; the accessibility engine passes at desktop and phone width, with errors showing. Manual (the user): taste, is it clear what to fill in and do the fields look right, 6 minutes.

**The fields, landed on their own 2026-12-26:** how T4 and T6 use them. The look is in `DESIGN.md` ("Field" to "Rows of fields").
- **`TextField` and `NumberField`** (`src/components/Field.tsx`) take `label`, `value`, `onChange` and `error`. `NumberField` has a `kind`: `number` (a % sign may be typed), `weight` (tenths) or `money` (cents). With `optional`, a blank is null. Otherwise it is NaN, like anything that isn't a number yet.
- **In a grid,** `cell` hides the label, so give it a whole one, such as "Tom Walsh, Tickets closed". `onKeyDown` and the ref `field` are there for Enter. `typeInCell` finds a cell by that label, on the page or in one row.
- **`fieldError(problems, 'goal', { measure })`** (`src/copy/fields.ts`) gives the short words for one field, with `{ performer }`, `{ plan }`, both, or `{ place }` for the compared plans. `problemText` stays for the line under the header, which has to say where.
- **After a row is removed,** move the focus: its button is gone. The store draws the page before `onChange` returns, so the new page is there on the next line.
- **Reading a number** is in `src/logic/typed.ts`, shared with the CSV reader.

**Built, decisions:**
- **Fields.** An error waits until the field is left, because half a number isn't an error, and goes as soon as it is put right. A new row shows at once what it needs. The words at a field are short ones of their own, because the full sentence, which has to say where, is under the header. A % sign may be typed after any plain number or weight, with or without % as the unit, and money takes none. Nothing has a Save button: each key saves the team if it is valid.
- **Removing** always asks. While a threshold plan pays on the measure, the same window says so, names the plan and leads to Plans, so the button never does nothing.
- **The question window** (`Question`, for every screen) answers in the click or the Escape itself, not from the browser's `close` event. That event comes a moment after the focus is back on the button, and an Enter in between was lost. A caller has to take the question away in `onAnswer` at once, without waiting for anything.
- **What the team reached** counts only the results that are numbers. The middle of an even count is halfway between two results, and exact. While the baseline or the goal is missing, or they are equal, neither the direction nor the count below the baseline is given. For a lower-is-better measure it says "above the baseline".
- **The checklist** has the evidence file's five questions word for word, with the sources named there, and a unit test holds it to that file. The part-time question says that it is a point of fairness, not a finding. It is on the Sources page too, from the same text.
- **The Sources page** no longer says that three rules are still to come: all three are in the tool now, the one about new plans through T6.
- **The scoring** is called the tool's own choice above the rows, with a link to the sources, and the baseline is explained as P0-T8 asked: a result at it earns nothing on that measure.
- **Known limits:** more than about five measures make a long page on a phone, which the phase allows, and measures can't be reordered, because nobody asked for it.

### P2-T4: The People and data screen [built 2026-12-26, manual check pending]
**Depends on:** P2-T3. **Model:** Opus.

One grid: name, role, bonus opportunity, a column per measure with its unit, and a column per plan of actual payouts, if there is one. A blank result is allowed and marks the person Incomplete. A blank actual payout says that the person is left out of comparisons with that plan. The period's name is editable above the grid. Add a person, remove one (asks, and says what goes with them), and remove everyone (asks). Tab and Enter move through the grid as in a spreadsheet: Enter goes down a column. A result below its baseline is marked in words, since it scores 0. Nobody has to scroll to see whose row they are in.

**Acceptance.** Automated: a person typed in from nothing shows the right payout on Compare; clearing a result marks them Incomplete, leaves them out of both totals and brings them back when it is filled in; a repeated name and "abc" in a number cell are marked in place and not saved; thirty people and five measures stay quick to type in, with a loose limit; keyboard and accessibility as in T3. Manual (the user): taste, does typing in five people feel like a spreadsheet, 5 minutes.

**Built:** the look is in `DESIGN.md` ("Grid").
- **A plain table of fields,** not an ARIA grid, so Tab works as everywhere else on the page. Arrow keys stay in the text and don't move between cells, and a click puts the cursor into the text, where Tab and Enter select it. The manual check asks about the click.
- **Enter in the last row** goes to "Add a person", so Enter twice starts the next person.
- **What a figure leads to** (Incomplete, a result that scores 0, a blank actual payout) is a sentence under the row and is linked to its field for a screen reader. It waits until the field is left, or a line would come and go between two digits. "Below" or "above" the baseline follows the measure's direction.
- **Room:** up to seven columns of figures (bonus, measures and actual payouts together) fit at 1024px, and then the headings stay in view. With more, or on a phone, the figures scroll sideways and the names stay. A long name is cut with "…" there.
- **A new person** starts with no amount, not $0, so that nobody is compared on a bonus that was never typed. The team is "not saved yet" until name and amount are there.
- **Removing** takes the person's results and actual payouts out in the same change, and the question counts them. Removing everyone keeps the measures and the plans. The focus then goes to Remove in the next row, not to the Add button as on Measures, because that is far down in a team of thirty.
- **T5:** `ImportCsv` stands above the period and stays mounted. `withOnly`, `withResult`, `withPayout` and `countOf` in `src/logic/people.ts` change a team or count what goes. Pasting several cells into the grid is yours.
- **The fields:** in a `cell`, a field now has its label as `aria-label` (the accessibility engine doesn't find a hidden `<label>`), and `describedBy` links other words to it. `onKeyDown` is gone from the fields: the table handles Enter for all of them.
- **T8:** a click that leaves a field can miss its button, because the field's error comes or goes and moves the button. Here the buttons keep the focus where it is until the click has worked (`stay` in `src/screens/People.tsx`). Measures, Plans and the footer's links don't do that yet.

### P2-T5: CSV import with a preview [built 2026-12-26, manual check pending]
**Depends on:** P2-T4. **Model:** Opus.

**First the parser,** `src/store/csv.ts`, which needs nothing from T4 and lands on its own: text and measures in, the new people and results or a list of problems out. Papa Parse splits the cells. The rules are the specification's "CSV import" as changed by `docs/decisions/kickoff.md`, with rows numbered as in the spreadsheet. `e2e/fixtures.ts` has a good file and one bad file per rule. All problems are listed at once, not only the first. It reads "$500.00", "1,250", "62%" and line breaks inside a cell. In a file with semicolons a comma is the decimal mark. Anything with two possible meanings is refused with a message, never guessed. Bytes are read as UTF-8, and as Windows-1252 when they aren't valid UTF-8, because plain "CSV" from Excel is.

**Then the screen,** in the empty component T1 left on the People screen: pick a file, or paste cells copied from a spreadsheet (the parser reads tabs anyway). A preview shows the people as they will be read, who is Incomplete, and how many people will be replaced. Nothing changes until it is confirmed, and nothing can be confirmed while a row has a problem. An `actual_payout` column fills the plan of actual payouts, or adds one. A template with the right columns can be downloaded.

**Acceptance.** Automated: every fixture; every bad file changes nothing and names the row and column; files saved by the real Excel on this PC (driven from PowerShell, in "CSV UTF-8" and plain "CSV", with accents, a line break in a cell and formatted money and percentages) are kept as fixtures and import right; so do Google Sheets' format and pasted cells; the sample's team comes out with the kickoff table's payouts. Manual (the user): taste, is the preview clear enough to trust, 4 minutes.

**The parser, landed on its own 2026-12-26:** `readCsv(text, measures, newId)` and `decodeCsv(bytes)` in `src/store/csv.ts`, the messages in `src/copy/csv.ts`. `newId` is how the screen gives out ids.
- **Files from the real Excel** (16.0, US English) are in `e2e/excel/`, with the script that made them. Git keeps them byte for byte. The one with tabs is Excel's "Unicode Text" and stands in for pasted cells, so that the clipboard wasn't touched. Google Sheets' format and files with semicolons are written by hand in the tests, not saved by those programs.
- **The decimal mark** follows the separator: a comma file has periods, a semicolon file commas. Pasted cells have tabs either way, so there another number has to show it (4.5 or 4,5). With none, "1,250" is refused. If a file's other numbers all show the opposite of its separator, its doubtful ones are refused too.
- **Refused though a person might guess it:** "1.250" as money (three decimals, or a thousand), "62%" for a measure whose unit has no %, and a small number without a % sign for a measure in %, because a spreadsheet holds 62% as 0.62. Small means 1 or less, or a tenth of the lower of baseline and goal, so that 1.05 for a quota of 80% to 120% is caught. Written as "0.62%" it is read.
- **A number split by its own comma** (1,250 without quotes) is noticed because the row is longer than the header. Excel 16.0 gives every row as many cells as the header (tried with a formatted and a filled cell far down), so its files pass. A row that also lacks its last cell can't be noticed: the preview has to show it.
- **Excel's accounting format** writes a zero as "$-", so that is 0. A lone "-" is refused, because people also type it for "nothing". Numbers such as 1.23457E+14 are refused, because digits are already lost.
- **Only dollars.** "€500" is refused, not read as $500.

**Built, the screen:** `src/components/ImportCsv.tsx` with its words in `src/copy/importCsv.ts`, and `e2e/import.spec.ts`. The look is in `DESIGN.md` ("Import window").
- **The preview is the team as it would be:** `withCsv` in `src/store/csv.ts` makes it, and confirming saves that same team. So the preview's sentences are the grid's own, such as "Incomplete" and "58 is below the baseline of 60".
- **One window for a file and for pasted cells.** With pasted cells the text stays in a field above the preview, so a slip can be put right there. Several cells pasted into the grid open that window with them, because a field would take them as one text. They don't fill the grid from that cell on: only column names say what a number is, and nothing is guessed.
- **Everyone is replaced,** also people with the same name, as the kickoff decided. The question counts who goes, with their results and actual payouts.
- **Actual payouts** go into the plan of actual payouts that is compared, or else the first one. If there is none, a plan called "Current bonus" is added. It isn't compared until somebody chooses it, and the line after the import links to Plans for that. Any other such plan is left without amounts, and the window names it. A column with nothing in it counts as no column, because the template has one.
- **The template** has only the column names. An example person in it could end up in a team. Excel 16.0 opened it as UTF-8 and still saved it so with two people typed in, one named Őrs, and it was read right.
- **Names:** the later of two rows with the same name is refused and names the earlier one. An empty name is refused too, which also catches most rows with totals. A total row with a name is read as a person, and the preview shows it.
- **A measure whose name is missing or used twice** has to be put right first, because the columns are found by those names. While a baseline or a goal is still blank, a number of 1 or less for a measure in % is refused, as in the parser's rule above.
- **Added after trying it in the built app (2026-12-26):**
  - "Bonus opportunity" and "Actual payout" are read too, with spaces, hyphens or underscores and in any case. A heading that is a measure's own name stays that measure, because the template needs both columns. If `bonus_opportunity` is then missing, the message says which heading was read as the measure.
  - When more than three rows have the same problem in one column, two are told in full and one line counts the others, with their row numbers up to 30. The number at the top still counts every cell.
  - A result far past the goal gets a question in the grid and the preview: "Customer rating: 72 is far past the goal of 4.6. Is it the right number, in the right column?" It stops nothing. The limit is a score of 200 before the cap. The highest real result in the sample and the audit's team scored 137.5. The sample's own ticket counts, put under Solved first time, score 125 to 350: this limit catches six of the ten, and one of 1,000 would catch none. Where the baseline and the goal are close together, a real result can get the question too, such as 100 with a baseline of 95 and a goal of 97.
  - A sentence that ends with a name such as "Dana Lee Jr." gets no second period (`sentence` in `src/copy/compare.ts`).
- **Added after a first-visit walkthrough (2026-12-27):**
  - A result more than 200 score points on the wrong side of the baseline gets the same question as one far past the goal: "Handling time: 5875 is far above the baseline of 7, so it scores 0. Is it the right number, in the right column?" Somebody had written 5,875 for 5.875 minutes. Both questions show the figure without a thousands separator, or they would repeat what was typed. The sample's lowest result is 17 points below its baseline. A real low result gets the question sooner than a real high one: 0 tickets do with a baseline of 90 and a goal of 120, and a rating of 2.7 with 4 and 4.6.
  - A time such as 5:48 is still refused, and the message says to write it as one number, "such as 5.8 for 5:48". It isn't converted, because only the measure's unit says whether that is 5.8 minutes or 348 seconds.
  - Columns that no measure is named after are told in one line, with what to do. The number at the top still counts each.
  - A team that compares a plan of actual payouts is told that without amounts in an `actual_payout` column everyone is left out of both plans until they are typed. The paste window says it before anything is copied, and then only if the cells that were read have none, as the question for a file does. An empty column gets the sentence too. It stops nothing.
  - "Open a file" leads to "Import a CSV file" when the file's name ends in .csv, .tsv, .xls or .xlsx.
- **On a laptop the period is beside the import,** no longer under it, so the grid starts higher.
- **Known limits:** with several plans of actual payouts nobody can choose which one is filled. More than 100 KB, around two thousand people, is refused. The tests use neither the clipboard nor a real paste: they fill the field, and send the grid a made-up paste event.

### P2-T6: The Plans screen [built 2026-12-26, manual check pending]
**Depends on:** P2-T3. **Model:** Opus.

A plan's rule, by its type: a bonus on one measure (measure, threshold, payout), a scorecard (cap, and a minimum that is off for new plans), or what was actually paid (its amounts are typed on the People screen, and it links there). Under each plan stands the sentence Compare uses for it, so the manager reads what they made. Add, rename and remove plans. Two menus pick which plan is compared with which, in place of which, and choosing the other menu's plan swaps them. A compared plan can't be removed until another is picked, and removing one with actual payouts says how many amounts go with it.

**Acceptance.** Automated: the sample's two plans can be built from nothing and give the kickoff's figures; all three types can be compared in both orders without an error on Compare; without the minimum the sample's Plan B costs $3,145.00; a minimum above the cap is marked in place and not saved; keyboard and accessibility as in T3. Manual (the user): taste, can you describe your own team's bonus here, 4 minutes.

**Built:** the two menus stand first and read as one sentence, "Compare this plan" and "with this one in its place", in the order of Compare's columns, each with its plan's square. Each plan is a row of fields under its kind, with `planRule`'s sentence below. A plan's kind is chosen when it is added, with a button per kind, and doesn't change afterwards, so no typed rule or amounts can go missing in a switch. To pay in another way, add a plan and choose it in the menu. A blank minimum is no minimum, so there is no switch for it. A new scorecard starts with a cap of 120%, like the sample's. With only two plans, the refusal to remove one leads to the Add buttons, because the menus have nothing else to offer yet. Plans that share a name for the moment, such as two new ones, get their place in the list with it, in the menus and for a screen reader. A choice in a menu counts from the pair as it was before the first choice there, until somebody comes to the menu again or uses the other one. Arrow keys choose every plan on the way, and passing over the other menu's plan would otherwise leave the two swapped. So someone who swaps the two and then, without leaving the menu, chooses a third plan gets the other menu's first plan back. A plan shows no sentence while a figure it would state is wrong, such as a payout of $499.999, which it would round (`isUnclear`). The explained terms now work on every screen: `<Explanations />` moved from Compare, which hid them with itself, to the footer in `src/main.tsx`, and must stay mounted only there. `SelectField` in `src/components/Field.tsx` is a menu in the look of the fields. The logic is in `src/logic/plans.ts`. After a first-visit walkthrough (2026-12-27), a plan that is in neither menu says so and names the two menus, because amounts typed for one seemed to change nothing on Compare.

### P2-T7: Compare for any team, and Apply [built 2026-12-26, manual check pending]
**Depends on:** P2-T1. **Model:** Opus.

Compare was built around the sample. Make every part of it hold for any valid scenario, and remove the `shortcut:` comments that say so (grep for "P2", "Phase 2" and "once a team can be entered"; at the end none is left, except those owned by T3's sources sentence).
- **Who is left out,** and why, near the result: a missing result, or a blank actual payout. If nobody can be compared, say what is missing and link to it, in place of an empty chart.
- **Words** for every pair of plan types, a threshold where lower is better, no minimum, different bonuses per person, one or no measure in a scorecard, and the largest loss in each case. "All invented" only on the sample. "Last quarter" only on the sample too: an own team's period is named as typed.
- **Room:** round steps on the chart's scale for any amount, long names in the chart and above the sliders, one to five sliders in view, two to thirty people. Nothing above a slider moves while it does. On paper a longer reason doesn't print over anything, and a team of ten still fits one page. A larger team may take more.
- **Several people level** for the biggest change are counted, as for the largest loss.
- **Apply:** with an own team, a moved slider can be kept. Apply saves the weights as the team's own. Leaving the page or the screen without it changes nothing, and the page says that the weights aren't applied. The sample has no Apply.

**Acceptance.** Automated: scenarios from `buildScenario` cover each case above, in three engines, with payouts redone by hand from the screen as in P1-T4; property-style unit tests compare and word a few hundred random valid scenarios without an error; the sample's screen and printout look as before; acceptance test 12 (a slider moved and the page left) leaves the stored text unchanged. Manual (the user): taste, are the sentences right for a team that isn't the sample, 3 minutes.

**Built:**
- **Left out:** one paragraph under the costs, grouped by what is missing, with a link to People. When nobody can be compared it replaces everything but the notice. A line of its own per reason read better but pushed the chart down.
- **Words:** "N measures" counts the measures with a saved weight above 0, so the sentence doesn't change with the sliders. A minimum of 0 is worded as none, because no total is below it. Figures have thousands separators and negatives stand in brackets inside sums. `planRule` gives no words while something it needs is blank, which T6 can use for a half-typed plan. When the people level for the largest loss got there in different ways, the reason says "Not all for the same reason".
- **A high total that loses** needs someone below it, unlike in P1-T2: in a team where everyone has the same total, nobody is marked.
- **The chart's scale** is at most three round steps (1, 2, 2.5 or 5 and zeros) up to what the plans can pay with every measure at its cap, not only up to the plan's own cap, so a scorecard nobody can take to its cap doesn't leave the chart half empty.
- **Nothing moves:** every line above the sliders keeps its height when empty, and a long name is cut short, never an amount. With text so large that the amounts alone don't fit, the lines wrap and keep room for two.
- **The sliders' panel** stops once its last line is in the window, however many sliders there are. Its height is measured in the page, which replaces the limit of 25 lines and its two shortcuts. It isn't measured again until a slider is let go, because a line under the sliders can wrap in a move, and in a low window that would shift the slider under the pointer. One limit stays: at the very end of the page, in a window lower than the panel (about 520 pixels with five measures), the panel ends with the table, and shifts when somebody in it gets a line more or less. The slider still follows the pointer.
- **The cost table's width** is worked out from the highest cap of any measure, like the chart's scale. With the weights in use it could change in a move when the measures' caps differ.
- **Apply** passes the team as it is stored with only the weights changed, so hidden names are never saved. It has no button while the team has a change that can't be saved, because applying would drop that change. The sliders keep an unapplied move on the way to another screen and back, as T1 built it, and the page still says it isn't applied. The sample in between starts them again.
- **One measure** has no slider, Reset or Apply: it always has all the weight.
- **Paper:** an own team prints at 88%, so ten people with eight marks fit one page. The sample looks as before on screen and on paper: the same sizes and places, with some text moved by less than a pixel. Thirty people take three pages, and the first is then mostly empty, because the chart isn't cut.
- **The hand calculation** of P1-T4 is now `e2e/byHand.ts`, for any team and pair of plans.

### P2-T8: Design round [done 2026-12-26]
**Depends on:** P2-T2, P2-T5, P2-T6, P2-T7. **Model:** Opus.

First prove the phase's goal by driving the app alone, as a manager would: from the sample to an own team of twelve, with other measures than the sample's, one of them lower-is-better, a CSV with a mistake in it, the current plan as actual payouts, a scorecard, a slider applied, a copy downloaded, and everything opened again in a clean browser. Write down every place where it isn't clear what to do next. Then one Impeccable audit of the whole app at desktop and phone width. Make at most three fixes, those that most help a first-time manager; the rest goes to `docs/backlog.md`.

**Acceptance.** Automated: that whole path as one e2e test in three engines; the full suite and accessibility checks pass. Manual (the user): none.

**Built:** the path works from start to end, and is now `e2e/path.spec.ts`.
- **Where it wasn't clear what comes next:** after "Make this mine", nothing said that the people, measures and Plan A were still the sample's, or where to start. After an import, Compare said "10 people gain" against the sample's Plan A, $500 at 110, now read on the team's own first measure. Measures and People ended without a way on. The period read "If 2026-Q3 repeated". A result in the wrong column, a long team name and the text above Measures are in `docs/backlog.md`.
- **Fix 1, "Still the sample's":** a line above every result names what is left of the sample and links to it, until it is replaced. It is worked out from the team, so nothing new is saved. One measure typed over is enough for the measures, because a team can keep one on purpose. Every person counts who has the sample's name, or another name over the sample's results. Of the plans only the bonus on one measure counts, because it stands for how the team is paid now, and a scorecard's 120% and 50 can be kept. "Make this mine" still doesn't call the copy invented.
- **Fix 2, "Next: People" and "Next: Plans":** the first link under Measures and People. Under Plans it is the comparison, which was there.
- **Fix 3, the period in words:** Compare and Scores say "the third quarter of 2026", as the Summary did. The first heading of the cost table takes one line more on a laptop, and four lines on a phone.
- **Two bugs:** a click on a button, a link or a checkbox keeps the text field in use until it has worked, in one place for every screen (`stayInField` in `src/main.tsx`), which replaces what People had for itself. The words beside "Apply these weights" go under it where large text leaves no room.
- **Added on the Main Agent's request, from P3-T3's sweep:** "Nothing you enter leaves this device.", once on every screen: in the header before there is a team, beside the buttons that start one, and otherwise in the footer, so an own team gets no row above Compare.
- **Audit:** at 1366, 1024, 375 and 320 pixels, at normal and double text size, nothing else scrolls sideways.

---

## Open questions
- None yet.
