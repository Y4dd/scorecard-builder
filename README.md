# Scorecard Builder

Your team's bonus rests on one number, and you are thinking of paying on a weighted scorecard. Who would be paid more, who less, and what would it cost? This tool works that out from the team's own past results, before anyone's pay changes.

It is for a manager who runs a team, is comfortable with spreadsheets and may never have built a scorecard. It opens on an invented support team, so you can see an answer before you type anything.

**Try it: <https://y4dd.github.io/scorecard-builder/>**

![The sample team compared: a list says three people gain and five lose, sliders set the weight of each measure, and a chart shows each person's pay under both plans.](docs/readme-compare.webp)

## What you can do

- Compare two ways of paying: a bonus on one measure, a weighted scorecard, or the amounts you actually paid.
- Move a weight and watch the scorecard payouts change.
- Open a person to see how their pay is worked out, step by step. Every amount can be checked by hand from the figures on screen.
- Enter your own team, import it from a CSV file or paste it from a spreadsheet.
- Print a summary to take to a meeting, one page for a team of ten.
- Hide the names on the comparison, the scores and the printed summary.

## What it doesn't do

- It doesn't decide anything, and it gives no legal advice. The decision, and any legal review, belongs to your organization.
- It doesn't work out overtime. For hourly staff a formula bonus can change overtime pay, so the total cost may be understated.
- It doesn't predict what people will do under a new plan. It replays results that already happened.
- It doesn't claim that a scorecard or a bonus will improve performance.
- It holds one team at a time, with no accounts and no sharing. It is laid out for a laptop. On a phone you can read the sample and move the sliders.

## Your data

Nothing you enter leaves your device. There is no server, no account and no analytics.

Your team is kept in your browser's storage, which a browser can clear: Safari does after seven days of use without a visit to the page. Download a file to keep a copy. The file holds the names, also when they are hidden on screen.

## Where the rules come from

The design rules rest mainly on studies in industrial-organizational psychology, management and economics, with some practitioner advice from Organizational Behavior Management. [`docs/evidence.md`](docs/evidence.md) lists each source, what it supports, what it can't tell you and which limits are only this tool's own choices.

## Run it

You need [Node.js](https://nodejs.org) 26.8.1, the version in `mise.toml`.

```sh
npm ci
npm run dev
```

Then open the address it prints. To build the static site into `dist/` and look at the result:

```sh
npm run build
npx vite preview
```

## Test it

```sh
npm run check
npx playwright install chromium firefox webkit
npm run e2e
```

`check` runs the type check, the linter, the format check and the unit and script tests. `e2e` builds the site and drives it in Chromium, Firefox and WebKit; its print tests also need Microsoft Edge.

## How it was decided

- [`docs/architecture.md`](docs/architecture.md): the code's layout and the libraries.
- [`docs/decisions/`](docs/decisions/): what was decided and why, starting with [`kickoff.md`](docs/decisions/kickoff.md).
- [`docs/phases/`](docs/phases/) and [`PLAN.md`](PLAN.md): the plan and where it stands.
- [`DESIGN.md`](DESIGN.md): how it looks.

Feedback is welcome as a [GitHub issue](https://github.com/Y4dd/scorecard-builder/issues). Issues are public, so leave out names and pay.

## License

[MIT](LICENSE), by Y4dd. The build also writes the licenses of the software and font it ships to `dist/third-party-notices.txt`.
