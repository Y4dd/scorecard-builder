# Product

<!-- impeccable:product-schema 1 -->

Read by the `impeccable` skill. It condenses facts the user has already approved in [`CLAUDE.md`](CLAUDE.md), [`PLAN.md`](PLAN.md) and [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md). Those win if this file differs.

## Platform

web

## Users
Someone who runs a team, is comfortable with spreadsheets and new to scorecards. Their team's bonus rests on one number. HR leads and consultants are secondary users of the same screens. A first visit is 2 to 5 minutes, usually at a laptop.

## Product Purpose
Shows who would gain, who would lose and what it costs under a weighted scorecard, using the team's own past results, before anyone's pay changes. Success after a month is a public demo that people try.

## Positioning
Each person's gain or loss between two bonus plans, recalculated live as the weights move. The kickoff search found no other tool that shows it.

## Operating Context
Open the sample, move a slider, see pay change. Later: enter or import a team, and take a one-page printout (Letter or A4) to the people who decide.

## Capabilities and Constraints
- A static site with no server. Nothing entered leaves the device, and the page loads nothing from another address.
- Desktop first. The comparison and the sliders also work on a phone.
- Money is whole cents. The weight shown is the weight used.
- "Gain", "loss" and "unchanged" compare Plan B with Plan A. "Total score" is a person's weighted score.

## Brand Commitments
- Names: "Scorecard Builder"; the public author is Y4dd.
- Neutral about people: gains and losses are shown as money and never read as good or bad.
- The notice that the tool models options and doesn't decide them is always visible.

## Evidence on Hand
The invented sample team of ten in `src/data/sampleScenario.ts`. There are no customers, quotes or usage figures, and none may be invented. Science claims come only from `docs/evidence.md`.

## Product Principles
1. Show who gains and who loses first.
2. Every figure can be recalculated by hand from what is on screen.
3. Model the options; never recommend or judge.

## Accessibility & Inclusion
Every screen passes the accessibility engine at desktop and phone width, contrast included. No meaning rests on color alone, on screen or on paper.
