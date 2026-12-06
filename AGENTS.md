# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. What Accountable is and how it behaves today, the whole product. It's the authority
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them in all code you write
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` (what the change is for) and `plan.md` (how it's built)

Only read the current change's folder, the one for the branch you're on. The other folders are history, and `docs/spec.md` already describes what they built.

When a change alters how Accountable behaves, update `docs/spec.md` in the same change so it still describes the whole product

Update `docs/STATUS.md` when you finish a piece of work

## Commands

- `npm run dev`: starts the backend and frontend and prints the address to open
- `npm test`: runs every test, all three suites in turn, even if one fails: backend unit and API tests (pytest, `backend/tests/`), frontend unit tests (Vitest, `frontend/src/**/*.test.ts(x)`) and end-to-end tests (Playwright with the installed Chrome, `e2e/`). Backend or frontend unit test coverage under 80% fails its suite. Prints a PASS/FAIL summary and exits with 1 if any test failed. The end-to-end tests start their own servers and database, so nothing needs to be running and `data/accountable.db` is never touched
- `npm run check`: every check, each in turn even if one fails, then a PASS/FAIL summary; exits with 1 if any failed. Prettier and ESLint for the frontend (recommended TypeScript, React Hooks and accessibility rules), ruff format and ruff check for the backend, a cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's C901), tsc for the frontend and ty for the backend, gitleaks across every commit on every branch and the working folder (only the git-ignored `.env` and installed packages are allowed, in `.gitleaks.toml`), and `npm test`. gitleaks must be installed: `winget install Gitleaks.Gitleaks` or `brew install gitleaks`
- `npm run check:quick`: the same without the end-to-end tests
- `npm run format`: fixes the formatting (Prettier, ruff format, and ruff's import order)
- Run `npm run check` before calling a piece of work done, and fix what it finds until it passes. Don't loosen a rule, a limit or the coverage target to make it pass: if a rule doesn't suit the project, ask first
- `npm run seed`: resets the data to the sample data (`-- --large` for the performance data, `-- --today YYYY-MM-DD` to date it from another day)
