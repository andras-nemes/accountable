// `npm test`: runs every test suite (backend unit, frontend unit, end to end), even when an
// earlier one fails, then prints a summary. Exits with 1 if any suite failed.
import { runSteps, testSuites } from './steps.mjs'

runSteps(testSuites, { done: 'All test suites passed.' })
