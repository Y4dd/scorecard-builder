// The release gate: succeeds only if CI passed on the commit when it was pushed to main.
// Run: node scripts/ci-passed.mts <full commit SHA>
// Anything unexpected (no run, a run still going, an API error) counts as a refusal.

export interface Run {
  head_sha: string
  head_branch: string
  event: string
  status: string
  conclusion: string | null
}

/** Why the commit can't be released, or null if it can. */
export function refusal(sha: string, runs: Run[]): string | null {
  const onMain = runs.filter(
    (run) => run.head_sha === sha && run.head_branch === 'main' && run.event === 'push',
  )
  if (onMain.some((run) => run.conclusion === 'success')) return null
  if (onMain.length === 0) return `no CI run for ${sha} as a push to main`
  return `CI hasn't passed on ${sha}: ${onMain.map((run) => run.conclusion ?? run.status).join(', ')}`
}

if (import.meta.main) {
  const sha = process.argv[2] ?? ''
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`Refused: "${sha}" isn't a full commit SHA`)
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo = 'Y4dd/scorecard-builder' } = process.env
  const response = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${sha}`,
    { headers: token ? { authorization: `Bearer ${token}` } : {} },
  )
  if (!response.ok) throw new Error(`Refused: GitHub answered ${response.status} about CI runs`)
  const { workflow_runs: runs }: { workflow_runs: Run[] } = await response.json()
  const reason = refusal(sha, runs)
  if (reason) throw new Error(`Refused: ${reason}`)
  console.log(`CI passed on ${sha}`)
}
