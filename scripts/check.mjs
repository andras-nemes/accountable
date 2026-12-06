// `npm run check`: formatting, lint, complexity, types, secrets and every test, with unit test
// coverage of at least 80%. Runs every step even when an earlier one fails, then prints a
// summary. Exits with 1 if any step failed.
// `npm run check:quick` (`--quick`) does the same without the end-to-end tests.
import { runSteps, testSuites } from './steps.mjs'

const quick = process.argv.includes('--quick')

const staticChecks = [
  ['Frontend formatting (Prettier)', 'prettier --check frontend'],
  ['Backend formatting (ruff format)', 'uv run ruff format --check backend'],
  ['Frontend lint and complexity (ESLint)', 'eslint frontend'],
  ['Backend lint and complexity (ruff check)', 'uv run ruff check backend'],
  ['Frontend types (tsc)', 'npm run typecheck --workspace frontend'],
  ['Backend types (ty)', 'uv run ty check backend'],
  ['Secrets in every commit on every branch (gitleaks)', 'node scripts/gitleaks.mjs git'],
  ['Secrets in the working folder (gitleaks)', 'node scripts/gitleaks.mjs dir .'],
]

const tests = quick ? testSuites.filter(([, command]) => command !== 'npm run test:e2e') : testSuites

runSteps([...staticChecks, ...tests], { done: 'All checks passed.' })
