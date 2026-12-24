/**
 * Renders the v8 coverage summary (coverage/coverage-summary.json) as a
 * markdown table — used by CI to write a GitHub step summary.
 * Exit code 0 with a hint when the file is missing (e.g. coverage disabled),
 * so the step never fails the build on its own.
 */
import { readFileSync } from 'node:fs'

const FILE = 'coverage/coverage-summary.json'

try {
  const { total } = JSON.parse(readFileSync(FILE, 'utf8'))
  const rows = ['lines', 'statements', 'functions', 'branches']
    .map((k) => `| ${k} | ${total[k].pct.toFixed(1)}% | ${total[k].covered}/${total[k].total} |`)
    .join('\n')
  console.log(`## Test coverage\n\n| Metric | Covered | Detail |\n|---|---|---|\n${rows}`)
} catch {
  console.log('> coverage summary not available (no coverage/coverage-summary.json)')
}
