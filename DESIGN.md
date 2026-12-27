---
name: Scorecard Builder
description: A printed public form in one ink. White is where you can act.
colors:
  sheet: "#d9e8f3"
  field: "#ffffff"
  ink: "#10243f"
  ink-quiet: "#3b506c"
  row-line: "#9db4c8"
  focus: "#0b57b8"
typography:
  title:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  heading:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.2
  body:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  small:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  figure:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    letterSpacing: "-0.035em"
    fontFeature: "tnum"
  chart:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  fine:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
  paper-heading:
    fontFamily: "Public Sans Variable, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.2
rounded:
  none: "0"
spacing:
  hint: "4px"
  row: "5px"
  panel: "16px"
  section: "28px"
  column: "40px"
components:
  header:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.field}"
    padding: "10px 16px"
  panel:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "16px"
  select:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    padding: "0 8px"
  button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    padding: "0 8px"
  field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    height: "36px"
    padding: "0 8px"
  slider-track:
    backgroundColor: "{colors.field}"
    height: "14px"
  slider-thumb:
    backgroundColor: "{colors.field}"
    width: "14px"
    height: "28px"
---

# Design System: Scorecard Builder

**Status (2026-12-26):** **Form** is the app's only theme. It was the recommended one of four candidates (P0-T7). The other three and their menu are in git at d5456ba.

The app's values are in `src/themes/form.css`, and `src/styles.css` uses them. If this file and the CSS differ, the CSS is right: correct this file.

## Overview

**Creative North Star: "The public form"**

A form that everyone fills in, printed in one ink on a tinted sheet, with the boxes you may write in left white. It suits a manager weighing a change to people's pay: calm, exact and official without being stern. Nothing on the page praises or warns.

It is for a laptop in an office by day, so it is light only.

**Key Characteristics:**
- One dark blue ink on a pale blue sheet, with no second color for data.
- White marks what can be changed.
- Plan A is an empty box and Plan B a filled one, everywhere.
- Square corners, plain rules and no shadows.

## Colors

### Primary
- **Form Ink** (#10243f): all text, table rules, both plans' bars, slider tracks, and the header's background.
- **Focus Blue** (#0b57b8): the keyboard focus outline only.

### Neutral
- **Pale Blue Sheet** (#d9e8f3): the page.
- **Field White** (#ffffff): panels and controls that take input, text on the header, and the chart's grid lines.
- **Quiet Ink** (#3b506c): hints under a heading. Never figures.
- **Row Line** (#9db4c8): the thin line between table rows.

### Named Rules
**The White Means Yours Rule.** A white area holds something the user can change. Results, explanations and the notice sit on the sheet. (The chart's grid lines are the one other use of white.)

**The Empty and Filled Rule.** Plan A is outlined and Plan B is solid, in the chart, its key, the table's headings and the squares beside differences. The first plan of any pair is outlined.

**The No Verdict Rule.** A gain or a loss has no color of its own. Never green, red, a warning color, a tick, a cross or an up or down arrow.

**The Plain Color Rule.** Write colors as hex. The accessibility engine can't read `oklch()` or `color-mix()`.

## Typography

**One family:** Public Sans (SIL Open Font License), self-hosted, falling back to the system's own.

### Hierarchy
- **Title** (700, 1.75rem): the screen's answer. On Compare that is how many people gain and how many lose, both at the same size.
- **Heading** (700, 1.125rem): the scenario's name, each section, the table's caption and the app's name.
- **Body** (400, 1rem): labels and running text, at most about 75 characters a line. That is `58ch`, because a `ch` is as wide as a zero.
- **Small** (400, 0.875rem): tables, hints and the notice.
- **Chart** (400, 13px): the chart's text, at any width. It grows with the reader's text size, together with the bars, up to 4.5% of the chart's width: on the narrowest phone 13px is that much, and everything fits. Also tables and the header's links on a phone.
- **Fine** (400, 12px): the same tables and links under 375px, and running text and tables on paper. Nothing is smaller.
- **Paper heading** (700, 15px): headings on paper, where a screen that is edited prints as it is. The Summary has sizes of its own.
- **Figure**: any column of money, scores or weights has digits of equal width (`tabular-nums`), set slightly closer because this font spaces them widely.

### Named Rules
**The Two Weights Rule.** 400 and 700 only. Bold marks headings, totals, a weight's current value and what keeps the team from being saved. It never marks a person.

## Layout

- **Laptop (900px and wider):** at most 1040px of content. A 280px left column holds the result, and right under it the sliders, which stay in view while the right column scrolls. How tall the costs and the notice are beside the result makes no difference to them. With the sample they start just above the bars. Where they are taller than the window, they stop once the last line under them is in it, and that place isn't worked out again while a slider moves. On the right are the costs, the notice, the chart and the payout table. All ten people of the sample, the sliders and the total cost fit in a 1366 by 650 window, with 2px to spare: a new line in the left column has to replace another.
- **Narrower:** one column: result, chart, sliders, volume warning, costs, notice, table. The sliders sit right below the bars they change, and "Hide names" is on the line of the chart's heading, as on a laptop. The page's code is in the same order in both layouts (`src/screens/wide.ts`), so the keyboard and a screen reader follow what is seen.
- **Someone opened stays put when the list sorts again,** once a slider is let go, and the page scrolls instead. With several open, the first of them in the window does. The sliders come first: the page scrolls only as far as they keep their place, so not at the top of the page, and never in one column.
- **Nothing above a slider changes height while it moves.** Text that can come and go with the weights, such as the volume warning, goes below the sliders. What has to be above them keeps its height when it is empty: the largest gain, the largest loss and the biggest change have one line each, and the reason has two with an own team. Where such a line is too long, the name in it is cut short with an ellipsis, never the amount.
- **Phone:** tables drop to 13px, and to 12px under 375px, where the payouts lose the squares after the differences, so that the amounts stand apart. The arrows beside the names hang in the page's margin. With wide text spacing, large text or the longest scores, the payout table scrolls sideways by itself, and its sentences stay in the window. The page doesn't.
- **Spacing:** 28px above a section, 4px between a heading and its hint, 5px above and below a table row.
- **Paper:** there is one printout, the Summary. It prints from every screen that shows and doesn't edit. The other screens print as they are, without their buttons, and a measure or a plan is never cut by the end of a page. Sheet color, header band and panels disappear, because browsers leave backgrounds out. Nothing may depend on one, so a checkbox's tick is cut out of a border. Squares are SVG, whose fills do print: Plan A's has none on paper. What is of no use there is left out (`.screen-only`). Margins are 12mm. A table that can take more than one page can't be inside a CSS grid, or Firefox cuts its rows and leaves the headings off the later pages.

## Elevation & Depth

Flat, with no shadows: a panel is separated by its white fill and 1.5px ink border. Two things lie over the page, a term's explanation and what isn't saved while its line is out of sight, and an ink edge sets each apart.

## Shapes

Square corners everywhere. Borders are ink, 1.5px or 2px. Lines inside data are 1px.

## Components

### Result
On the sheet, first on the page: the team (with an own team only for a screen reader, because its name is in the field right above), a sentence saying what kind of plan replaces which, then the count who gain and the count who lose as titles, each with its largest change under it at the small size. Several who are level are counted, never one of them named. Under the largest loss, one line says why. How many get the same stands small beside the count who lose, or above it where there is no room.

### Header
Ink band across the page, the app's name on the left, 56px high (64px on a touch screen). On a phone it takes more than one line, and before there is a team a second one below 940px. Focus outlines inside it are white. On the right:
- **With an own team,** the links between its screens at the small size, white and underlined. The open screen's link is a piece of the sheet: ink on pale blue, down to the band's lower edge, and the only one without an underline, so it shows without color too.
- **On the sample,** before there is a team, "Nothing you enter leaves this device." at the small size, so it is read before the button that starts one. Then the buttons "Open a file" and "Make this mine", a link back when there is a team, and the links to its screens that show and don't edit.

On a phone the links stand 8px apart instead of 24px, at the size of the tables there (13px, and 12px under 375px), so the six of an own team take one line from 360px.

### Lines under the header
Only with an own team, on every screen, not printed. On the sheet at the small size. The first holds the team's name in a field as wide as the name, as far as the line has room, whether it is saved, and "Look at the sample". When it isn't saved, the line starts with "Not saved" in bold and says why, and a button that helps stands right after it. On a screen that shows results it also says that the figures leave out the latest changes, as the Summary does on paper. While Compare's sliders are moved and not applied, it says there that the weights aren't saved yet, in no more room than "Saved in this browser" takes, because it comes with the first move. With names hidden it names nobody, except on the screens where people are typed in. Two lines of it are no higher than the field, so on a laptop (from about 1100px) a message that comes and goes moves nothing below, not even with two reasons at once. A button that leaves with its message hands the focus to the words in the line, not to the field, which would open a phone's keyboard. A field that was in use keeps it. There is no color, icon or pop-up.

While something that was typed or applied isn't saved and that line is scrolled out of sight, the same words and buttons stay in sight on every screen, over the page: on the sheet's color, across the window, with a 2px rule on the side of the page. From 900px they are at the end of the window, because headings and sliders stay in view at the top, and below that at the top, because a phone's keyboard comes up over the end. They go as soon as the line is back in sight or everything is saved. They never cover the field that is typed in or what the keyboard reaches: only then does the page scroll. The sliders beside the table move up. Weights that are moved and not applied don't count, because the words beside Apply say it.

The second is about files: "Download a copy", "Open a file", and where the team is kept and when it was last in a file. It is always there, so it never interrupts, and it stays at two lines or fewer on a laptop. Below 480px it is in the footer, so that a screen starts higher. Only while the team can't be saved is it under the first line there too, because a file may be the one way to keep it. While a change can't be saved, it first says that a copy leaves the latest changes out. It always has room for the words with that and without, so neither moves the page.

The third is there only while part of the team is still the sample's, on the screens that show a result (`src/components/Leftovers.tsx`). It stands right above that result: "Still the sample's" in bold, then the parts, each a link to where it is replaced, in the order to do that. The screens where a team is typed in don't have it, because there it would come and go above the field in use. It speaks of the team as it is typed in, also while that can't be saved, so it never sends anybody to what is replaced already. The sheet speaks of its own figures, which are the last saved ones.

### Notice
Under the header, on the sheet at the small size: a sentence, then its buttons. Only for something the person must know before going on, such as saved data that can't be read.

### Question
Asks before something is replaced or deleted, or a file is opened (`src/components/Question.tsx`). It also says why a file can't be used and offers to choose another, because in the header there is no room for that. A window in the sheet's color with a 1.5px ink edge over the dimmed page: a heading that names what goes, a sentence with the consequence, then two buttons that say what they do. The one that leaves everything as it is comes first and has the focus, and Escape does the same. Never "Yes", "No" or "OK".

### Field
White, square, a 1px ink edge, 36px high (44px on a touch screen), text at the small size. Its label stands above it, 4px away, at the small size in ink. (The team's name, alone in its line, has its label before it.) `TextField` and `NumberField` are in `src/components/Field.tsx`.
- **Number:** plain, a weight or money. While it is typed in, it keeps the text as typed. When it is left, the number is written as everywhere else: `1,250`, `40%`, `$500`. It is never rounded: a number it can't use stays as typed, with its error. Text that isn't a number stays too, also when its screen is left and opened again, until the page is closed. Where blank means something, such as no result, a blank is not an error.
- **In a table** (`cell`): the heading names it, and a screen reader gets a label of its own that also names the row. Numbers stand right, with digits of equal width. Other words about it, such as a sentence under its row, are linked with `describedBy`.

### Error at a field
The field's edge goes from 1px to 3px, and one or two short sentences stand under it, in bold ink at the small size, as "Not saved yet" is in the line under the header. They say what to type, not what was done wrong: "Type 100 or more." No color, icon or pop-up. The words are in `src/copy/fields.ts`, and `fieldError` finds them.
- **When:** half a number isn't an error, so a new one waits until the field is left. One that shows goes as soon as it is put right. A new row shows at once what it needs.
- **Nor is half a number a result.** What is typed is saved and shown in the results once the field is left, with Enter or in any other way. If it has an error then, both keep the value from before.
- **Escape** puts back what the field had before it was typed in, or since Enter. An explanation that is open over the page closes first.
- The words can take several lines in a narrow field and push down what is below, never what is beside.

### Rows of fields
On the sheet, no panel: a 2px rule above the first row and a 1px line between rows, as in a table. Everything in a row that belongs to one thing is one group, named after it.
- **Add** is a button under the last row, "Add a measure". The new row gets the focus in its first field.
- **Remove** is a button at the end of each row, and always asks (Question). Its words say what goes with it. Then the focus goes to the Add button, because the button that had it is gone.
- **Where there are kinds,** such as plans, there is an Add button for each, side by side. A row's kind is its heading and doesn't change. What the row comes to stands under its fields as a sentence in the body size, with the plan's square if it is one of the two compared. If it isn't, a line at the small size says so and names the two menus.
- **Something that is still needed** can't be removed. The button stays, and the question is replaced by the reason, with a way to where it can be changed.

### Measures screen
Rows of fields, one per measure. The first starts in the top half of a 1366 by 650 window, so one paragraph stands above it. More about the baseline, the goal and the cap opens from those words, and that the scoring is this tool's own choice stands under the total.

What the tool works out isn't in a field, so it stands on the sheet at the small size, in the same ink: which way is better and what decides that, and what the team reached, or still the sample's people.
- **On a laptop** a row has two lines. First the name, unit, baseline, goal, weight, cap and checkbox, then what the baseline rests on, with the facts beside it and Remove at the end. On a phone the facts come after the fields, and Remove last.
- **The total** is on the line of the Add button, under the weights it adds up, in bold with what is missing or over. Nothing stands after it when it is 100%.
- **A note** is a small sentence under the total, for a team that breaks one of the tool's own conventions. It says that it is a convention, and stops nothing.
- **The checklist** comes last and looks like a section of the Sources page, because it is for reading: `Points` (`src/components/Points.tsx`) draws both.

### Summary
One page to take to a meeting (`src/screens/Summary.tsx`). On a laptop it shows as it prints: a Letter page on the sheet's color with a 1px ink edge, a little larger than on paper. It isn't white, because nothing on it can be changed. Above it stand the screen's title, "Print", "Hide names" and a hint. In a narrow window it has no edge, and its parts stand under each other.
- **At the top,** three boxes with an ink edge, as in the head of a form: the team, the period and the day it is printed. Each has its label at the small size over its content in bold.
- **In two columns:** the counts beside the costs, then the measures beside the plans. Then, across the page, who is left out, the volume warning, everyone's pay, and the notice.
- **Its text** is 12px, its headings 14px and its counts 17px. There is no chart, because the table has every figure.
- **The reason** under everyone who loses is a mark of one line: the sum, then the measure that takes the most off the total, or those that are level.
- **What isn't the team's own** has a line each, right under the boxes: what is still the sample's, in words for somebody who never saw the tool, that the latest changes aren't in the figures, and weights that are only tried out. The weights are named in the column's heading too.
- **It is read later, by others,** so the period is named in full, a source has its address, and no word needs a click to be explained. Under the plans, one sentence says how a total score comes about.
- **It is full:** ten people with five measures and every note leave 16px of a Letter page, and 1px while the line about what is still the sample's takes two lines. A new part has to take the place of another.

### Left out
Who can't be compared, right under the costs they aren't in: how many in bold, then what is missing and for whom, then a link to where it is filled in. It is one paragraph at the small size, because on a laptop every line of it moves the chart down. When nobody can be compared, it takes the place of the whole comparison, with each part on its own line, and only "Hide names" and the notice stay. While a change can't be saved, it starts with "Not up to date:" and has no link, because it may be filled in by now. On Scores, what is missing for a person starts with it too.

### Apply
Only with an own team, under the total cost and outside the sliders' panel: a button and, beside it, whether the sliders' weights are the team's own. The words are always there. The button goes only while the team has a change that can't be saved, and the words then say so. With one measure there is no slider, no Reset and no Apply.

### Grid
Many rows with the same few figures, such as the people (`src/screens/People.tsx`). A real table whose fields touch, with one 1px line between them, so it reads and types like a spreadsheet. Headings stand right over figures and left over words, with the unit under them at the small size.
- **Keys:** Tab goes to the right. Enter goes down a column, Shift and Enter up, and what is there is selected, so typing replaces it. Enter in the last row goes to the Add button, and held down it stops there.
- **Buttons in it and under it** take the focus from a field only once the click has worked. Otherwise a line that comes or goes would move the button away in the middle of the click. After a removal, the focus goes to Remove in the next row, so nobody loses their place in a long list.
- **What a figure leads to** is one or more sentences under the row, in regular type: "Incomplete, so left out of both plans". A result far past the goal, or as far on the other side of the baseline, gets a question about the figure, because it may be a slip. That figure has no thousands separator, so that a misread "5,875" shows as 5875. Never bold, a color or a mark on the person. They change when the field is left, not while it is typed in, so the rows below don't jump.
- **Whose row it is** always shows: the names stay on the left when the figures scroll sideways. On a laptop with up to 7 columns of figures nothing scrolls sideways, and the headings stay in view too. A field that gets the focus is never under either.
- Text too long for its field ends in "…", so a long amount can't look like a smaller one.

### Import window
Everyone at once from a spreadsheet (`src/components/ImportCsv.tsx`): a Question up to 960px wide, with what was read between its words and its buttons. That part scrolls by itself between two 1px ink lines, so the question and the buttons stay in view.
- **Preview:** a table on the sheet, never white, because nothing in it can be changed there. It shows the team as it would be, with the grid's own sentences under a row. The headings and the names stay in view. Results have no thousands separator, so that a misread "4,125" can't be missed.
- **Something is wrong:** a list instead of the table, one sentence for each cell, with its row and column. When more than three rows have the same problem in one column, two are in full and one line names the other rows. Columns that no measure is named after share one line. There is no button to replace anybody until the list is empty.
- **Pasted cells** go into a white field at the top of the same window, under the exact names that this team's columns must have. What comes under it changes with each key, so a slip can be put right there.
- **On the People screen** it is three buttons between two small lines of text, with the period beside them on a laptop. Afterwards a line there says what was imported, and has the focus.

### Panel
White, 1.5px ink border, 16px padding. Only for groups of controls. What the controls lead to sits on the sheet: the total cost is one small line right under the sliders' panel, each amount behind its plan's square, and it stays in view with them. Above the panel are two small lines: before a move, what to do; after one, whose pay it changed the most, from what to what, against the starting weights. They are always two lines, so the sliders never move. Several people level for it are counted, not named.

### Slider
A box that fills with ink, like Plan B's bar: 14px track with a 1.5px border, and a white 14 by 28px handle with a 2px border. The handle turns pale blue under the pointer. The measure's name is above it on the left, its weight in bold on the right. It is 30px high, 44px on a touch screen, and moves by whole percents. High-contrast mode uses the browser's own slider, and draws the bars outlined and filled in its own two colors.

### Button
Like the select: white, square, a 1px ink border, text at the small size, 36px high (44px on a touch screen). Reset is 28px high on the line of the panel's heading, so it adds no height. It is always available, because a button that turns itself off loses the keyboard's place.

### Select
White, square, 36px high (44px on a touch screen), text at the small size. With a label and an error it is a field like the others (`SelectField` in `src/components/Field.tsx`). Until something is chosen it is blank and says "Choose a measure." Two things in it that have the same name get their place in the list with it: "New plan (4)".

### Checkbox
A white 18px square with a 1.5px ink border and an ink tick, its label on the right at the small size. The whole label is the target: 24px high, 44px on a touch screen. High-contrast mode uses the browser's own.

### Link
The color of the text around it, always underlined.

### Term
A word a newcomer may not know, with a dotted underline in the text's own color. It is a button without a button's look, because the solid underline is for links and white is for fields. It opens one or two sentences under the word, or above it where there is no room (what a minimum is, the other way round, because its number can be on the next line): on the sheet's color with a 1px ink edge, at the small size, at most 38 characters wide. Nothing on the page moves, one is open at a time, and a click elsewhere or Escape closes it. On a touch screen the word takes a tap up to 12px above and below it, except in Plan B's sentence and above the measures, where terms can sit on neighboring lines and each keeps to its own line. In print it is plain text. It works on every screen, because the explanations are in the footer and not in one of them. The words are in `src/copy/terms.ts`; a text marks its terms with `Explained` (`src/components/Term.tsx`).

### Site icon
The sign for the two plans: an empty square beside a filled one, Form Ink on white (`public/favicon.svg`).

### Footer
Links at the small size on the sheet, on every screen, not printed: the sources, or the way back to the comparison, and the feedback address. On Measures and People, the first is the next screen to fill in, "Next: People". After the links stand, on a phone, the file buttons of an own team, and then "Nothing you enter leaves this device.", except where the header says it.

### Sources page
Running text on the sheet, at most 75 characters a line. On a laptop each section's heading is in the 280px left column and its text on the right, under a thin line. A point is a bold sentence, its text, then its support and sources at the small size in quiet ink.

The last section, Licenses, links the notices file that the build writes.

### Table
- Names left, figures right. A 2px rule under the headings and above the totals, 1px between rows.
- An ink line separates the people who gain, those who stay the same and those who lose. While a slider moves, people keep their places, so these lines look like the others until it is let go.
- The square after a difference is the bar of the plan that pays that person more (`src/components/Swatch.tsx`). The plus or minus sign always stays, so the square is hidden from screen readers.
- Each person is a `tbody` of their own, so what belongs to them stays with their row.
- **Mark:** a sentence under a person's figures, indented 16px, in the table's own size and color. It has no icon, color or bold, and says what was measured and what the rule is, never what the person is. What counts as a mark is explained once, in a hint below the table.
- **A name is a button:** it opens that person's working. It looks like the text around it, with a small chevron before it that turns down when open, and an underline under the pointer. The whole of its cell can be pressed: 24px high or more, 44px on a touch screen. A click on any figure in the row opens it too (`clickInRow` in `src/components/NameButton.tsx`), unless it selects text, and the name is still the only control there for the keyboard and a screen reader. It isn't white, because it changes nothing.
- **Working:** a row under the person's figures and marks, on the sheet, in the table's size. The reason for a loss comes first, then three numbered steps with bold headings, each result on the left and its sum on the right (under it on a phone). It doesn't print.
- **Cost table:** the same table with equal columns, and no caption, because its first heading names it. It is always wide enough for the longest amount any weights can give, and scrolls sideways by itself where that is wider than the window.
- **Scores table** (`src/screens/Scores.tsx`): each measure has two columns, Result and Score, under one heading with its name, weight, baseline and goal and a thin line across both. What limits a score, "below the baseline" or "at the cap", stands under it in regular type and may reach under the result. Columns are equal and don't stretch, so a result stays beside its score. The names, and on a laptop the headings, stay in view as in the grid.
- **A heading that sorts** is a button that looks like the heading: bold text with two small open arrowheads. The column in use has one filled arrowhead instead, down for highest first. The order is also a sentence above the table, which a screen reader says each time it changes.

### Chart
Two 10px bars per person, 2px apart, on thin grid lines. Names end right beside the bars, so that nobody has to cross an empty column to find the right row. Its key is a sentence per plan that says what the plan pays, with that plan's square hanging to the left. A payout of nothing has no bar. In its place stands its plan's square, a little off the line where bars begin, and "$0"; without the square, that would read as the label of the other plan's bar. Someone who gets nothing from either has "$0 under both plans". The scale has two to four round steps ($0, $200, $400, $600), up to the first that covers the most either plan can pay, and is short from $10,000 on ($15K). It doesn't change as the sliders move. A name that would reach the bars takes a second line, so that two that start alike can be told apart, and then ends in an ellipsis, because the table has all of it. All text uses `currentColor`, because the accessibility engine doesn't check text inside an SVG.

## Do's and Don'ts

### Do:
- **Do** read every color, size and space from the variables in `src/themes/form.css`.
- **Do** keep 4.5:1 contrast for text and 3:1 for bars, controls and focus outlines. `e2e/accessibility.spec.ts` and `e2e/contrast.spec.ts` check them.
- **Do** say in words anything a mark or a color says.
- **Do** check a new part on paper.

### Don't:
- **Don't** give a gain or a loss its own color, icon or tone.
- **Don't** put white behind something that can't be changed.
- **Don't** animate the bars: a slider move must show its result at once.
- **Don't** loosen the content security policy for a style. Set a changing value as a custom property from code, as the slider's `--share` does.
