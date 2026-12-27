export const appName = 'Scorecard Builder'

/** On every screen. Never "no one can see you visited": GitHub logs visitors (docs/decisions/kickoff.md). */
export const privacy = 'Nothing you enter leaves this device.'

/** Put into the page as it is built (vite.config.ts), because it is read where no code runs. */
export const pageCopy = {
  /** For search results and shared links. */
  description:
    'See who would gain, who would lose and what it would cost if a weighted scorecard replaced a team’s bonus on one number. The team shown is invented.',
  noScript:
    'This page works everything out in your browser, so it needs JavaScript. Please turn JavaScript on, then reload the page.',
}

/** The license notices: the file the build writes (vite.config.ts) and the words around it. */
export const noticesCopy = {
  file: 'third-party-notices.txt',
  heading: 'Licenses',
  link: 'Licenses for the code and font this site uses',
  intro: 'This site includes other people’s work. Each part is listed below with its license.',
}

/** The links between the screens. The sample has only those that show and don't edit. */
export const navCopy = {
  label: 'Screens',
  screens: {
    compare: 'Compare',
    measures: 'Measures',
    people: 'People',
    plans: 'Plans',
    scores: 'Scores',
    summary: 'Summary',
  },
}

export const footerCopy = {
  sources: 'Where this comes from',
  back: 'Back to the comparison',
  /** From one screen where a team is entered to the next. */
  next: (screen: string) => `Next: ${screen}`,
  feedback: 'Send feedback (public, on GitHub)',
  // The one place this address is written. Nothing may be added to it: it must carry nothing about the
  // team or the page.
  feedbackUrl: 'https://github.com/Y4dd/scorecard-builder/issues',
}
